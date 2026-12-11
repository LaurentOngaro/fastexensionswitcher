# Usage

> Part of the [Fast Extension Switcher documentation](../README.md).

## The switcher

Run `Fast Extension Switcher: Open the switcher` from the Command Palette, or click the status bar entry.

The list shows one row per managed extension:

- the **label** is the extension name;
- the **description** is the extension identifier;
- the **detail** line tells what VS Code currently does with it: whether it is loaded in the window, whether it is disabled in the profile, and whether a restart is pending.

A checked row means the extension must be enabled.
The checkbox reflects the **effective state**: an extension you never touched keeps the state VS Code gave it, so `GitHub Copilot Chat` appears unchecked on a fresh profile, exactly like the Extensions view shows it.

Unchecking or checking a row registers an explicit choice, which the extension then enforces at every launch. A row you never touch stays under the control of VS Code.

The bottom of the list holds three actions:

- `Re-apply the remembered state` writes the remembered state back into the VS Code storage;
- `Apply a preset` opens the preset list;
- `Restart VS Code to apply the pending changes` relaunches the application.

## Presets

| Preset              | Result                                    |
| ------------------- | ----------------------------------------- |
| `Minimal`           | Every managed extension is disabled       |
| `Copilot only`      | Only the GitHub Copilot family is enabled |
| `Antigravity only`  | Only Google Antigravity is enabled        |
| `Kilo Code only`    | Only Kilo Code is enabled                 |
| `Mistral Vibe only` | Only Mistral Vibe is enabled              |
| `Everything`        | Every managed extension is enabled        |

Custom targets declared in `fastExtensionSwitcher.targets` are only kept by the `Everything` preset, because no other preset can guess whether they are needed.

## Restart semantics

The state is written to disk immediately, but VS Code reads its extension enablement state when the application starts and caches it in the main process afterwards.
That is why the extension asks for a **restart of the application**: a window reload is not enough, because the main process keeps serving the old value from its cache.

The prompt offers two choices:

- **Restart VS Code now**: the application quits and starts again on the same folder, and the change is applied;
- **Later**: nothing happens, and the status bar entry keeps an orange background until the restart.

The status bar entry shows `FES <loaded>/<total>` and turns orange as long as a change is pending.
The `Show the current status` command prints the same information in a modal, with a `restart required` mention on every target whose change is not applied yet.

## Profiles

VS Code profiles are supported natively: the state is stored in the profile storage, so each profile keeps its own set of active extensions.
Switching profile switches the set of extensions.

The remembered state follows the same rule: it lives in the extension global state, which VS Code scopes to the active profile.

## Adding your own targets

Any extension can be added to the list:

```jsonc
{
  "fastExtensionSwitcher.targets": ["acme.my-heavy-extension"],
}
```

The identifier is the one shown in the Extensions view, in the `publisher.name` form. Custom targets belong to the `custom` family and are only enabled by the `Everything` preset.

## Automatic restart

Set `fastExtensionSwitcher.autoRestart` to `true` to restart VS Code as soon as a change is applied, without the confirmation prompt.

The application is quit and started again on the same folder, so the unsaved work is restored by VS Code itself.

## Enforcement at launch

`fastExtensionSwitcher.enforceAtStartup` is enabled by default.
When it is active, the remembered state is re-applied on every launch, which means an extension disabled by hand from the Extensions view is disabled again at the next start.

Set it to `false` to keep the manual changes: the extension then only reports the drift and never writes on its own.

## Logs

`Fast Extension Switcher: Show logs` opens the `Fast Extension Switcher` output channel. The verbosity is driven by the `fastExtensionSwitcher.logLevel` setting.
