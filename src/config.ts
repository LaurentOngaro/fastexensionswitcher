import vscode from 'vscode';
import { CONFIG_SECTION } from './consts';

/** Verbosity of the output channel. */
export type LogLevelName = 'error' | 'warn' | 'info' | 'debug';

function getConfig(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration(CONFIG_SECTION);
}

/** Extra extension identifiers declared by the user in the settings. */
export function getExtraTargets(): string[] {
  const raw = getConfig().get<unknown>('targets', []);
  if (!Array.isArray(raw)) {
    return [];
  }
  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (trimmed.length > 0 && !result.includes(trimmed)) {
      result.push(trimmed);
    }
  }
  return result;
}

/** `true` when the remembered state must be re-applied at every launch. */
export function isEnforceAtStartupEnabled(): boolean {
  return getConfig().get<boolean>('enforceAtStartup', true);
}

/**
 * `true` when the application must be restarted automatically after a change.
 *
 * A window reload is not enough: VS Code caches its storage scopes in the main
 * process and only reads the extension enablement state at startup.
 */
export function isAutoRestartEnabled(): boolean {
  return getConfig().get<boolean>('autoRestart', false);
}

/** `true` when the status bar entry must be displayed. */
export function isStatusBarItemEnabled(): boolean {
  return getConfig().get<boolean>('showStatusBarItem', true);
}

/** Verbosity of the output channel, as configured by the user. */
export function getLogLevel(): LogLevelName {
  const raw = getConfig().get<string>('logLevel', 'info');
  if (raw === 'error' || raw === 'warn' || raw === 'info' || raw === 'debug') {
    return raw;
  }
  return 'info';
}

/** Maps the configured verbosity onto the VS Code log level enum. */
export function toVscodeLogLevel(level: LogLevelName): vscode.LogLevel {
  switch (level) {
    case 'error':
      return vscode.LogLevel.Error;
    case 'warn':
      return vscode.LogLevel.Warning;
    case 'debug':
      return vscode.LogLevel.Debug;
    case 'info':
    default:
      return vscode.LogLevel.Info;
  }
}
