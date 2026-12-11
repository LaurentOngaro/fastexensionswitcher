import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { logger } from '../logger';

/**
 * Restarts the whole VS Code application.
 *
 * A window reload is not enough: VS Code caches its storage scopes in the main
 * process, so a change written into `state.vscdb` is only read again when the
 * application starts. The helper below waits for the current process to exit,
 * then spawns the VS Code CLI with the same folder.
 */

/** Helper script executed by Node in a detached process. */
const HELPER_SCRIPT = [
  "const { spawn } = require('node:child_process');",
  "const fs = require('node:fs');",
  'const pid = Number(process.argv[1]);',
  'const bin = process.argv[2];',
  'const args = process.argv.slice(3);',
  'const marker = process.argv[process.argv.length - 1];',
  'const realArgs = args.slice(0, -1);',
  'const isAlive = () => {',
  '  try {',
  '    process.kill(pid, 0);',
  '    return true;',
  '  } catch {',
  '    return false;',
  '  }',
  '};',
  'const check = () => {',
  '  if (isAlive()) {',
  '    setTimeout(check, 500);',
  '    return;',
  '  }',
  '  if (marker && fs.existsSync(marker)) {',
  '    return;',
  '  }',
  "  const child = spawn(bin, realArgs, { detached: true, stdio: 'ignore' });",
  '  child.unref();',
  '};',
  'setTimeout(check, 500);'
].join('\n');

/** Path of the marker file used to cancel a scheduled relaunch. */
let cancelMarker: string | undefined;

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
 * The helper waits for the current process to exit, so the application is never
 * duplicated. It can be cancelled with `cancelRelaunch`.
 *
 * @returns `true` when the relaunch has been scheduled.
 */
export function scheduleRelaunch(): boolean {
  const cli = findCliPath();
  if (!cli) {
    logger.error('The VS Code CLI was not found, the application cannot be restarted automatically.');
    return false;
  }

  const execPath = process.execPath;
  cancelMarker = path.join(os.tmpdir(), `fes-relaunch-${process.pid}.cancel`);
  const args = ['-e', HELPER_SCRIPT, String(process.pid), cli, ...buildRelaunchArgs(), cancelMarker];

  try {
    const child = spawn(execPath, args, {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    });
    child.unref();
    logger.info(`A VS Code relaunch has been scheduled (${cli}).`);
    return true;
  } catch (error) {
    logger.error(`Unable to schedule the VS Code relaunch: ${String(error)}`);
    return false;
  }
}

/** Cancels a scheduled relaunch. */
export function cancelRelaunch(): void {
  if (!cancelMarker) {
    return;
  }
  try {
    fs.writeFileSync(cancelMarker, 'cancelled');
  } catch (error) {
    logger.error(`Unable to cancel the VS Code relaunch: ${String(error)}`);
  }
}

/** Restarts VS Code, asking the user to do it manually when impossible. */
export async function restartVsCode(): Promise<void> {
  if (!scheduleRelaunch()) {
    const manual = 'Quit manually';
    const choice = await vscode.window.showErrorMessage(
      'VS Code could not be restarted automatically. Please close and reopen VS Code to apply the changes.',
      manual
    );
    if (choice === manual) {
      await vscode.commands.executeCommand('workbench.action.quit');
    }
    return;
  }

  const now = 'Restart now';
  const later = 'Later';
  const choice = await vscode.window.showInformationMessage(
    'VS Code will restart to apply the pending changes. A window reload is not enough: VS Code only reads its extension state at startup.',
    now,
    later
  );

  if (choice === now) {
    await vscode.commands.executeCommand('workbench.action.quit');
    return;
  }

  cancelRelaunch();
}
