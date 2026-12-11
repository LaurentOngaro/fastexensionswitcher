# Development

> Part of the [Fast Extension Switcher documentation](../README.md).

## Prerequisites

- [Node.js](https://nodejs.org/) (v22.5 or later, v24 recommended: the extension uses `node:sqlite`)
- npm (included with Node.js)
- [Visual Studio Code](https://code.visualstudio.com/) 1.116 or later

## Build

```bash
# Install dependencies
npm install

# Compile TypeScript (cleans out/ first)
npm run compile

# Watch mode - recompiles on file changes
npm run watch

# Type-check the test files
npm run typecheck:tests

# Full suite
npm test
```

## Run in the Development Host

1. Open the project in VS Code
2. Press `F5` to launch the Extension Development Host
3. A new VS Code window opens with the extension loaded from source

The Development Host uses the profile of the current window. Use the `Run Extension (Current VS Code, Profile Prompt)` launch configuration to pick another profile.

## Package and install locally

```bash
# Build a .vsix package (output in dist/)
npm run package

# Install locally via CLI
code --install-extension dist/fastexensionswitcher-<VERSION>.vsix
```

Or install manually: open VS Code, then Extensions, then the `...` menu, then **Install from VSIX...** and select the file in `dist/`.

For repeatable local updates, use the helper script:

```bash
# Build, package and install into the active profile
node _helpers/scripts/build-and-install.js

# Build, package and install into every profile folder found on this machine
node _helpers/scripts/build-and-install.js -AllProfiles
```

## Quality gate

`npm run validate` is the single gate to run before opening a pull request.
It chains `compile`, `test` and `typecheck:tests`, and it is what `package`, `publish:vscode` and `publish:openvsx` call, so CI enforces the same thing locally.

```bash
npm run validate
```

## Icon

The marketplace icon is generated without any image dependency:

```bash
node _helpers/scripts/generate-icon.js
```

The script computes the pixels by hand and encodes the PNG with the `zlib` module of Node.js.

## Publish

```bash
# Publish to the VS Code Marketplace (requires a Personal Access Token)
npm run publish:vscode

# Publish only to Open VSX (Cursor, Windsurf, VSCodium, code-server)
npm run publish:openvsx

# Publish to both stores
npm run publish:all
```

## Privacy and security

Fast Extension Switcher is **local-first** by design:

- **No network access.** The extension never opens a socket, never resolves a hostname and never sends a request.
- **No telemetry.** Nothing is measured and nothing is reported.
- **No dependency at runtime.** The extension ships no `dependencies`, and uses the `node:sqlite` module built into the VS Code runtime.
- **A single file is written**: the `state.vscdb` of the active VS Code profile, and only the `extensionsIdentifiers/disabled` key of it. The extension never touches the settings, the keybindings or the extensions of the workspace.
- **Only the managed identifiers are rewritten.** Any other entry of the disabled list is preserved.
- **A backup is not required.** The write is a single SQLite upsert of one row, performed through the same table VS Code uses.

Report security issues privately: see [`SECURITY.md`](../SECURITY.md).

## License

[MIT](../LICENSE)
