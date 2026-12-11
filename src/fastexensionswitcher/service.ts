import * as vscode from 'vscode';
import { logger } from '../logger';
import type { ChangeResult, EnablementScope, ExtensionIdentifier, Preset, StateSnapshot, Target, TargetId, TargetStatus } from '../types';
import { addDisabled, applyDisabledSet, isDisabled, removeDisabled, sameDisabledList } from './disabled-list';
import { RememberedStateStore } from './state-store';
import { computeDisabledForPreset, isSameId, normalizeId } from './targets';
import { StorageAccessError, VscodeStorage, resolveStateDatabasePath } from './vscode-storage';

/**
 * Orchestrates the enablement state of the managed extensions.
 *
 * The extension keeps three views of the truth:
 *
 * - the **remembered state**, stored in the extension global state, which
 *   holds the explicit choices of the user and survives every restart;
 * - the **persisted state**, stored by VS Code in the `state.vscdb` file of the
 *   active profile, which is what VS Code actually applies at startup;
 * - the **runtime state**, what is loaded in the current window.
 *
 * A fourth piece completes the picture: the **pending list**, which holds the
 * targets whose change is not applied to the running window yet. VS Code reads
 * its enablement state when the application starts, so a change only becomes
 * effective after a restart. Without that list the UI could not tell the user
 * that a restart is required.
 *
 * Only the targets the user has explicitly decided about are written. A target
 * the user never touched keeps the state VS Code gave it, which matters because
 * VS Code ships some extensions disabled by default.
 */
