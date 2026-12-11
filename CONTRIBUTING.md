# Contributing

Thanks for your interest in Fast Extension Switcher.

## Before you start

- Open an issue describing the problem or the feature, so the approach can be discussed before the work starts.
- Read [`AGENTS.md`](AGENTS.md) and [`BRAIN.md`](BRAIN.md): they hold the style rules and the technical findings that must not be re-discovered.

## Development setup

```bash
npm install
npm run watch
```

Then press `F5` in VS Code to launch the Extension Development Host.

## Quality gate

```bash
npm run validate
```

It chains the compilation, the unit tests and the type-check of the test files. It is what the CI runs, so it must pass before a pull request is opened.

For the Markdown files:

```bash
npx --yes prettier --prose-wrap preserve --end-of-line lf --write "<file.md>"
npx --yes markdownlint-cli2 --fix "<file.md>"
npx --yes markdownlint-cli2
```

The last command must report `Summary: 0 error(s)`.

## Style rules

- 180 characters maximum per line, never wrapped artificially.
- `LF` line endings everywhere, `CRLF` only for the native Windows scripts.
- No em-dash and no en-dash.
- English for the code, the comments and the documentation.
- French diacritics are never stripped.

The full list lives in [`docs/agent-instructions/style.md`](docs/agent-instructions/style.md).

## Tests

- One `describe` per module, one `it` per behaviour.
- The test name states the expected behaviour.
- The pure functions are tested without any mock; the `vscode` module is mocked through the alias declared in `vitest.config.mts`.

## Commits

- Update `BRAIN.md` and `ACTION_PLAN.md` in the same commit: the pre-commit hook rejects a commit that touches neither file.
- Never commit on behalf of the maintainer without an explicit request.

## Reporting a bug

Open an issue with the VS Code version, the output of `Fast Extension Switcher: Show the current status`, and the content of the output channel set to `debug`.
