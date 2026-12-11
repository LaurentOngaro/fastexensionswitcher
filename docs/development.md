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

Three launch configurations are available:

| Configuration                                     | Profile                           | When to use it                                                        |
| ------------------------------------------------- | --------------------------------- | --------------------------------------------------------------------- |
| `Run Extension (Isolated Profile)`                | `.dev/user-data` of the project   | The default one: the development host never touches your real profile |
| `Run Extension (Current VS Code Profile)`         | The profile of the current window | To debug against your real extensions and settings                    |
| `Run Extension (Current VS Code, Profile Prompt)` | The profile you type              | To debug against a specific profile                                   |

**Always prefer the isolated profile.** The Extension Development Host is a separate process: when it shares the `--user-data-dir` of the running VS Code, both processes open the same `state.vscdb` and compete for its lock, which can make the development host die at startup without any message.

The `watch` task must not delete the compiled output either: the development host can then start before `out/extension.js` exists.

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

The release is automated by the `Release` workflow (`.github/workflows/release.yml`).
It is triggered by a version tag and publishes the extension to both stores, then attaches the VSIX to the GitHub Release.

```bash
# 1. Bump the version in package.json, update CHANGELOG.md
npm run validate

# 2. Tag and push: the workflow does the rest
git tag v0.1.0
git push origin v0.1.0
```

The workflow performs, in order:

1. `npm ci` and `npm run package` (which chains `validate`, then `vsce package`);
2. the publication to the VS Code Marketplace with the `VSCE_PAT` secret;
3. the publication to Open VSX with the `OVSX_PAT` secret;
4. the extraction of the release notes from `CHANGELOG.md` and the attachment of the VSIX to the GitHub Release.

Both publishers run with `--skip-duplicate`, so a re-run never overwrites an already published version.

A manual re-run is available for an existing tag: `Actions > Release > Run workflow`, with the tag to release.
The tag is never moved, the workflow only rebuilds the missing artifacts and re-attaches them to the same GitHub Release.

Two repository variables can disable a store without touching the workflow:

| Variable                     | Effect when set to `false`         |
| ---------------------------- | ---------------------------------- |
| `PUBLISH_VSCODE_MARKETPLACE` | The VS Code Marketplace is skipped |
| `PUBLISH_OPEN_VSCODE`        | Open VSX is skipped                |

### Credentials

The two personal access tokens are stored as GitHub Actions secrets, `VSCE_PAT` for the VS Code Marketplace and `OVSX_PAT` for Open VSX.
They are write-only: GitHub never returns their value, so they cannot be copied by hand.

Both tokens belong to the `LaurentOngaro` publisher, the same one as AIFlowBridge, so a single token pair covers both extensions. A revoked token breaks both publications.

To install them in a fresh clone of the repository:

```bash
gh secret set VSCE_PAT --repo LaurentOngaro/fastexensionswitcher
gh secret set OVSX_PAT --repo LaurentOngaro/fastexensionswitcher
```

### Local publication

For a local build without the CI, the `publish:vscode` and `publish:openvsx` scripts read the same environment variables:

```bash
export VSCE_PAT=<token>
export OVSX_PAT=<token>
npm run publish:vscode
npm run publish:openvsx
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
