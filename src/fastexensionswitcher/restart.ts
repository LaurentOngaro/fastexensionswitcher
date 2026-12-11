import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { logger } from '../logger';

/**
 * Restarts the whole VS Code application.
 *
 * Reloading the window is not enough: VS Code caches its storage scopes, so a
 * change written into `state.vscdb` is only read again when the application
 * starts. The helper below waits for the current process to exit, then spawns
 * the VS Code CLI with the same folder.
 */

/** Helper script executed by Node in a detached process. */
const HELPER_SCRIPT = [
  "const { spawn } = require('node:child_process');",
  "const delay = Number(process.argv[1] || 3000);",
  "const bin = process.argv[2];",
  "const args = process.argv.slice(3);",
  'setTimeout(() => {',
  "  const child = spawn(bin, args, { detached: true, stdio: 'ignore' });",
  '  child.unref();',
  '}, delay);'
].join('\n');

/** Locates the VS Code CLI shipped with the running instance. */
export function findCliPath(): string | undefined {
  const appRoot = vscode.env.appRoot;
  const candidates: string[] = [];

  if (process.platform === 'win32') {
    candidates.push(path.join(appRoot, 'bin', 'code.cmd'));
    candidates.push(path.join(appRoot, 'bin', 'code.exe'));
  } else if (process.platform === 'darwin') {
    candidates.push(path.join(appRoot, 'bin', 'code'));
  } else {
    candidates.push(path.join(appRoot, 'bin', 'code'));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

/** Arguments used to relaunch VS Code on the same folder. */
export function buildRelaunchArgs(): string[] {
  const folder = vscode.workspace.workspaceFolders?.[0];
  return folder ? [folder.uri.fsPath] : [];
}

/**
 * Schedules a relaunch of VS Code.
 *
 * @returns `true` when the relaunch has been scheduled.
 */
export function scheduleRelaunch(delayMs = 3000): boolean {
  const cli = findCliPath();
  if (!cli) {
    logger.error('The VS Code CLI was not found, the application cannot be restarted automatically.');
    return false;
  }

  const execPath = process.execPath;
  const args = ['-e', HELPER_SCRIPT, String(delayMs), cli, ...buildRelaunchArgs()];

  try {
    const child = spawn(execPath, args, {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    });
    child.unref();
    logger.info(`A VS Code relaunch has been scheduled in ${delayMs} ms (${cli}).`);
    return true;
  } catch (error) {
    logger.error(`Unable to schedule the VS Code relaunch: ${String(error)}`);
    return false;
  }
}

/** Restarts VS Code, asking the user to do it manually when impossible. */
export async function restartVsCode(): Promise<void> {
  const scheduled = scheduleRelaunch();
  if (!scheduled) {
    const manual = 'Restart manually';
    const choice = await vscode.window.showErrorMessage(
      'VS Code could not be restarted automatically. Please close and reopen VS Code to apply the changes.',
      manual
    );
    if (choice === manual) {
      await vscode.commands.executeCommand('workbench.action.quit');
    }
    return;
  }

  const quit = 'Quit now';
  const choice = await vscode.window.showInformationMessage(
    'VS Code will restart in a few seconds to apply the pending changes.',
    quit
  );
  if (choice === quit) {
    await vscode.commands.executeCommand('workbench.action.quit');
  }
}
