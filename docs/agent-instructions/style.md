# Style rules

> Part of the [agent instructions](../../AGENTS.md).

## Line length

- Maximum **180 characters** for every source file, script and configuration file.
- Never wrap code at 80, 100 or 120 characters: a long line is better than an artificial break.
- In Markdown, a sentence lives on a single physical line. When a paragraph must be split, split it at a sentence boundary (`[.!?]` followed by a space) below 180 characters.

## Line endings

- UTF-8 without BOM, everywhere.
- `LF` (`\n`) for every code file, configuration file, shell script and Markdown file.
- `CRLF` (`\r\n`) strictly reserved for the native Windows scripts (`*.bat`, `*.cmd`, `*.ps1`, `*.reg`).
- `git config --local core.autocrlf false` must stay `false`.
- Never create a commit that only changes the line endings.

## Typography

- The em-dash (`U+2014`) and the en-dash (`U+2013`) are strictly forbidden. Use the ASCII hyphen (`U+002D`) or `->`.
- No smart quotes and no ellipsis character: use the ASCII `'`, `"` and `...`.
- The French diacritics are never stripped: `é`, `è`, `ê`, `ë`, `à`, `â`, `ç`, `ô`, `ù`, `û`, `ï`, `î`, `œ`, `æ` and their uppercase forms stay as they are in every French text.

## Languages

- Code, comments and documentation: English.
- Chat interactions: French.
- Local agent rules under `.github/` and `.kilocode/` may be written in French.

## Markdown

- GFM tables are aligned and surrounded by a blank line.
- After every creation or edit of a `.md` file:

  ```bash
  npx --yes prettier --prose-wrap preserve --end-of-line lf --write "<file.md>"
  npx --yes markdownlint-cli2 --fix "<file.md>"
  ```

- The result must report `Summary: 0 error(s)`.

## TypeScript

- `strict` mode, CommonJS modules, because the extension host loads `out/extension.js`.
- `const` over `let`, `interface` for object shapes, `async`/`await` over promise chains.
- No default export in the domain layer: named exports only, so the barrel file stays predictable.
- The `node:sqlite` module is loaded with `require` inside a `try`/`catch`, never with a top-level `import`, so a runtime without the module still loads the extension.

## Anti-patterns

| Pattern                                           | Why it is rejected                                           |
| ------------------------------------------------- | ------------------------------------------------------------ |
| A comment restating the code                      | The code already says it                                     |
| A hardcoded absolute path                         | The extension must work on every machine and every profile   |
| A direct write to the storage without a backup    | The payload is rewritten in place, exactly like VS Code does |
| A new dependency for something `node:sqlite` does | The runtime already provides it                              |
| A function longer than 80 lines                   | Split it; the domain layer must stay readable                |
