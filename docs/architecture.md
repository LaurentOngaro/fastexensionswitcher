# Architecture

> Part of the [Fast Extension Switcher documentation](../README.md).

## Why a direct storage write

VS Code exposes no public API to enable or disable another extension.
The `workbench.extensions.action.*` commands only cover bulk operations (`enableAll`, `disableAll`).
The per-extension actions exposed by the Extensions view are internal actions, not registered commands.

The only durable place where the enablement state of an extension lives is the `extensionsIdentifiers/disabled` key of the profile storage scope:

```json
[{ "id": "GitHub.copilot-chat" }, { "id": "kilocode.kilo-code", "uuid": "849d53b8-0eb4-4e6b-b73f-870eefcbbf1b" }]
```

That key is stored by VS Code in a SQLite database called `state.vscdb`, inside the `globalStorage` folder of the active profile.
The extension therefore reads and writes that file directly.

The `node:sqlite` module is built into the Node.js runtime embedded in VS Code (Node 22.5 and later), so the extension ships no native dependency.
`src/fastexensionswitcher/vscode-storage.ts` loads it lazily and degrades gracefully when it is missing.

## The two states

| State      | Location                     | Owner          | Purpose                                     |
| ---------- | ---------------------------- | -------------- | ------------------------------------------- |
| Remembered | Extension global state       | This extension | The intent of the user, per VS Code profile |
| Persisted  | `state.vscdb`, profile scope | VS Code        | What VS Code applies at the next start      |
| Runtime    | `vscode.extensions.all`      | VS Code        | What is loaded in the current window        |

The three are compared on every snapshot:

- `desiredEnabled` comes from the remembered state;
- `persistedDisabled` comes from the `state.vscdb` payload;
- `runtimeActive` tells whether the extension is loaded right now.

A target is flagged as `pendingReload` when the remembered state and the persisted state disagree. The status bar entry turns orange and the UI asks for a restart.

## Reconciliation at launch

On activation the extension compares the remembered state with the persisted state.
When `fastExtensionSwitcher.enforceAtStartup` is enabled, it writes the remembered state back into the `state.vscdb` payload.

That closes the drift in both directions:

- an extension disabled by hand from the Extensions view is disabled again at the next launch;
- an extension enabled by hand is disabled again at the next launch.

The reconciliation only touches the managed identifiers.
Any other entry of the `extensionsIdentifiers/disabled` payload is preserved untouched, so the extensions managed outside this extension keep their state.

## Applying a change

A change is written to the profile storage immediately.
VS Code caches its storage scopes, so the running instance does not see the new value: the change is applied when the application starts again.

Two shortcuts are offered:

- **Reload window** (`workbench.action.reloadWindow`), the fastest option, which restarts the renderer;
- **Restart VS Code**, which relaunches the whole application through the bundled CLI, because a window reload does not necessarily re-read the storage scopes.

When `fastExtensionSwitcher.autoReload` is enabled, the window is reloaded without asking.

## Storage layout

| Scope     | File                                                      | Key                              |
| --------- | --------------------------------------------------------- | -------------------------------- |
| Profile   | `<userData>/User/globalStorage/state.vscdb`               | `extensionsIdentifiers/disabled` |
| Profile   | `<userData>/User/profiles/<id>/globalStorage/state.vscdb` | `extensionsIdentifiers/disabled` |
| Workspace | `<userData>/User/workspaceStorage/<id>/state.vscdb`       | `extensionsIdentifiers/enabled`  |

The profile file is located from `ExtensionContext.globalStorageUri`: the extension global storage folder always sits next to the `state.vscdb` file of the profile.
That is true for the default profile as well as for a named profile.

## Source layout

```text
src/
  extension.ts                 entry point, re-exports the runtime
  consts.ts                    compile-time constants
  config.ts                    settings readers
  logger.ts                    output channel wrapper
  types.ts                     shared types
  runtime/
    index.ts                   re-export of the lifecycle
    lifecycle.ts               activation and deactivation
    commands.ts                command registration
  fastexensionswitcher/
    index.ts                   barrel file
    targets.ts                 target registry and presets
    disabled-list.ts           pure helpers around the storage payload
    state-store.ts             remembered state (extension global state)
    vscode-storage.ts          SQLite access to state.vscdb
    service.ts                 orchestration of the two states
    restart.ts                 application relaunch helper
    ui/
      quickpick.ts             the switcher Quick Pick
      statusbar.ts             status bar entry
```

The domain layer (`src/fastexensionswitcher/`) holds the logic and can be unit-tested without an extension host.
The runtime layer (`src/runtime/`) is the only part that touches the VS Code API, apart from the logger and the configuration reader.
