# Common tasks

> Part of the [agent instructions](../../AGENTS.md).

## Add a target extension

1. Add the entry to `BUILTIN_TARGETS` in `src/fastexensionswitcher/targets.ts`, with the identifier, the label, the family and the description.
2. If the extension belongs to a new family, add the family to the `TargetFamily` union in `src/types.ts` and to the presets of `PRESETS`.
3. Add the identifier to the `extensionsIdentifiers/disabled` payload of a profile, restart VS Code, and check the status bar entry.
4. Update the tests of `tests/targets.test.ts` and the documentation.

## Change the presets

The presets live in `PRESETS` (`src/fastexensionswitcher/targets.ts`). A preset declares the families it enables; `computeDisabledForPreset` derives the disabled list from it.

## Add a command

1. Declare it in `contributes.commands` of `package.json`.
2. Register it in `src/runtime/commands.ts`.
3. Document it in `README.md` and in `docs/usage.md`.

## Add a setting

1. Declare it in `contributes.configuration` of `package.json`, with an explicit `scope`.
2. Read it in `src/config.ts`.
3. Document it in `README.md`.

## Change the storage behaviour

Read [`docs/agent-instructions/storage.md`](storage.md) first.
The rules there (never rewriting the whole payload, preserving the UUIDs, never touching the workspace scope) are not negotiable.

## Build and install locally

```bash
npm run validate
node _helpers/scripts/build-and-install.js
```

## Release checklist

1. Bump the version in `package.json`.
2. Update `CHANGELOG.md`.
3. Update `BRAIN.md` and `ACTION_PLAN.md`.
4. Run `npm run validate`.
5. Run `npx --yes markdownlint-cli2` and check for `0 error(s)`.
6. Package with `npm run package` and install the VSIX locally to smoke-test it.
7. Commit and tag only when the user explicitly asks for it.
