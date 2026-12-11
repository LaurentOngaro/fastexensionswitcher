# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-11

### Added

- Multi-select Quick Pick listing the managed extensions: GitHub Copilot, GitHub Copilot Chat, GitHub Copilot Language Server, Google Antigravity, Kilo Code and Mistral Vibe.
- Presets `Minimal`, `Copilot only`, `Antigravity only`, `Kilo Code only`, `Mistral Vibe only` and `Everything`.
- State remembered per VS Code profile, and re-applied at launch when `fastExtensionSwitcher.enforceAtStartup` is enabled.
- Status bar entry showing the number of managed extensions loaded, and warning when a restart is pending.
- Commands: open the switcher, toggle a target, apply a preset, show the status, restart VS Code, re-apply the remembered state, show the logs.
- Settings: `targets`, `enforceAtStartup`, `autoReload`, `showStatusBarItem`, `logLevel`.
- Keyboard shortcut `Ctrl+Alt+Shift+E` (`Cmd+Alt+Shift+E` on macOS) on the switcher.
- Unit test suite covering the payload helpers, the targets, the presets, the SQLite layer, the service and the Quick Pick builder.

[Unreleased]: https://github.com/LaurentOngaro/fastexensionswitcher/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/LaurentOngaro/fastexensionswitcher/releases/tag/v0.1.0
