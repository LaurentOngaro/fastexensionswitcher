/**
 * Compile-time constants shared across the extension.
 *
 * These do NOT depend on the VS Code runtime (no workspace configuration,
 * no secrets API). For run-time settings reads see `config.ts`.
 */

/** VS Code configuration section prefix for all extension settings. */
export const CONFIG_SECTION = 'fastExtensionSwitcher';

/**
 * VS Code storage key holding the globally disabled extensions.
 *
 * The value is a JSON array of `{ id, uuid }` entries and lives in the
 * PROFILE scope storage, i.e. the `state.vscdb` file of the active VS Code
 * profile. See `docs/agent-instructions/storage.md`.
 */
export const DISABLED_EXTENSIONS_STORAGE_PATH = 'extensionsIdentifiers/disabled';

/**
 * VS Code storage key holding the extensions explicitly enabled for a workspace.
 *
 * It lives in the WORKSPACE scope storage, i.e. the `state.vscdb` file of the
 * current workspace folder.
 */
export const ENABLED_EXTENSIONS_STORAGE_PATH = 'extensionsIdentifiers/enabled';

/** Memento key holding the state remembered by this extension. */
export const REMEMBERED_STATE_KEY = 'fastExtensionSwitcher.rememberedState';

/** SQLite table used by VS Code to persist its storage scopes. */
export const ITEM_TABLE = 'ItemTable';

/** Default timeout (ms) applied to the SQLite busy handler before failing. */
export const SQLITE_BUSY_TIMEOUT_MS = 5000;

/** Identifier of the built-in output channel. */
export const OUTPUT_CHANNEL_NAME = 'Fast Extension Switcher';

/** Prefix used by every log line, so the channel is greppable. */
export const LOG_PREFIX = '[FastExtensionSwitcher]';
