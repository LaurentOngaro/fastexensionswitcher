# ACTION PLAN

> Short-term actions and blockers. Updated before every commit.

## Status

Project paused on `0.1.1` (2026-12-11). Native VS Code mechanisms (`Disable (Workspace)` in the Extensions view or dedicated VS Code Profiles) are preferred for now over debugging internal VS Code storage workarounds. A `[!WARNING]` notice was added to [README.md](README.md) and the extension is slated to be unpublished from VS Code Marketplace and Open VSX.

## Diagnosis and Resume Notes (2026-12-11)

Observed symptom on `0.1.1`: disabling managed extensions had no effect even after reloading the window or closing/reopening VS Code, and the status bar stayed stuck on `FES 4/6` (warning/spinning).

### Root causes identified

1. **Named-profile storage path bug (`src/fastexensionswitcher/vscode-storage.ts`)**:
   - `ExtensionContext.globalState` (`rememberedState`) is stored inside the active named profile database (`User/profiles/<profileId>/globalStorage/state.vscdb`, e.g. `187cdfc2` for `C++_Python`).
   - However, `ExtensionContext.globalStorageUri` always points to the root `User/globalStorage/<extensionId>` folder, never to `User/profiles/<profileId>/globalStorage/`.
   - Because `resolveStateDatabasePath()` derives `state.vscdb` from `path.dirname(globalStorageUri)`, `persistDisabled()` wrote `extensionsIdentifiers/disabled` into the **Default** profile (`User/globalStorage/state.vscdb`) instead of the active named profile. At launch, `reconcile()` read the same Default database, saw no drift, and left the 4 active targets loaded.
2. **Multi-window main-process cache**:
   - VS Code caches `ItemTable` in the main process (`CachedSQLiteStorageDatabase`). Closing and reopening a single window while other VS Code windows remain open does not re-read `state.vscdb`.
3. **Structural VS Code limitations (verified against installed `workbench.desktop.main.js`)**:
   - No public API (`vscode.extensions`) and no registered command exist to enable/disable a single extension (`extensions.disableGlobally` and `extensions.enableGlobally` are internal UI action classes, not registered commands; `workbench.extensions.action.disableAll` / `enableAll` only act in bulk).
   - `ExtensionContext` does not expose the active named profile ID.
   - `kilocode.kilo-code`, `google.google-antigravity`, and `mistralai.mistral-vibe-code` are installed with `isApplicationScoped: true` in `~/.vscode/extensions/extensions.json`.

### Options if resuming later

- **Fix profile resolution**: resolve the active profile `state.vscdb` from `User/globalStorage/storage.json` (`profileAssociations.workspaces` / `emptyWindows`) instead of `globalStorageUri`, falling back to the Default profile when unmapped, and preserve UUIDs from `extensions.json`. Note that a full exit of all VS Code windows would still be required for profile-scope changes to take effect.
- **Alternative (workspace scope)**: target `User/workspaceStorage/<workspaceId>/state.vscdb` (via `path.dirname(context.storageUri.fsPath)`) with `extensionsIdentifiers/disabled` / `extensionsIdentifiers/enabled`, which VS Code applies on a simple `Reload Window` without closing all windows.

## Blockers

- Structural friction with VS Code internals (no single-extension enablement API, no active-profile API, main-process SQLite cache across windows).
