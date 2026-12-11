import * as vscode from 'vscode';
import { logger } from '../logger';
import type { ChangeResult, EnablementScope, ExtensionIdentifier, Preset, StateSnapshot, Target, TargetId, TargetStatus } from '../types';
import { addDisabled, applyDisabledSet, isDisabled, removeDisabled, sameDisabledList } from './disabled-list';
import { RememberedStateStore } from './state-store';
import { computeDisabledForPreset, isSameId } from './targets';
import { StorageAccessError, VscodeStorage, resolveStateDatabasePath } from './vscode-storage';

/**
 * Orchestrates the enablement state of the managed extensions.
 *
 * The extension keeps two views of the truth:
 *
 * - the **remembered state**, stored in the extension global state, which is
 *   the intent of the user and survives every restart;
 * - the **persisted state**, stored by VS Code in the `state.vscdb` file of the
 *   active profile, which is what VS Code actually applies at startup.
 *
 * Both are compared on every snapshot so the UI can tell the user when a
 * restart is required, and the remembered state can be re-applied at launch.
 */
export class ExtensionSwitcherService {
  private readonly store: RememberedStateStore;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly targets: readonly Target[],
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

  /** Builds the aggregated view used by the UI. */
  getSnapshot(): StateSnapshot {
    const remembered = this.store.read();
    const persisted = this.readPersistedDisabled();
    const activeIds = this.getActiveTargetIds();

    const statuses: TargetStatus[] = this.targets.map((target) => {
      const desiredEnabled = !remembered.disabled.some((id) => isSameId(id, target.id));
      const persistedDisabled = persisted.available && isDisabled(persisted.list, target.id);
      return {
        target,
        desiredEnabled,
        persistedDisabled: persisted.available ? persistedDisabled : desiredEnabled === false,
        runtimeActive: activeIds.some((id) => isSameId(id, target.id)),
        pendingReload: persisted.available ? desiredEnabled === persistedDisabled : false,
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
  private persistDisabled(disabled: readonly TargetId[]): boolean {
    const storage = this.openProfileStorage();
    if (!storage) {
      return false;
    }
    try {
      const current = storage.readDisabledExtensions();
      const managedIds = this.targets.map((target) => target.id);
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

  /** Enables or disables a single target. */
  async setTargetEnabled(id: TargetId, enabled: boolean): Promise<ChangeResult> {
    const remembered = this.store.read();
    const current: ExtensionIdentifier[] = remembered.disabled.map((value) => ({ id: value }));
    const next = enabled ? removeDisabled(current, id) : addDisabled(current, id);

    await this.store.write(next.map((entry) => entry.id));

    const changed = this.persistDisabled(next.map((entry) => entry.id));
    const label = this.targets.find((target) => isSameId(target.id, id))?.label ?? id;
    return {
      changed,
      requiresRestart: changed,
      summary: `${label} ${enabled ? 'enabled' : 'disabled'}`,
    };
  }

  /** Applies a preset: every target outside the preset families is disabled. */
  async applyPreset(preset: Preset): Promise<ChangeResult> {
    const disabled = computeDisabledForPreset(this.targets, preset);
    await this.store.write(disabled);
    const changed = this.persistDisabled(disabled);
    return {
      changed,
      requiresRestart: changed,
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

    const managedIds = this.targets.map((target) => target.id);
    const drift = managedIds.filter((id) => {
      const desiredDisabled = remembered.disabled.some((entry) => isSameId(entry, id));
      const persistedDisabled = isDisabled(persisted.list, id);
      return desiredDisabled !== persistedDisabled;
    });

    if (drift.length === 0) {
      return undefined;
    }

    if (!options.enforce) {
      logger.info(`The remembered state differs from the VS Code storage for: ${drift.join(', ')}.`);
      return {
        changed: false,
        requiresRestart: false,
        summary: `${drift.length} extension(s) differ from the remembered state`,
      };
    }

    const changed = this.persistDisabled(remembered.disabled);
    if (changed) {
      logger.warn(`Re-applied the remembered state for: ${drift.join(', ')}. A restart is required.`);
    }
    return {
      changed,
      requiresRestart: changed,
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
      const managed = applyDisabledSet(
        current,
        this.targets.map((target) => target.id),
        [],
      );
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
