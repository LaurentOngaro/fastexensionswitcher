# Architecture

> Part of the [agent instructions](../../AGENTS.md).

## File structure

The user-facing tree lives in [`docs/architecture.md`](../architecture.md). The agent-relevant part is:

- `src/fastexensionswitcher/` - the domain layer. Pure logic plus the SQLite access, no dependency on the VS Code API beyond `vscode.extensions` and `vscode.window`.
- `src/runtime/` - the VS Code layer. Commands, activation and deactivation.
- `src/logger.ts`, `src/config.ts` - the two modules allowed to read the VS Code API from the domain layer.
- `src/consts.ts` - compile-time constants, including the storage keys.

## Layering rules

1. The domain layer never imports `src/runtime/`.
2. The runtime layer never re-implements domain logic.
3. Anything that touches the file system or the SQLite database lives in `src/fastexensionswitcher/vscode-storage.ts`.
4. Pure functions stay pure: `src/fastexensionswitcher/disabled-list.ts` and the helpers of `targets.ts` have no I/O, which is what makes them unit-testable without a mock.

## The storage contract

`src/fastexensionswitcher/vscode-storage.ts` is the only module allowed to know:

- the SQLite schema (`ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB)`);
- the storage key (`extensionsIdentifiers/disabled`);
- the location of the profile database (derived from `ExtensionContext.globalStorageUri`).

The module loads `node:sqlite` lazily and never throws at import time.
When the module is missing, `VscodeStorage.open` raises a `StorageAccessError` and the service degrades to a read-only mode.

## The two states

`src/fastexensionswitcher/service.ts` owns the reconciliation between:

- the **remembered state** (`RememberedStateStore`, extension global state, scoped to the VS Code profile): the explicit choices of the user, one entry per target they touched;
- the **persisted state** (`state.vscdb`, profile scope, owned by VS Code).

A target the user never touched is not written at all, so the defaults of VS Code stay untouched.

`reconcile()` compares them and writes the remembered state back when `enforce` is true. It never removes an entry that is not managed by the extension.

The **pending list** lives with the remembered state: it holds the targets whose change is not applied to the running window yet, which is the only reliable way to say "a restart is required".

## Logging

- `src/logger.ts` wraps `vscode.LogOutputChannel`, with a level driven by `fastExtensionSwitcher.logLevel`.
- Every line is prefixed with `[FastExtensionSwitcher]`.
- The domain layer logs through the same wrapper, so the channel is the single source of truth.

## UI

- `src/fastexensionswitcher/ui/quickpick.ts` builds the items and the detail lines. The list is multi-select: a checked item means the extension must be enabled.
- `src/fastexensionswitcher/ui/statusbar.ts` shows `FES <loaded>/<total>` and turns orange when a change is pending.
- Both read the state through `ExtensionSwitcherService.getSnapshot()`, never directly from the storage.

## Restart helper

`src/fastexensionswitcher/restart.ts` spawns a detached Node process that waits for the current instance to exit, then launches the VS Code CLI with the same folder.
The helper uses `process.execPath` with `ELECTRON_RUN_AS_NODE=1`, which is the Node.js runtime embedded in the VS Code binary.
