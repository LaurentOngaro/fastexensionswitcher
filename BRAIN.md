# BRAIN

> Long-term project memory. Read it before starting any task, and update it before every commit.

## 1. Project intent

Fast Extension Switcher is a VS Code extension that disables and reactivates the heavy AI extensions of the user.
The managed extensions are GitHub Copilot, Google Antigravity, Kilo Code and Mistral Vibe.

The user goal is twofold:

- **avoid loading them uselessly at VS Code startup**;
- **reactivate quickly what is actually needed**.

The second point is why the state is _remembered_ rather than merely _applied_: the extension keeps the intent of the user and re-applies it at every launch.

## 2. The critical finding: VS Code has no enablement API

This was researched exhaustively against the VS Code 1.149.0 binaries installed on the development machine.
The conclusions are stable and must not be re-litigated without a new VS Code release.

| Question                                                                                 | Answer                                                                                                                                                      |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is there a public API to disable an extension?                                           | No. [microsoft/vscode#15466](https://github.com/microsoft/vscode/issues/15466) was closed as "we do not plan to address it"                                 |
| Is there a command to enable or disable one extension?                                   | No. The request [microsoft/vscode#201672](https://github.com/microsoft/vscode/issues/201672) was closed as out-of-scope in December 2025                    |
| Do the internal actions `extensions.enableGlobally` / `extensions.disableGlobally` help? | No. They are `Action2` instances used by the extension editor, not registered commands, so `executeCommand` cannot reach them                               |
| Do `workbench.extensions.action.enableAll` / `disableAll` help?                          | No. They are bulk operations over every installed extension                                                                                                 |
| Can the CLI do it?                                                                       | No. VS Code 1.149 only knows `--disable-extension <ext-id>`, which is a session-only launch flag. The `--enable-extension` option does not exist anymore    |
| Can the storage be written through the extension API?                                    | No. `MainThreadStorage.$setValue` stores the payload under the extension identifier as the key, so the `extensionsIdentifiers/disabled` key is out of reach |

The **only** durable location of the state is the `extensionsIdentifiers/disabled` key of the PROFILE storage scope.
VS Code stores it in the `state.vscdb` SQLite file of the active profile.

## 3. The mechanism

`node:sqlite` is built into the Node.js runtime embedded in VS Code. Verified on the development machine:

```text
node 24.22.3, electron 43.8.13, sqlite 3.54.1 (VS Code 1.149.0)
```

The `DatabaseSync` class is therefore available in the extension host without any native dependency.
The extension reads and writes the `ItemTable` row directly, with the same upsert VS Code uses.

`src/fastexensionswitcher/vscode-storage.ts` is the only module allowed to know the schema, the storage key and the file location.
See [`docs/agent-instructions/storage.md`](docs/agent-instructions/storage.md) for the rules.

## 4. The states and the reconciliation

| State      | Location               | Owner          | Role                                                  |
| ---------- | ---------------------- | -------------- | ----------------------------------------------------- |
| Remembered | Extension global state | This extension | The explicit choices of the user, per VS Code profile |
| Persisted  | `state.vscdb`          | VS Code        | What VS Code applies at the next start                |
| Runtime    | `vscode.extensions`    | VS Code        | What is loaded in the current window                  |

The remembered state holds the **explicit choices**, not a flat list of disabled identifiers.

A flat list means "everything not in the list is enabled", and VS Code ships `github.copilot-chat` disabled by default: the 0.1.0 release therefore enabled Copilot Chat as soon as it was installed, on a fresh profile.
With explicit choices, a target the user never touched keeps the state VS Code gave it, and the reconciliation writes nothing at all until the user expresses a choice.

The state of the 0.1.0 release is migrated on read: a flat `disabled` list becomes a set of explicit `disabled` choices.

The remembered state is the source of truth for the targets the user touched.
The extension reconciles it into the persisted state at every launch, which closes the drift in both directions.
An extension disabled by hand is disabled again, and an extension enabled by hand is disabled again.

Reconciliation is skipped when `fastExtensionSwitcher.enforceAtStartup` is `false`, and only the identifiers the user decided about are ever rewritten.

## 5. A restart of the application is required

VS Code caches the storage scopes in the **main process**, not only in the renderer: both own a `CachedSQLiteStorageDatabase` in VS Code 1.149.0.
The main process serves the values from its own cache, so a window reload keeps the old values.

Consequences, verified empirically on a throwaway profile:

- an application restart **does** apply the change: an extension written in the disabled list is not activated at the next start;
- a window reload **does not** apply it.

The extension therefore only offers the application restart, and the `autoReload` setting of the 0.1.0 release was renamed `autoRestart` in 0.1.1.

The extension compensates on three levels:

1. it offers a full restart of the application, implemented in `src/fastexensionswitcher/restart.ts`;
2. it re-applies the remembered state at every activation, so a lost write is self-healing;
3. it keeps a **pending list** of the targets whose change is not applied to the running window, so the user is never left guessing.

### The pending list

The pending list is the fourth piece of the model, next to the remembered state, the persisted state and the runtime state.

A target is pending when the running window contradicts the intent: the extension is loaded but must be disabled, or it is disabled in the profile but must be enabled.

The 0.1.0 release compared the remembered state with the **persisted** state instead.
Right after a change, the two are identical by construction, so the extension believed everything was applied and never asked for a restart.
This was the bug reported by the user on the 0.1.0 release.

### The Extension Development Host must be isolated

The development host is a separate process that shares the `--user-data-dir` of the running VS Code by default.
Both processes then open the same `state.vscdb` and compete for its lock, and the development host can die at startup **without any message**: empty log session, no crash in the Windows event log, graceful exit.

The default launch configuration now points `--user-data-dir` to `${workspaceFolder}/.dev/user-data`.
The `watch` task no longer deletes `out/` either, because the development host can start before the compilation finishes.

## 6. Target identifiers

The identifiers were read from the installed extensions of the development machine, not guessed:

| Family        | Identifier                       | Display name            |
| ------------- | -------------------------------- | ----------------------- |
| `copilot`     | `GitHub.copilot`                 | GitHub Copilot          |
| `copilot`     | `GitHub.copilot-chat`            | GitHub Copilot Chat     |
| `copilot`     | `GitHub.copilot-language-server` | Copilot Language Server |
| `antigravity` | `google.google-antigravity`      | Google Antigravity      |
| `kilo`        | `kilocode.kilo-code`             | Kilo Code               |
| `vibe`        | `mistralai.mistral-vibe-code`    | Mistral Vibe            |

The UUID of an installed extension is read from the `extensions.json` registry of the extensions folder.
It is preserved when the payload is rewritten, otherwise VS Code would no longer match the installed copy.

## 7. Design decisions

| Decision                                     | Rationale                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Write the profile storage directly           | It is the only durable mechanism, and `node:sqlite` removes the native dependency                 |
| Keep a remembered state                      | It makes the "remember the state at launch" requirement work, and makes a lost write self-healing |
| Only the profile scope                       | The workspace scope belongs to the `Disable (Workspace)` action of VS Code                        |
| Preserve the unmanaged entries               | The extension must not fight with the other tools of the user                                     |
| Restart the application, not only the window | A window reload does not necessarily re-read the storage scopes                                   |
| No runtime dependency                        | The extension ships nothing but its own code                                                      |

## 8. Publication

The publication follows the same pipeline as AIFlowBridge:

- the `Release` workflow (`.github/workflows/release.yml`) is triggered by a `v*.*.*` tag;
- it builds the VSIX with `npm run package`, publishes to the VS Code Marketplace with `VSCE_PAT`, publishes to Open VSX with `OVSX_PAT`, then attaches the VSIX to the GitHub Release;
- both publishers use `--skip-duplicate`, and a manual dispatch on an existing tag rebuilds only the missing artifacts;
- the repository variables `PUBLISH_VSCODE_MARKETPLACE` and `PUBLISH_OPEN_VSCODE` can disable a store without touching the workflow.

The two tokens live as GitHub Actions secrets and are **write-only**: GitHub never returns their value.
They were copied from the AIFlowBridge repository through a one-shot workflow, because both extensions share the same `LaurentOngaro` publisher.
The temporary workflow and the temporary GitHub token used for the copy were removed right after.

### The changelog format is a release constraint

The `Release` workflow extracts the release notes with an `awk` that matches the heading `## <version>`, for example `## 0.1.0`.
The Keep a Changelog bracket syntax (`## [0.1.0] - 2026-12-11`) is **not** matched: the notes would come out empty.

The changelog therefore uses the AIFlowBridge format: a bare `## <version>` heading, then `### Added`, `### Changed`, `### Removed` subsections, and no `Unreleased` section.

## 9. Environments

- Development machine: Windows 11, VS Code 1.149.0 stable, Node.js 26.14.0 for the tooling, Node.js 24.22.3 for the extension host.
- The user runs many VS Code profiles (Odin, Unity, UE/UEFN, C++/Python, Lua, JavaScript, Godot, ...). The per-profile storage is a first-class concern, not an edge case.
- **2026-12-11 finding (`globalStorageUri` vs named profiles):** in VS Code, `ExtensionContext.globalState` is stored inside `User/profiles/<profileId>/globalStorage/state.vscdb`, whereas `ExtensionContext.globalStorageUri` always resolves to the root `User/globalStorage/<extensionId>` folder. Deriving `state.vscdb` from `globalStorageUri` therefore writes to the Default profile instead of the active named profile. Project paused on `0.1.1` (see `ACTION_PLAN.md`).
