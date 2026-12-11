/**
 * Minimal mock of the `vscode` module.
 *
 * The real module only exists inside the extension host, so the unit tests
 * replace it with this file through the `vscode` alias declared in
 * `vitest.config.ts`.
 */

/** Log levels, mirroring the VS Code enum. */
export enum LogLevel {
  Off = 0,
  Trace = 1,
  Debug = 2,
  Info = 3,
  Warning = 4,
  Error = 5,
}

/** Status bar alignments, mirroring the VS Code enum. */
export enum StatusBarAlignment {
  Left = 1,
  Right = 2,
}

/** Quick pick item kinds, mirroring the VS Code enum. */
export enum QuickPickItemKind {
  Separator = -1,
  Default = 0,
}

/** A theme color, mirroring the VS Code class. */
export class ThemeColor {
  constructor(public readonly id: string) {}
}

/** A file URI, mirroring the VS Code class. */
export class Uri {
  private constructor(
    readonly scheme: string,
    readonly fsPath: string,
  ) {}

  static file(fsPath: string): Uri {
    return new Uri('file', fsPath);
  }

  toString(): string {
    return `${this.scheme}://${this.fsPath}`;
  }
}

/** Mutable state shared by the mock, reset between the tests. */
export const mockState = {
  /** Extensions reported as loaded by `vscode.extensions.getExtension`. */
  loadedExtensions: new Set<string>(),
  /** Settings returned by `vscode.workspace.getConfiguration`. */
  configuration: new Map<string, unknown>(),
  /** Commands registered through `vscode.commands.registerCommand`. */
  commands: new Map<string, (...args: unknown[]) => unknown>(),
  /** Answers returned by `vscode.window.showQuickPick`. */
  quickPickAnswer: undefined as unknown,
  /** Answers returned by the message helpers. */
  messageAnswer: undefined as unknown,
  /** Messages shown through the message helpers. */
  messages: [] as Array<{ level: string; message: string }>,
  /** Output channel lines. */
  logs: [] as string[],
};

/** Resets the mutable state between the tests. */
export function resetMockState(): void {
  mockState.loadedExtensions = new Set<string>();
  mockState.configuration = new Map<string, unknown>();
  mockState.commands = new Map<string, (...args: unknown[]) => unknown>();
  mockState.quickPickAnswer = undefined;
  mockState.messageAnswer = undefined;
  mockState.messages = [];
  mockState.logs = [];
}

const disposable = { dispose: () => undefined };

/** Mock of the `vscode.window` namespace. */
export const window = {
  createOutputChannel: (_name: string, _options?: unknown) => ({
    info: (message: string) => mockState.logs.push(`info: ${message}`),
    warn: (message: string) => mockState.logs.push(`warn: ${message}`),
    error: (message: string) => mockState.logs.push(`error: ${message}`),
    debug: (message: string) => mockState.logs.push(`debug: ${message}`),
    trace: (message: string) => mockState.logs.push(`trace: ${message}`),
    show: () => undefined,
    dispose: () => undefined,
  }),
  createStatusBarItem: (_alignment?: StatusBarAlignment, _priority?: number) => ({
    text: '',
    tooltip: '',
    command: '',
    name: '',
    backgroundColor: undefined as unknown,
    show: () => undefined,
    hide: () => undefined,
    dispose: () => undefined,
  }),
  showQuickPick: async (_items: unknown, _options?: unknown) => mockState.quickPickAnswer,
  showInformationMessage: async (message: string, ..._items: unknown[]) => {
    mockState.messages.push({ level: 'info', message });
    return mockState.messageAnswer;
  },
  showWarningMessage: async (message: string, ..._items: unknown[]) => {
    mockState.messages.push({ level: 'warning', message });
    return mockState.messageAnswer;
  },
  showErrorMessage: async (message: string, ..._items: unknown[]) => {
    mockState.messages.push({ level: 'error', message });
    return mockState.messageAnswer;
  },
};

/** Mock of the `vscode.commands` namespace. */
export const commands = {
  registerCommand: (id: string, handler: (...args: unknown[]) => unknown) => {
    mockState.commands.set(id, handler);
    return disposable;
  },
  executeCommand: async (id: string, ...args: unknown[]) => {
    const handler = mockState.commands.get(id);
    if (!handler) {
      throw new Error(`Command not found: ${id}`);
    }
    return handler(...args);
  },
};

/** Mock of the `vscode.extensions` namespace. */
export const extensions = {
  getExtension: (id: string) => (mockState.loadedExtensions.has(id) ? { id } : undefined),
  onDidChange: () => disposable,
};

/** Mock of the `vscode.workspace` namespace. */
export const workspace = {
  workspaceFolders: undefined as unknown,
  getConfiguration: (_section: string) => ({
    get: <T>(key: string, defaultValue?: T): T | undefined => {
      const full = `${_section}.${key}`;
      return mockState.configuration.has(full) ? (mockState.configuration.get(full) as T) : defaultValue;
    },
    inspect: () => undefined,
  }),
  onDidChangeConfiguration: () => disposable,
};

/** Mock of the `vscode.env` namespace. */
export const env = {
  appRoot: process.cwd(),
};

export { Uri as UriClass };
export default { LogLevel, StatusBarAlignment, QuickPickItemKind, ThemeColor, Uri, window, commands, extensions, workspace, env };
