import * as fs from 'node:fs';
import * as path from 'node:path';
import { ITEM_TABLE, SQLITE_BUSY_TIMEOUT_MS } from '../consts';
import type { ExtensionIdentifier } from '../types';
import { parseDisabledList, serializeDisabledList } from './disabled-list';

/**
 * Thin wrapper around the SQLite file VS Code uses to persist its storage
 * scopes (`state.vscdb`).
 *
 * VS Code exposes no public API to enable or disable another extension. The
 * only durable place where that state lives is the `extensionsIdentifiers/disabled`
 * key of the PROFILE scope storage, which is exactly this file. The extension
 * therefore reads and writes it directly.
 *
 * The `node:sqlite` module is built into the Node.js runtime embedded in VS
 * Code (Node 22.5+), so no native dependency has to be shipped.
 */

/** Minimal shape of the `node:sqlite` API used by this module. */
interface SqliteStatement {
  get(...params: unknown[]): unknown;
  run(...params: unknown[]): unknown;
}

interface SqliteDatabase {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): void;
  close(): void;
}

interface SqliteModule {
  DatabaseSync: new (location: string, options?: { readOnly?: boolean }) => SqliteDatabase;
}

let sqliteModule: SqliteModule | null | undefined;

/**
 * Loads `node:sqlite` lazily.
 *
 * Returns `null` when the runtime does not expose the module, so the caller can
 * degrade gracefully instead of crashing the extension host.
 */
export function loadSqlite(): SqliteModule | null {
  if (sqliteModule !== undefined) {
    return sqliteModule;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    sqliteModule = require('node:sqlite') as SqliteModule;
  } catch {
    sqliteModule = null;
  }
  return sqliteModule;
}

/** `true` when the runtime exposes `node:sqlite`. */
export function isSqliteAvailable(): boolean {
  return loadSqlite() !== null;
}

/** Error raised when the storage file cannot be read or written. */
export class StorageAccessError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown
  ) {
    super(message);
    this.name = 'StorageAccessError';
  }
}

/**
 * Resolves the path of the `state.vscdb` file holding a given storage scope.
 *
 * - PROFILE scope: `<userData>/User/globalStorage/state.vscdb` for the default
 *   profile, `<userData>/User/profiles/<id>/globalStorage/state.vscdb` for a
 *   named profile. The extension global storage folder lives next to it.
 * - WORKSPACE scope: `<userData>/User/workspaceStorage/<id>/state.vscdb`.
 */
export function resolveStateDatabasePath(globalStorageUri: string | undefined, storageUri: string | undefined): string | undefined {
  if (globalStorageUri) {
    // `<...>/globalStorage/<extensionId>` -> `<...>/globalStorage/state.vscdb`
    const globalStorageDir = path.dirname(globalStorageUri);
    const candidate = path.join(globalStorageDir, 'state.vscdb');
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  if (storageUri) {
    const candidate = path.join(storageUri, 'state.vscdb');
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

/**
 * Reads and writes the VS Code storage scopes backed by a `state.vscdb` file.
 */
export class VscodeStorage {
  private constructor(
    private readonly dbPath: string,
    private readonly db: SqliteDatabase
  ) {}

  /**
   * Opens the database.
   *
   * @throws {StorageAccessError} when `node:sqlite` is unavailable or the file
   * cannot be opened.
   */
  static open(dbPath: string): VscodeStorage {
    const sqlite = loadSqlite();
    if (!sqlite) {
      throw new StorageAccessError('The node:sqlite module is not available in this runtime.');
    }
    if (!fs.existsSync(dbPath)) {
      throw new StorageAccessError(`The VS Code storage file was not found: ${dbPath}`);
    }
    try {
      const db = new sqlite.DatabaseSync(dbPath);
      db.exec(`PRAGMA busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS};`);
      return new VscodeStorage(dbPath, db);
    } catch (error) {
      throw new StorageAccessError(`Unable to open the VS Code storage file: ${dbPath}`, error);
    }
  }

  /** Absolute path of the opened file. */
  get path(): string {
    return this.dbPath;
  }

  /** Reads a raw storage value. */
  readRaw(key: string): string | undefined {
    try {
      const row = this.db.prepare(`SELECT value FROM ${ITEM_TABLE} WHERE key = ?`).get(key);
      if (row === undefined || row === null) {
        return undefined;
      }
      const value = (row as { value?: unknown }).value;
      if (value === undefined || value === null) {
        return undefined;
      }
      return typeof value === 'string' ? value : String(value);
    } catch (error) {
      throw new StorageAccessError(`Unable to read "${key}" from ${this.dbPath}`, error);
    }
  }

  /** Writes a raw storage value. */
  writeRaw(key: string, value: string): void {
    try {
      this.db
        .prepare(`INSERT INTO ${ITEM_TABLE} (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`)
        .run(key, value);
    } catch (error) {
      throw new StorageAccessError(`Unable to write "${key}" into ${this.dbPath}`, error);
    }
  }

  /** Removes a raw storage value. */
  removeRaw(key: string): void {
    try {
      this.db.prepare(`DELETE FROM ${ITEM_TABLE} WHERE key = ?`).run(key);
    } catch (error) {
      throw new StorageAccessError(`Unable to delete "${key}" from ${this.dbPath}`, error);
    }
  }

  /** Reads the list of globally disabled extensions. */
  readDisabledExtensions(): ExtensionIdentifier[] {
    return parseDisabledList(this.readRaw('extensionsIdentifiers/disabled'));
  }

  /** Writes the list of globally disabled extensions. */
  writeDisabledExtensions(list: readonly ExtensionIdentifier[]): void {
    const key = 'extensionsIdentifiers/disabled';
    if (list.length === 0) {
      this.removeRaw(key);
      return;
    }
    this.writeRaw(key, serializeDisabledList(list));
  }

  /** Closes the database handle. */
  close(): void {
    try {
      this.db.close();
    } catch {
      /* the handle is already gone */
    }
  }
}