export class ExtensionSwitcherService {
  private readonly store: RememberedStateStore;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly targets: readonly Target[]
  ) {
    this.store = new RememberedStateStore(context.globalState);
  }

  /** The managed targets, in display order. */
  getTargets(): readonly Target[] {
    return this.targets;
  }

  /** Path of the VS Code storage file backing the profile scope. */
  getProfileDatabasePath(): string | undefined {
    return resolveStateDatabasePath(this.context.globalStorageUri?.fsPath, this.context.storageUri?.fsPath);
  }

  /** Opens the profile scope storage, or returns `null` when unavailable. */
  private openProfileStorage(): VscodeStorage | null {
    const dbPath = this.getProfileDatabasePath();
    if (!dbPath) {
      logger.warn('The VS Code storage file (state.vscdb) could not be located for the active profile.');
      return null;
    }
    try {
      return VscodeStorage.open(dbPath);
    } catch (error) {
      const reason = error instanceof StorageAccessError ? error.message : String(error);
      logger.error(`Unable to open the VS Code storage file: ${reason}`);
      return null;
    }
  }

  /** Reads the list of extensions VS Code persists as disabled. */
  readPersistedDisabled(): { list: ExtensionIdentifier[]; available: boolean } {
    const storage = this.openProfileStorage();
    if (!storage) {
      return { list: [], available: false };
    }
    try {
      return { list: storage.readDisabledExtensions(), available: true };
    } catch (error) {
      logger.error(`Unable to read the disabled extensions: ${String(error)}`);
      return { list: [], available: false };
    } finally {
      storage.close();
    }
  }

  /** Identifiers of the targets currently loaded in this window. */
  getActiveTargetIds(): TargetId[] {
    const active: TargetId[] = [];
    for (const target of this.targets) {
      if (vscode.extensions.getExtension(target.id)) {
        active.push(target.id);
      }
    }
    return active;
  }

  /**
   * Computes the state the user wants for every target.
   *
   * An explicit choice always wins. Without one, the target keeps the state VS
   * Code gave it: loaded means enabled, listed in the profile storage means
   * disabled.
   */
  private computeDesiredState(
    choices: Readonly<Record<string, boolean>>,
    persisted: readonly ExtensionIdentifier[],
    runtimeActiveIds: readonly TargetId[]
  ): Record<string, boolean> {
    const desired: Record<string, boolean> = {};
    for (const target of this.targets) {
      const runtimeActive = runtimeActiveIds.some((id) => isSameId(id, target.id));
      const choice = choices[normalizeId(target.id)];
      if (choice !== undefined) {
        desired[normalizeId(target.id)] = choice;
      } else if (runtimeActive) {
        desired[normalizeId(target.id)] = true;
      } else {
        desired[normalizeId(target.id)] = !isDisabled(persisted, target.id);
      }
    }
    return desired;
  }

  /** Builds the aggregated view used by the UI. */
  getSnapshot(): StateSnapshot {
    const remembered = this.store.read();
    const persisted = this.readPersistedDisabled();
    const activeIds = this.getActiveTargetIds();
    const desired = this.computeDesiredState(remembered.choices, persisted.list, activeIds);

    const statuses: TargetStatus[] = this.targets.map((target) => {
      const runtimeActive = activeIds.some((id) => isSameId(id, target.id));
      const desiredEnabled = desired[normalizeId(target.id)];
      const persistedDisabled = persisted.available && isDisabled(persisted.list, target.id);
      return {
        target,
        desiredEnabled,
        persistedDisabled: persisted.available ? persistedDisabled : desiredEnabled === false,
        runtimeActive,
        pendingReload: remembered.pending.some((id) => isSameId(id, target.id)),
      };
    });

    return {
      targets: statuses,
      hasPendingChanges: statuses.some((status) => status.pendingReload),
      activeTargetIds: activeIds,
      storageAvailable: persisted.available,
    };
  }

  /** Writes the desired disabled list into the VS Code profile storage. */
  private persistDisabled(disabled: readonly TargetId[], managedIds: readonly TargetId[]): boolean {
    const storage = this.openProfileStorage();
    if (!storage) {
      return false;
    }
    try {
      const current = storage.readDisabledExtensions();
      const next = applyDisabledSet(current, managedIds, disabled);
      const changed = !sameDisabledList(current, next);
      if (changed) {
        storage.writeDisabledExtensions(next);
        logger.info(`Persisted ${next.length} disabled extension(s) into the VS Code profile storage.`);
      }
      return changed;
    } catch (error) {
      logger.error(`Unable to persist the disabled extensions: ${String(error)}`);
      return false;
    } finally {
      storage.close();
    }
  }

  /**
   * Computes the pending list after a change.
   *
   * A target is pending when the running window contradicts the new intent.
   * VS Code cannot enable or disable an extension of a running window, so the
   * change is applied at the next start.
   *
   * The comparison uses the state persisted **before** the write, because the
   * write itself updates it. Two cases mean a restart is required:
   *
   * - the extension is loaded in this window but must be disabled;
   * - the extension is disabled in the profile but must be enabled.
   *
   * An extension that is simply not installed is never pending: it is neither
   * loaded nor listed in the profile storage.
   */
  private computePending(desired: Readonly<Record<string, boolean>>, persisted: readonly ExtensionIdentifier[]): TargetId[] {
    const activeIds = this.getActiveTargetIds();
    return this.targets
      .filter((target) => {
        const shouldBeDisabled = desired[normalizeId(target.id)] === false;
        const isLoaded = activeIds.some((id) => isSameId(id, target.id));
        if (isLoaded) {
          // Loaded in this window but the intent is to disable it.
          return shouldBeDisabled;
        }
        const wasPersistedDisabled = isDisabled(persisted, target.id);
        return wasPersistedDisabled && !shouldBeDisabled;
      })
      .map((target) => target.id);
  }
  /** Identifiers of the targets the user has explicitly decided about. */
  private managedIds(choices: Readonly<Record<string, boolean>>): TargetId[] {
    return this.targets.filter((target) => choices[normalizeId(target.id)] !== undefined).map((target) => target.id);
  }

  /** Enables or disables a single target. */
  async setTargetEnabled(id: TargetId, enabled: boolean): Promise<ChangeResult> {
    const remembered = this.store.read();
    const choices: Record<string, boolean> = { ...remembered.choices, [normalizeId(id)]: enabled };

    const persisted = this.readPersistedDisabled();
    const activeIds = this.getActiveTargetIds();
    const desired = this.computeDesiredState(choices, persisted.list, activeIds);
    const managedIds = this.managedIds(choices);
    const disabled = managedIds.filter((targetId) => choices[normalizeId(targetId)] === false);
    const pending = this.computePending(desired, persisted.list);
    await this.store.write(choices, pending);

    const changed = this.persistDisabled(disabled, managedIds);
    const label = this.targets.find((target) => isSameId(target.id, id))?.label ?? id;
    return {
      changed,
      requiresRestart: pending.length > 0,
      summary: `${label} ${enabled ? 'enabled' : 'disabled'}`,
    };
  }

  /** Applies a preset: every target outside the preset families is disabled. */
  async applyPreset(preset: Preset): Promise<ChangeResult> {
    const disabled = computeDisabledForPreset(this.targets, preset);
    const choices: Record<string, boolean> = {};
    for (const target of this.targets) {
      choices[normalizeId(target.id)] = !disabled.some((id) => isSameId(id, target.id));
    }

    const persisted = this.readPersistedDisabled();
    const activeIds = this.getActiveTargetIds();
    const desired = this.computeDesiredState(choices, persisted.list, activeIds);
    const managedIds = this.managedIds(choices);
    const pending = this.computePending(desired, persisted.list);
    await this.store.write(choices, pending);
    const changed = this.persistDisabled(disabled, managedIds);
    return {
      changed,
      requiresRestart: pending.length > 0,
      summary: `Preset "${preset.label}" applied`,
    };
  }

  /**
   * Re-applies the remembered state into the VS Code profile storage.
   *
   * Called at launch so a manual change made from the Extensions view does not
   * silently drift away from the state the user asked for.
   */
  async reconcile(options: { enforce: boolean }): Promise<ChangeResult | undefined> {
    const remembered = this.store.read();
    const persisted = this.readPersistedDisabled();
    if (!persisted.available) {
      return undefined;
    }

    const managedIds = this.managedIds(remembered.choices);
    if (managedIds.length === 0) {
      // The user never made a choice: VS Code defaults are left untouched.
      return undefined;
    }

    const disabled = managedIds.filter((id) => remembered.choices[normalizeId(id)] === false);
    const drift = managedIds.filter((id) => {
      const desiredDisabled = remembered.choices[normalizeId(id)] === false;
      const persistedDisabled = isDisabled(persisted.list, id);
      return desiredDisabled !== persistedDisabled;
    });

    // The window was started with the persisted state. A target whose runtime
    // already matches the intent is not pending anymore.
    const desired = this.computeDesiredState(remembered.choices, persisted.list, this.getActiveTargetIds());
    const pending = this.computePending(desired, persisted.list);
    if (!sameIdLists(pending, remembered.pending)) {
      await this.store.write(remembered.choices, pending);
    }

    if (drift.length === 0) {
      return undefined;
    }

    if (!options.enforce) {
      logger.info(`The remembered state differs from the VS Code storage for: ${drift.join(', ')}.`);
      return {
        changed: false,
        requiresRestart: pending.length > 0,
        summary: `${drift.length} extension(s) differ from the remembered state`,
      };
    }

    const changed = this.persistDisabled(disabled, managedIds);
    if (changed) {
      logger.warn(`Re-applied the remembered state for: ${drift.join(', ')}. A restart is required.`);
    }
    return {
      changed,
      requiresRestart: pending.length > 0,
      summary: `${drift.length} extension(s) re-applied from the remembered state`,
    };
  }

  /** Removes every managed identifier from the persisted disabled list. */
  async clearPersisted(): Promise<ChangeResult> {
    const storage = this.openProfileStorage();
    if (!storage) {
      return { changed: false, requiresRestart: false, summary: 'The VS Code storage file is not available' };
    }
    try {
      const current = storage.readDisabledExtensions();
      const managed = applyDisabledSet(current, this.targets.map((target) => target.id), []);
      const changed = !sameDisabledList(current, managed);
      if (changed) {
        storage.writeDisabledExtensions(managed);
      }
      return { changed, requiresRestart: changed, summary: 'Managed extensions enabled' };
    } finally {
      storage.close();
    }
  }

  /** The scope the extension writes to. Only the profile scope is supported. */
  get scope(): EnablementScope {
    return 'profile';
  }
}

/** Compares two identifier lists whatever their order and their case. */
function sameIdLists(left: readonly TargetId[], right: readonly TargetId[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const key = (id: TargetId): string => id.toLowerCase();
  const leftKeys = left.map(key).sort();
  const rightKeys = right.map(key).sort();
  return leftKeys.every((value, index) => value === rightKeys[index]);
}
