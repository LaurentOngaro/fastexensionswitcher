import * as vscode from 'vscode';
import { logger } from '../logger';
import { getExtraTargets, isAutoRestartEnabled, isEnforceAtStartupEnabled, isStatusBarItemEnabled } from '../config';
import { ExtensionSwitcherService } from '../fastexensionswitcher/service';
import { PRESETS, buildTargets, findTarget } from '../fastexensionswitcher/targets';
import { restartVsCode } from '../fastexensionswitcher/restart';
import { promptForRestart, showSwitcher } from '../fastexensionswitcher/ui/quickpick';

/** Registers every command contributed by the extension. */
export function registerCommands(service: ExtensionSwitcherService, refreshStatus: () => void): vscode.Disposable[] {
  const disposables: vscode.Disposable[] = [];

  disposables.push(
    vscode.commands.registerCommand('fastExtensionSwitcher.open', async () => {
      await showSwitcher(service);
      refreshStatus();
    }),
  );

  disposables.push(
    vscode.commands.registerCommand('fastExtensionSwitcher.toggle', async (id?: string) => {
      const target = id ? findTarget(service.getTargets(), id) : await pickTarget(service);
      if (!target) {
        return;
      }
      const snapshot = service.getSnapshot();
      const status = snapshot.targets.find((entry) => entry.target.id === target.id);
      const result = await service.setTargetEnabled(target.id, !status?.desiredEnabled);
      logger.info(result.summary);
      refreshStatus();
      if (!result.changed) {
        await warnIfStorageUnavailable(service);
        return;
      }
      if (isAutoRestartEnabled()) {
        await restartVsCode();
      } else {
        await promptForRestart(service);
      }
    }),
  );

  disposables.push(
    vscode.commands.registerCommand('fastExtensionSwitcher.applyPreset', async (presetId?: string) => {
      const preset = presetId ? PRESETS.find((entry) => entry.id === presetId) : await pickPreset();
      if (!preset) {
        return;
      }
      const result = await service.applyPreset(preset);
      logger.info(result.summary);
      refreshStatus();
      if (!result.changed) {
        await warnIfStorageUnavailable(service);
        return;
      }
      if (isAutoRestartEnabled()) {
        await restartVsCode();
      } else {
        await promptForRestart(service);
      }
    }),
  );

  disposables.push(
    vscode.commands.registerCommand('fastExtensionSwitcher.showStatus', async () => {
      await showStatus(service);
    }),
  );

  disposables.push(
    vscode.commands.registerCommand('fastExtensionSwitcher.restart', async () => {
      await restartVsCode();
    }),
  );

  disposables.push(
    vscode.commands.registerCommand('fastExtensionSwitcher.sync', async () => {
      const result = await service.reconcile({ enforce: true });
      refreshStatus();
      if (!result) {
        void vscode.window.showInformationMessage('Fast Extension Switcher: the remembered state is already applied.');
        return;
      }
      void vscode.window.showWarningMessage(`Fast Extension Switcher: ${result.summary}.`);
    }),
  );

  disposables.push(
    vscode.commands.registerCommand('fastExtensionSwitcher.showLogs', () => {
      logger.show();
    }),
  );

  return disposables;
}

/** Warns the user when the VS Code profile storage could not be reached. */
async function warnIfStorageUnavailable(service: ExtensionSwitcherService): Promise<void> {
  if (service.getSnapshot().storageAvailable) {
    return;
  }
  void vscode.window.showErrorMessage('Fast Extension Switcher: the VS Code profile storage is not available, so the change was remembered but could not be applied.');
}

/** Asks the user which target must be toggled. */
async function pickTarget(service: ExtensionSwitcherService) {
  const items = service.getTargets().map((target) => ({
    label: target.label,
    description: target.id,
    detail: target.description,
    targetId: target.id,
  }));
  const picked = await vscode.window.showQuickPick(items, {
    title: 'Fast Extension Switcher',
    placeHolder: 'Select the extension to toggle',
    matchOnDescription: true,
  });
  return picked ? findTarget(service.getTargets(), picked.targetId) : undefined;
}

/** Asks the user which preset must be applied. */
async function pickPreset() {
  const picked = await vscode.window.showQuickPick(
    PRESETS.map((preset) => ({
      label: preset.label,
      description: preset.id,
      detail: preset.description,
      presetId: preset.id,
    })),
    {
      title: 'Fast Extension Switcher - Presets',
      placeHolder: 'Select the preset to apply',
      matchOnDescription: true,
    },
  );
  return picked ? PRESETS.find((preset) => preset.id === picked.presetId) : undefined;
}
/** Shows the current state as a read-only list. */
async function showStatus(service: ExtensionSwitcherService): Promise<void> {
  const snapshot = service.getSnapshot();
  const lines = snapshot.targets.map((status) => {
    const state = status.desiredEnabled ? 'enabled' : 'disabled';
    const applied = status.pendingReload ? 'restart required' : 'applied';
    return `${status.target.label} (${status.target.id}): ${state} - ${applied}`;
  });

  const storageNote = snapshot.storageAvailable
    ? 'VS Code profile storage: available'
    : 'VS Code profile storage: unavailable, the changes cannot be persisted';

  const pendingNote = snapshot.hasPendingChanges
    ? 'A restart of VS Code is required to apply the pending changes.'
    : 'Everything is applied to the running window.';

  void vscode.window.showInformationMessage(
    `Fast Extension Switcher\n${lines.join('\n')}\n${storageNote}\n${pendingNote}`,
    { modal: true }
  );
}
/** Rebuilds the service with the current settings. */
export function buildService(context: vscode.ExtensionContext): ExtensionSwitcherService {
  const targets = buildTargets(getExtraTargets());
  return new ExtensionSwitcherService(context, targets);
}

/** `true` when the remembered state must be re-applied at launch. */
export function shouldEnforceAtStartup(): boolean {
  return isEnforceAtStartupEnabled();
}

/** `true` when the status bar entry must be displayed. */
export function shouldShowStatusBarItem(): boolean {
  return isStatusBarItemEnabled();
}
