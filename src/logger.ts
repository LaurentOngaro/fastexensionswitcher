import vscode, { type LogOutputChannel, type LogLevel } from 'vscode';
import { LOG_PREFIX, OUTPUT_CHANNEL_NAME } from './consts';

let channel: LogOutputChannel | undefined;
let currentLevel: LogLevel = vscode.LogLevel.Info;

const LEVEL_ORDER: Record<LogLevel, number> = {
  [vscode.LogLevel.Off]: 0,
  [vscode.LogLevel.Trace]: 1,
  [vscode.LogLevel.Debug]: 2,
  [vscode.LogLevel.Info]: 3,
  [vscode.LogLevel.Warning]: 4,
  [vscode.LogLevel.Error]: 5,
};

function getChannel(): LogOutputChannel {
  if (!channel) {
    channel = vscode.window.createOutputChannel(OUTPUT_CHANNEL_NAME, { log: true });
  }
  return channel;
}

function formatMessage(args: unknown[]): string {
  return args
    .map((a) => {
      if (typeof a === 'string') return a;
      if (a instanceof Error) return a.stack ?? a.message;
      try {
        return JSON.stringify(a);
      } catch {
        return String(a);
      }
    })
    .join(' ');
}

function isEnabled(level: LogLevel): boolean {
  return LEVEL_ORDER[level] <= LEVEL_ORDER[currentLevel];
}

/**
 * Output channel wrapper.
 *
 * The verbosity is driven by the `fastExtensionSwitcher.logLevel` setting and
 * can be updated at runtime through `setLevel`.
 */
export const logger = {
  setLevel: (level: LogLevel): void => {
    currentLevel = level;
    getChannel().trace(`${LOG_PREFIX} log level set to ${vscode.LogLevel[level]}`);
  },
  error: (...args: unknown[]): void => {
    if (isEnabled(vscode.LogLevel.Error)) getChannel().error(formatMessage(args));
  },
  warn: (...args: unknown[]): void => {
    if (isEnabled(vscode.LogLevel.Warning)) getChannel().warn(formatMessage(args));
  },
  info: (...args: unknown[]): void => {
    if (isEnabled(vscode.LogLevel.Info)) getChannel().info(formatMessage(args));
  },
  debug: (...args: unknown[]): void => {
    if (isEnabled(vscode.LogLevel.Debug)) getChannel().debug(formatMessage(args));
  },
  trace: (...args: unknown[]): void => {
    if (isEnabled(vscode.LogLevel.Trace)) getChannel().trace(formatMessage(args));
  },
  show: (): void => {
    getChannel().show();
  },
  dispose: (): void => {
    channel?.dispose();
    channel = undefined;
  },
};
