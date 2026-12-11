# AGENTS.md

## Project

Fast Extension Switcher is a VS Code extension that disables and reactivates heavy AI extensions (GitHub Copilot, Google Antigravity, Kilo Code, Mistral Vibe).
The state is written into the VS Code profile storage, remembered across restarts, and reconciled at launch so VS Code starts with only the extensions the user actually needs.

## Quick reference

- **Compile:** `npm run compile`
- **Test:** `npm test` (vitest)
- **Validate (compile + test + type-check):** `npm run validate`
- **Package:** `npm run package` (VSIX in `dist/`)
- **Dev loop:** `npm run watch` + F5 in VS Code
- **Local install helper:** `node _helpers/scripts/build-and-install.js`

## Project memory and workflow (mandatory)

- **Read `BRAIN.md` and `ACTION_PLAN.md` before starting any task.** `BRAIN.md` holds long-term project memory and the architecture decisions; `ACTION_PLAN.md` tracks short-term actions and blockers.
- **Update `BRAIN.md` and `ACTION_PLAN.md` before every commit.** The git `pre-commit` hook blocks commits that touch neither file.
- **Never commit automatically.** Never run `git commit` unless the user explicitly requests it in the current prompt. Completing a task, passing tests, updating documentation or bumping versions does NOT authorize creating a git commit.

## Style rules (apply to every task)

- **Chat interactions:** French (thinking, questions, answers).
- **Code, comments, docs:** English only. Exception: documents stored under `_Private/` (and local agent rules under `.github/` or `.kilocode/`) may be written in French.
- **Line length limit (180 chars):** 180 characters maximum (`max_line_length = 180`, `printWidth: 180`) for all source code, scripts and configuration files. Never artificially wrap code at 80, 100 or 120 characters.
- **Markdown prose:** no line break inside a sentence (`MD013: false`, `proseWrap: preserve`).
- **Uniform line endings (Linux / Windows / Git):** UTF-8 without BOM everywhere; `LF` (`\n`) mandatory on all code, config, shell scripts and Markdown (`* text=auto eol=lf`); `CRLF` (`\r\n`) strictly reserved for native Windows scripts (`*.bat`, `*.cmd`, `*.ps1`, `*.reg`). Keep `git config --local core.autocrlf false` and never create EOL-only commits.
- **No em-dash (U+2014) or en-dash (U+2013).** Strictly forbidden in all prose, comments, headings, lists and code. Use ASCII `-` (`U+002D`) or `->`.
- **French diacritics are NOT to be stripped.** `é`, `è`, `ê`, `ë`, `à`, `â`, `ç`, `ô`, `ù`, `û`, `ï`, `î`, `œ`, `æ` (and uppercase `É`, `È`, `À`, `Ç`...) must be preserved as-is in any French text.
- **Automatic Markdown formatting and 0 `markdownlint` warning:** after creating or editing any `.md` file, run:

  ```bash
  npx --yes prettier --prose-wrap preserve --end-of-line lf --write "<file.md>"
  npx --yes markdownlint-cli2 --fix "<file.md>"
  ```

  and ensure `npx --yes markdownlint-cli2` reports `0 error(s)`.

- **TypeScript:** strict, CommonJS modules (the extension host loads `out/extension.js`), async/await, `const` over `let`, `interface` for object shapes.

## Detailed instructions

| Topic                                           | File                                                                               |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| Style rules expanded, anti-patterns             | [docs/agent-instructions/style.md](docs/agent-instructions/style.md)               |
| File structure, design decisions                | [docs/agent-instructions/architecture.md](docs/agent-instructions/architecture.md) |
| VS Code storage layout and enablement mechanics | [docs/agent-instructions/storage.md](docs/agent-instructions/storage.md)           |
| Testing conventions                             | [docs/agent-instructions/testing.md](docs/agent-instructions/testing.md)           |
| Common tasks (add a target, build, package)     | [docs/agent-instructions/tasks.md](docs/agent-instructions/tasks.md)               |

## User-facing documentation

The end-user documentation lives under `docs/` (architecture, usage, development, troubleshooting).
It has a different audience and update cadence than the agent instructions above.
