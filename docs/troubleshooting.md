# Troubleshooting

> Part of the [Fast Extension Switcher documentation](../README.md).

## The change is not applied after a reload

VS Code caches its storage scopes, and the behaviour of a window reload depends on the version. The reliable option is the full restart:

1. run `Fast Extension Switcher: Restart VS Code to apply the pending changes`;
2. or close VS Code and open it again.

The status bar entry keeps an orange background as long as a change is pending.

## The status bar entry shows a warning

An orange background means the remembered state and the state persisted by VS Code disagree.
The extension re-applies the remembered state at the next launch, and the warning disappears once the restart happened.

If it persists after a restart, the `state.vscdb` file could not be written. Check the output channel.

## "The VS Code storage file was not found"

The extension could not locate the `state.vscdb` of the active profile. It happens when:

- the profile folder is not the standard one (a portable installation, a custom `--user-data-dir`);
- the extension runs in a remote or web environment where the profile storage is not reachable.

In that case the remembered state still works, but the change cannot be applied by VS Code. Use the Extensions view manually for that profile.

## "The node:sqlite module is not available in this runtime"

The extension requires Node.js 22.5 or later, which is the case for VS Code 1.116 and later on the desktop.
On an exotic runtime (web, or a very old Electron build), the extension falls back to a read-only mode: it displays the state and the drift, but cannot write.

## The extension does not list the extensions I expect

The managed list is built from the built-in targets plus the `fastExtensionSwitcher.targets` setting.
Check the spelling of the identifier: it is the one shown in the Extensions view, in the `publisher.name` form.

An identifier already covered by a built-in target is ignored, so listing `github.copilot-chat` does not create a second row.

## Copilot is still loaded although it is unchecked

Two cases:

- the window was not restarted after the change: the extension is still loaded in the running window;
- the reconciliation is disabled: set `fastExtensionSwitcher.enforceAtStartup` back to `true`.

## The disabled extension comes back after I enable it by hand

That is the expected behaviour of the enforcement: the remembered state wins at launch.
Set `fastExtensionSwitcher.enforceAtStartup` to `false` if you prefer to keep the manual changes.

## I changed a target from the Extensions view and my other profiles changed too

The profile scope is used, so a change applies to the active profile only.
The `extensionsIdentifiers/enabled` key of the workspace scope, used by the `Disable (Workspace)` action of VS Code, is never written by this extension.

## The output channel is empty

The verbosity defaults to `info`. Raise it with the `fastExtensionSwitcher.logLevel` setting set to `debug`, then run the command again.

## Reporting a bug

Open an issue on the repository with:

- the VS Code version (`Help > About`);
- the output channel content of `Fast Extension Switcher` set to `debug`;
- the output of `Fast Extension Switcher: Show the current status`.
