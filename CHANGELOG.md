# Changelog

> NOTE:
> This file is written in Markdown and uses the [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) format.
> The version numbers are [Semantic Versioning](https://semver.org/spec/v2.0.0.html) compliant.
> This file must not contains internal audit-trail labels (`FEAT\d+`, `STU\d+`, `BUG\d+`, `SEC\d+`, `AFF\d+`, `REC\d+`, etc.).
> Tests results are not mentioned anymore because each release is tested on the CI pipeline and fail tests block the release.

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
