# TODOs

Track open bugs, improvements, and active tickets.

## priorities

Implementation order is not strictly defined, but the general priority is:

_when needed._

### Studies (next: STU01)

_None for now._

### Bugs (next: BUG02)

- **BUG01 - Named-profile storage mismatch (`FES 4/6` stuck after restart)**: `resolveStateDatabasePath()` writes `extensionsIdentifiers/disabled` to the Default profile `state.vscdb` instead of the active named profile because `ExtensionContext.globalStorageUri` always points to `User/globalStorage/`. Project paused on `0.1.1`; see [ACTION_PLAN.md](ACTION_PLAN.md) for the full diagnosis, VS Code API constraints, and resume options.

### Documentation (next: DOC01)

_None for now._

### Display (next: AFF01)

_None for now._

### Features (next: FEAT01)

_None for now._

### Refactoring (next: REC01)

_None for now._

### Performance (next: PERF01)

_None for now._

### Security (next: SEC01)

_None for now._

### Roadmap / Ideas to Investigate

#### Mechanisms

- **Workspace scope**: support `extensionsIdentifiers/enabled` and `extensionsIdentifiers/disabled` of the WORKSPACE scope, so a target can be disabled for one folder only.

#### Features

- **Tree view** with one row per target, instead of a Quick Pick only.
- **Per-workspace overrides**: a target disabled in one folder but enabled everywhere else.

#### Quality

- **Integration tests** against a real VS Code instance, driven by `@vscode/test-electron`.
- **Localization**: the UI strings are hardcoded in English, they would need a `package.nls.json` to be translated.

## Completed

_None for now._
