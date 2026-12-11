# TODO

> Backlog of the ideas that are not part of the 0.1.0 scope.

## Mechanisms

- [ ] **Workspace scope**: support `extensionsIdentifiers/enabled` and `extensionsIdentifiers/disabled` of the WORKSPACE scope, so a target can be disabled for one folder only.
- [ ] **Live enablement**: find a supported way to apply a change without a restart. The VS Code team closed the request for the missing commands, so this stays blocked upstream.
- [ ] **Ask VS Code for the API**: the issue [microsoft/vscode#201672](https://github.com/microsoft/vscode/issues/201672) is the right place to follow.

## Features

- [ ] **Tree view** with one row per target, instead of a Quick Pick only.
- [ ] **Profiles of profiles**: save several named sets and switch between them with one command.
- [ ] **Per-workspace overrides**: a target disabled in one folder but enabled everywhere else.
- [ ] **Import and export** of a set, as JSON, to share it with the team.
- [ ] **Startup impact report**: measure the time saved by the disabled extensions and display it in the status bar.

## Quality

- [ ] **Integration tests** against a real VS Code instance, driven by `@vscode/test-electron`.
- [ ] **Benchmark**: measure the startup time with and without the targets disabled.
- [ ] **Localization**: the UI strings are hardcoded in English, they would need a `package.nls.json` to be translated.
