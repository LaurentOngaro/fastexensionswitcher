# Changelog

> NOTE:
> This file is written in Markdown and uses the [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) format.
> The version numbers are [Semantic Versioning](https://semver.org/spec/v2.0.0.html) compliant.
> This file must not contains internal audit-trail labels (`FEAT\d+`, `STU\d+`, `BUG\d+`, `SEC\d+`, `AFF\d+`, `REC\d+`, etc.).
> Tests results are not mentioned anymore because each release is tested on the CI pipeline and fail tests block the release.

## 0.1.1

### Fixed

- **The restart prompt never appeared.** The pending state was computed by comparing the remembered state with the persisted state. Right after a change, the two are identical by construction, so the extension believed everything was applied and stayed silent. The comparison now uses the state of the running window: a restart is required as soon as the window contradicts the intent. This is the bug that made the unchecked extensions look like they had been applied while they were still loaded.
- **A window reload was offered as a remedy.** It does not work: VS Code caches its storage scopes in the main process, so the new state is only read when the application starts. The prompt now offers the application restart only, and the status bar entry stays orange until the change is really applied.
- **The Extension Development Host could die at startup.** The development host shares the `--user-data-dir` of the running VS Code, so both processes opened the same `state.vscdb` and fought over its lock. The default launch configuration now isolates the development host in a dedicated `.dev/` folder, and the `watch` task no longer deletes the compiled output while a development host is starting.

- **The detail line of the switcher is explicit**: `loaded in this window`, `enabled in the profile` and `restart required to apply the change`.

### Changed

- **The extensions VS Code disables by default are left alone.** The remembered state used to be a flat list of disabled identifiers, which meant "everything not in the list is enabled". On a fresh profile, VS Code disables `github.copilot-chat` by default, so the extension enabled it as soon as it was installed. The remembered state now holds the **explicit choices** of the user, and a target the user never touched keeps the state VS Code gave it. The state of the 0.1.0 release is migrated automatically.
- **The `fastExtensionSwitcher.autoReload` setting is renamed `fastExtensionSwitcher.autoRestart`.** A window reload cannot apply an extension state change, so the automatic behavior now restarts the application.
- **The relaunch helper waits for the current process to exit** before starting VS Code again, so two instances can never run at the same time. It can be cancelled when the user picks `Later`.

## 0.1.0

### Added

- **One command to switch the heavy AI extensions.** `Fast Extension Switcher: Open the switcher` opens a multi-select list of the managed extensions. A checked row means the extension must be enabled, and the selection is written to the VS Code profile storage right away.
- **Six presets.** `Minimal` (everything disabled), `Copilot only`, `Antigravity only`, `Kilo Code only`, `Mistral Vibe only` and `Everything`. The custom targets declared in `fastExtensionSwitcher.targets` are only kept by `Everything`.
- **Six managed targets.** GitHub Copilot, GitHub Copilot Chat, GitHub Copilot Language Server, Google Antigravity, Kilo Code and Mistral Vibe. Any other extension can be added through the `fastExtensionSwitcher.targets` setting.
- **A state remembered per VS Code profile.** The intent of the user lives in the extension global state, which VS Code scopes to the active profile. Each of the profiles therefore keeps its own set of active extensions.
- **Reconciliation at launch.** When `fastExtensionSwitcher.enforceAtStartup` is enabled, the remembered state is re-applied into the VS Code storage on every start, so an extension disabled by hand from the Extensions view is disabled again.
- **A status bar entry.** It shows how many managed extensions are currently loaded and turns orange when a restart is pending.
- **Seven commands.** Open the switcher, toggle a target, apply a preset, show the current status, restart VS Code, re-apply the remembered state and show the logs.
- **Five settings.** `targets`, `enforceAtStartup`, `autoReload`, `showStatusBarItem` and `logLevel`.
- **A keyboard shortcut.** `Ctrl+Alt+Shift+E` (`Cmd+Alt+Shift+E` on macOS) on the switcher.
- **A release pipeline.** The `Release` workflow publishes the VSIX to the VS Code Marketplace and to Open VSX from a version tag, and attaches it to the GitHub Release.

### Notes

- The enablement state is written directly into the `state.vscdb` file of the active VS Code profile, because VS Code exposes no API to enable or disable another extension. The write uses the `node:sqlite` module built into the VS Code runtime, so the extension ships no native dependency.
- A restart of the application is required for a change to be applied, because VS Code caches its storage scopes.
- The extension has no runtime dependency, no telemetry and no network access.
