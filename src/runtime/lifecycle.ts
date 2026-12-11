import * as vscode from 'vscode';
import { getLogLevel, toVscodeLogLevel } from '../config';
import { logger } from '../logger';
import type { ExtensionSwitcherService } from '../fastexensionswitcher/service';
import { StatusBarController } from '../fastexensionswitcher/ui/statusbar';
import { buildService, registerCommands, shouldEnforceAtStartup, shouldShowStatusBarItem } from './commands';

/**
 * Extension lifecycle.
 *
 * The activation order matters:
 *
 * 1. the logger is configured from the settings;
 * 2. the service is built and the remembered state is reconciled against the
 *    VS Code profile storage, so the state the user asked for is the state
 *    VS Code will apply at the next start;
 * 3. the commands are registered and the status bar entry is created.
 */
export async function activate(context: vscode.ExtensionContext): Promise<void> {
  logger.setLevel(toVscodeLogLevel(getLogLevel()));
  logger.info('Fast Extension Switcher is activating.');

  const service: ExtensionSwitcherService = buildService(context);

  try {
    const result = await service.reconcile({ enforce: shouldEnforceAtStartup() });
    if (result?.changed) {
      logger.warn(`${result.summary}. Restart VS Code to apply it.`);
    }
  } catch (error) {
    logger.error(`Unable to reconcile the remembered state: ${String(error)}`);
  }

  const statusBar = new StatusBarController(service);
  const refreshStatus = () => statusBar.refresh(shouldShowStatusBarItem());
  refreshStatus();
  context.subscriptions.push(statusBar);

  context.subscriptions.push(...registerCommands(service, refreshStatus));

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (!event.affectsConfiguration('fastExtensionSwitcher')) {
        return;
      }
      logger.setLevel(toVscodeLogLevel(getLogLevel()));
      refreshStatus();
    }),
  );

  context.subscriptions.push(
    vscode.extensions.onDidChange(() => {
      refreshStatus();
    }),
  );

  logger.info(`Fast Extension Switcher is active with ${service.getTargets().length} managed extensions.`);
}

/** Called by VS Code when the extension is unloaded. */
export function deactivate(): void {
  logger.info('Fast Extension Switcher is deactivating.');
  logger.dispose();
}
