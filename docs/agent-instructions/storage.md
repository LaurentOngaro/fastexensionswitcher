# Storage

> Part of the [agent instructions](../../AGENTS.md).

## Where VS Code stores the enablement state

VS Code keeps the list of the globally disabled extensions under the `extensionsIdentifiers/disabled` key of the PROFILE storage scope.
The value is a JSON array of `{ id, uuid }` entries:

```json
[{ "id": "GitHub.copilot-chat" }, { "id": "kilocode.kilo-code", "uuid": "849d53b8-0eb4-4e6b-b73f-870eefcbbf1b" }]
```

The identifier comparison performed by VS Code (`areSameExtensions`) compares the UUIDs when both sides have one, and the identifiers otherwise.
The comparison is case-insensitive on the identifier.

## Where the file lives

| Profile type | File                                                             |
| ------------ | ---------------------------------------------------------------- |
| Default      | `<userData>/User/globalStorage/state.vscdb`                      |
| Named        | `<userData>/User/profiles/<profileId>/globalStorage/state.vscdb` |
| Workspace    | `<userData>/User/workspaceStorage/<workspaceId>/state.vscdb`     |

The extension locates the profile file from `ExtensionContext.globalStorageUri`.
The extension global storage folder is always a direct child of the `globalStorage` folder that holds `state.vscdb`.
The workspace file holds the `extensionsIdentifiers/enabled` and `extensionsIdentifiers/disabled` keys of the WORKSPACE scope.
This extension never writes them: it only manages the profile scope.

## Schema

```sql
CREATE TABLE ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);
```

The write is a single upsert, identical to the one VS Code performs:

```sql
INSERT INTO ItemTable (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value
```

## Rules

1. **Never rewrite the whole payload blindly.** Read the current value, keep the entries that are not managed by the extension, then apply the managed ones.
2. **Never delete the key with an empty list.** VS Code removes the key when the list is empty; do the same, so the file stays identical to what VS Code would write.
3. **Preserve the UUIDs.** An entry that already has one keeps it, otherwise the extension would no longer match the installed copy.
4. **Use a busy timeout.** The file is opened by VS Code at the same time, so the write must wait instead of failing immediately.
5. **Compare the identifiers case-insensitively**, exactly like VS Code.
6. **Only the profile scope is written.** The workspace scope belongs to the `Disable (Workspace)` action of VS Code.

## Reading the runtime state

`vscode.extensions.getExtension(id)` returns the extension only when it is enabled in the current window.
A disabled extension is simply absent, so the runtime state is a boolean: loaded or not.

There is no public API to list the installed but disabled extensions, which is why the persisted state is read from the storage file.

## Caveats

- VS Code caches the storage scopes in the renderer: a write is not seen by the running instance. A restart is required for the change to be applied.
- Writing to the file while VS Code is running is not officially supported by the VS Code team (see [microsoft/vscode#151985](https://github.com/microsoft/vscode/issues/151985)). The write is a single row upsert performed through the same table VS Code uses, and the remembered state is re-applied at every launch, so a lost write is self-healing.
- The `node:sqlite` module must be available: Node.js 22.5 or later, which is the case for the VS Code versions this extension supports.
