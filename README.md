# Fast Extension Switcher

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code%20Marketplace-LaurentOngaro.fastexensionswitcher-blue)](https://marketplace.visualstudio.com/items?itemName=LaurentOngaro.fastexensionswitcher)
[![Open VSX](https://img.shields.io/badge/Open%20VSX-LaurentOngaro.fastexensionswitcher-blue)](https://open-vsx.org/extension/LaurentOngaro/fastexensionswitcher)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](LICENSE)

> [!WARNING]
> **Project on hold - not recommended for use in its current state.**
> On VS Code named profiles and multi-window setups, `0.1.1` writes to the Default profile storage instead of the active named profile, so disabling extensions has no effect across restarts. Because VS Code provides no public API or command to toggle individual extensions and caches storage in the main process across windows, this extension is paused and no longer maintained. Use VS Code's built-in **Disable (Workspace)** action or native **VS Code Profiles** instead. See [ACTION_PLAN.md](ACTION_PLAN.md) and [TODO.md](TODO.md) for the technical diagnosis.

Disable and reactivate the heavy VS Code AI extensions in one click, and keep VS Code startup light.

GitHub Copilot, Google Antigravity, Kilo Code and Mistral Vibe are heavy extensions: each one adds a language server, a chat participant, an agent runtime and background processes.
Most of the time they are not needed, but they are still loaded on every VS Code start.

Fast Extension Switcher gives you a single command to turn them on and off, remembers the choice per VS Code profile, and re-applies it at launch.

## Features

- **One command**: `Fast Extension Switcher: Open the switcher` opens a multi-select list. Check the extensions you want, press Enter, done.
- **Presets**: `Minimal` (everything off), `Copilot only`, `Antigravity only`, `Kilo Code only`, `Mistral Vibe only`, `Everything`.
- **Remembered per profile**: the state is stored in the VS Code profile, so each of your profiles keeps its own set of active extensions.
- **Reconciled at launch**: if you disable an extension by hand from the Extensions view, the remembered state is re-applied on the next start.
- **Status bar entry**: shows how many managed extensions are currently loaded, and warns when a restart is pending.
- **Extra targets**: add any extension identifier through the `fastExtensionSwitcher.targets` setting.

## Quick start

1. Install the extension (Marketplace, or a local VSIX).
2. Run `Fast Extension Switcher: Open the switcher` from the Command Palette.
3. Uncheck the extensions you do not need right now.
4. Restart VS Code when prompted: the change is applied on the next start.

## Commands

| Command                                                                 | Description                                              |
| ----------------------------------------------------------------------- | -------------------------------------------------------- |
| `Fast Extension Switcher: Open the switcher`                            | Multi-select list of the managed extensions              |
| `Fast Extension Switcher: Toggle a target extension`                    | Toggle a single extension                                |
| `Fast Extension Switcher: Apply a preset`                               | Apply `Minimal`, `Copilot only`, `Kilo Code only`, ...   |
| `Fast Extension Switcher: Show the current status`                      | Read-only view of the current state                      |
| `Fast Extension Switcher: Restart VS Code to apply the pending changes` | Restart the application so the change takes effect       |
| `Fast Extension Switcher: Re-apply the remembered state`                | Write the remembered state back into the VS Code storage |
| `Fast Extension Switcher: Show logs`                                    | Open the output channel                                  |

A keyboard shortcut is bound to the switcher: `Ctrl+Alt+Shift+E` (`Cmd+Alt+Shift+E` on macOS).

## Settings

| Setting                                   | Default | Description                                                        |
| ----------------------------------------- | ------- | ------------------------------------------------------------------ |
| `fastExtensionSwitcher.targets`           | `[]`    | Extra extension identifiers (`publisher.name`) to manage           |
| `fastExtensionSwitcher.enforceAtStartup`  | `true`  | Re-apply the remembered state at launch                            |
| `fastExtensionSwitcher.autoRestart`       | `false` | Restart VS Code automatically after a change                       |
| `fastExtensionSwitcher.showStatusBarItem` | `true`  | Show the status bar entry                                          |
| `fastExtensionSwitcher.logLevel`          | `info`  | Verbosity of the output channel (`error`, `warn`, `info`, `debug`) |

## How it works

VS Code exposes no public API to enable or disable another extension.
The only durable place where that state lives is the `extensionsIdentifiers/disabled` key of the profile storage.
VS Code persists it in the `state.vscdb` file of the active profile.

Fast Extension Switcher reads and writes that key directly, using the `node:sqlite` module built into the VS Code runtime.
Nothing is downloaded, no telemetry is collected, and no file outside the VS Code profile folder is touched.

The extension keeps two views of the truth:

- the **remembered state**, stored in the extension global state, which is your intent and survives every restart;
- the **persisted state**, stored by VS Code, which is what VS Code actually applies at startup.

Both are compared on every snapshot, so the UI can tell you when a restart is required and re-apply your intent when it drifts.

**A restart of the application is required.** VS Code reads its extension enablement state when it starts and caches it in the main process afterwards, so a window reload is not enough.
The extension detects the mismatch, keeps the status bar entry orange and offers to restart VS Code for you.

Read [docs/architecture.md](docs/architecture.md) for the details and [docs/troubleshooting.md](docs/troubleshooting.md) when something does not behave as expected.

## Documentation

- [Usage](docs/usage.md)
- [Architecture](docs/architecture.md)
- [Development](docs/development.md)
- [Troubleshooting](docs/troubleshooting.md)

## License

[MIT](LICENSE)
