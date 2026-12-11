# Testing

> Part of the [agent instructions](../../AGENTS.md).

## Framework

The suite uses **vitest**, configured in `vitest.config.mts`. The test files live in `tests/` and are named `<subject>.test.ts`.

```bash
npm test                 # run the suite once
npx vitest --watch       # watch mode
npm run typecheck:tests  # type-check the test files
```

`tests/tsconfig.json` extends the root configuration with `noEmit` and `rootDir: ..`, because the root `tsconfig.json` only includes `src`.

## The `vscode` mock

The real `vscode` module only exists inside the extension host. `vitest.config.mts` aliases it to `tests/mocks/vscode.ts`, a hand-written mock exposing:

- `window.createOutputChannel`, `window.createStatusBarItem`, `window.showQuickPick`, `window.showInformationMessage`, `window.showWarningMessage`, `window.showErrorMessage`;
- `commands.registerCommand`, `commands.executeCommand`;
- `extensions.getExtension`, `extensions.onDidChange`;
- `workspace.getConfiguration`, `workspace.onDidChangeConfiguration`, `workspace.workspaceFolders`;
- `env.appRoot`;
- the `LogLevel`, `StatusBarAlignment`, `QuickPickItemKind` enums and the `ThemeColor` and `Uri` classes.

The mutable state of the mock lives in `mockState` and must be reset with `resetMockState()` at the beginning of each test.

## Test helpers

`tests/helpers.ts` provides:

- `createStateDatabase(folder)`: creates an empty `state.vscdb` with the VS Code schema;
- `readRawValue(dbPath, key)` and `writeRawValue(dbPath, key, value)`: read and write a raw storage row;
- `FakeMemento`: an in-memory `vscode.Memento`;
- `createFakeContext(folder)`: a fake `vscode.ExtensionContext` rooted in a temporary folder.

## Conventions

- One `describe` block per module, one `it` per behaviour.
- The test name states the expected behaviour, not the implementation: `removes the identifier from the VS Code storage when it is re-enabled`.
- The pure functions are tested without any mock.
- The SQLite tests are guarded with `describe.skipIf(!isSqliteAvailable())` so the suite still passes on a runtime without `node:sqlite`.
- The temporary folders are removed in `afterEach`.

## Coverage expectations

Every behaviour that can break silently must be covered:

- the payload parsing and serialization, including the malformed inputs;
- the identifier comparison, which must be case-insensitive;
- the preservation of the entries that are not managed;
- the preservation of the UUIDs;
- the reconciliation, with and without the enforcement;
- the degradation when the storage file cannot be opened.
