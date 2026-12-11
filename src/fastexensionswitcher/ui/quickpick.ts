import * as vscode from 'vscode';
import { logger } from '../../logger';
import type { ExtensionSwitcherService } from '../service';
import type { StateSnapshot, TargetStatus } from '../../types';

/**
 * Quick Pick listing the managed extensions.
 *
 * The list is multi-select: a checked item means the extension must be
 * enabled. The detail line shows what VS Code currently does with it, so the
 * user can tell a remembered state apart from an applied state.
 */

/** One row of the Quick Pick. */
export interface TargetQuickPickItem extends vscode.QuickPickItem {
  /** Identifier of the target, `undefined` for the separator rows. */
  readonly targetId?: string;
}

/** Builds the items displayed by the switcher. */
export function buildItems(snapshot: StateSnapshot): TargetQuickPickItem[] {
  const items: TargetQuickPickItem[] = [];

  for (const status of snapshot.targets) {
    items.push({
      label: status.target.label,
      description: status.target.id,
      detail: describeStatus(status),
      picked: status.desiredEnabled,
      targetId: status.target.id,
    });
  }

  items.push({ label: '', kind: vscode.QuickPickItemKind.Separator });
  items.push({
    label: '$(sync) Re-apply the remembered state',
    description: 'Write the remembered state back into the VS Code profile storage',
    targetId: undefined,
  });
  items.push({
    label: '$(list-tree) Apply a preset',
    description: 'Enable a whole family at once (Minimal, Copilot only, Kilo only, ...)',
    targetId: undefined,
  });
  items.push({
    label: '$(debug-restart) Restart VS Code to apply the pending changes',
    description: 'The changes are applied when VS Code starts again',
    targetId: undefined,
  });

  return items;
}

/** Builds the detail line of a target row. */
export function describeStatus(status: TargetStatus): string {
  const parts: string[] = [];
  parts.push(status.runtimeActive ? 'loaded in this window' : 'not loaded in this window');
  parts.push(status.persistedDisabled ? 'disabled in the profile' : 'enabled in the profile');
  if (status.pendingReload) {
    parts.push('restart required to apply the change');
  }
  return parts.join(' - ');
}

/** Shows the switcher and applies the selection. */
export async function showSwitcher(service: ExtensionSwitcherService): Promise<void> {
  const snapshot = service.getSnapshot();
  const items = buildItems(snapshot);

  const picked = await vscode.window.showQuickPick(items, {
    canPickMany: true,
    title: 'Fast Extension Switcher',
    placeHolder: 'Check the extensions to keep enabled, then press Enter to apply',
    matchOnDescription: true,
    matchOnDetail: true,
  });

  if (!picked) {
    return;
  }

  const selected = picked.filter((item) => item.targetId !== undefined);
  if (selected.length === 0) {
    return;
  }

  const wanted = new Set(selected.map((item) => item.targetId!.toLowerCase()));
  let changed = false;

  for (const status of snapshot.targets) {
    const shouldBeEnabled = wanted.has(status.target.id.toLowerCase());
    if (shouldBeEnabled === status.desiredEnabled) {
      continue;
    }
    const result = await service.setTargetEnabled(status.target.id, shouldBeEnabled);
    changed = changed || result.changed;
    logger.info(result.summary);
  }

  if (changed) {
    await promptForRestart(service);
  }
}

/**
 * Offers to restart VS Code so the change takes effect.
 *
 * A window reload is not enough: VS Code caches its storage scopes in the main
 * process, so the new state is only read when the application starts.
 */
export async function promptForRestart(service: ExtensionSwitcherService): Promise<void> {
  const snapshot = service.getSnapshot();
  if (!snapshot.hasPendingChanges) {
    return;
  }

  const pending = snapshot.targets.filter((status) => status.pendingReload);
  const names = pending.map((status) => status.target.label);
  const listed = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');

  const restart = 'Restart VS Code now';
  const later = 'Later';
  const choice = await vscode.window.showWarningMessage(
    `${listed} will be applied when VS Code starts again. A window reload is not enough: VS Code only reads its extension state at startup.`,
    restart,
    later
  );

  if (choice === restart) {
    await vscode.commands.executeCommand('fastExtensionSwitcher.restart');
  }
}
