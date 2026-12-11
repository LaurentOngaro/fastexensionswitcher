# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a vulnerability

Report a security issue privately to the maintainer instead of opening a public issue. You can expect an acknowledgement within a few days.

## Security model

Fast Extension Switcher is a local-only extension with **no runtime dependency** and **no network access**.

- **No network access.** The extension never opens a socket, never resolves a hostname and never performs a request. It cannot exfiltrate anything.
- **No telemetry.** Nothing is measured, nothing is reported, no analytics SDK is embedded.
- **No remote content.** No script, font or asset is loaded from the network. The marketplace icon is generated locally by `_helpers/scripts/generate-icon.js`.
- **No secret access.** The extension never reads the secret storage, the settings, the keybindings or the environment variables.

## What the extension writes

Exactly one file: the `state.vscdb` of the active VS Code profile, and within it exactly one row, `extensionsIdentifiers/disabled`.

- The identifiers that are not managed by the extension are preserved untouched.
- The write is a single SQLite upsert of that row, performed through the same table VS Code uses.
- The workspace storage, the settings and the extensions of the workspace are never written.

## Privileges

The extension runs with the default extension host privileges: no workspace trust requirement, no elevated permissions, no native module.
The only child process is the detached helper used to relaunch VS Code.

The relaunch helper runs the VS Code binary as Node.js (`ELECTRON_RUN_AS_NODE=1`), waits for the current instance to exit, and starts the VS Code CLI on the same folder.
It performs no privileged operation.
