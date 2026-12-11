import { DatabaseSync } from 'node:sqlite';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StorageAccessError, VscodeStorage, isSqliteAvailable, resolveStateDatabasePath } from '../src/fastexensionswitcher/vscode-storage';

const sqliteAvailable = isSqliteAvailable();

/** Creates an empty VS Code storage file in the given folder. */
function createStateDatabase(folder: string): string {
  fs.mkdirSync(folder, { recursive: true });
  const dbPath = path.join(folder, 'state.vscdb');
  const db = new DatabaseSync(dbPath);
  db.exec('CREATE TABLE IF NOT EXISTS ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);');
  db.close();
  return dbPath;
}

describe('isSqliteAvailable', () => {
  it('reports the availability of node:sqlite', () => {
    expect(typeof sqliteAvailable).toBe('boolean');
  });
});

describe('resolveStateDatabasePath', () => {
  let root = '';

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'fes-paths-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('finds the file next to the extension global storage folder', () => {
    const globalStorage = path.join(root, 'globalStorage');
    createStateDatabase(globalStorage);
    const extensionFolder = path.join(globalStorage, 'LaurentOngaro.fastexensionswitcher');
    fs.mkdirSync(extensionFolder, { recursive: true });
    expect(resolveStateDatabasePath(extensionFolder, undefined)).toBe(path.join(globalStorage, 'state.vscdb'));
  });

  it('finds the file of a named profile', () => {
    const profileStorage = path.join(root, 'profiles', 'abc123', 'globalStorage');
    createStateDatabase(profileStorage);
    const extensionFolder = path.join(profileStorage, 'LaurentOngaro.fastexpressionswitcher');
    fs.mkdirSync(extensionFolder, { recursive: true });
    expect(resolveStateDatabasePath(extensionFolder, undefined)).toBe(path.join(profileStorage, 'state.vscdb'));
  });

  it('returns undefined when no file exists', () => {
    const missing = path.join(root, 'nope', 'globalStorage', 'ext');
    fs.mkdirSync(missing, { recursive: true });
    expect(resolveStateDatabasePath(missing, undefined)).toBeUndefined();
  });
});

describe.skipIf(!sqliteAvailable)('VscodeStorage', () => {
  let root = '';
  let dbPath = '';

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'fes-storage-'));
    dbPath = createStateDatabase(path.join(root, 'globalStorage'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('throws a typed error when the file does not exist', () => {
    expect(() => VscodeStorage.open(path.join(root, 'missing.vscdb'))).toThrow(StorageAccessError);
  });

  it('returns an empty list when nothing is persisted yet', () => {
    const storage = VscodeStorage.open(dbPath);
    expect(storage.readDisabledExtensions()).toEqual([]);
    storage.close();
  });

  it('writes and reads back the disabled extensions', () => {
    const storage = VscodeStorage.open(dbPath);
    storage.writeDisabledExtensions([{ id: 'GitHub.copilot' }, { id: 'kilocode.kilo-code', uuid: 'u' }]);
    expect(storage.readDisabledExtensions()).toEqual([
      { id: 'GitHub.copilot' },
      { id: 'kilocode.kilo-code', uuid: 'u' },
    ]);
    storage.close();
  });

  it('removes the key when the list becomes empty', () => {
    const storage = VscodeStorage.open(dbPath);
    storage.writeDisabledExtensions([{ id: 'a' }]);
    storage.writeDisabledExtensions([]);
    expect(storage.readDisabledExtensions()).toEqual([]);
    expect(storage.readRaw('extensionsIdentifiers/disabled')).toBeUndefined();
    storage.close();
  });

  it('persists the payload in the shape expected by VS Code', () => {
    const storage = VscodeStorage.open(dbPath);
    storage.writeDisabledExtensions([{ id: 'GitHub.copilot' }]);
    expect(storage.readRaw('extensionsIdentifiers/disabled')).toBe('[{"id":"GitHub.copilot"}]');
    storage.close();
  });

  it('keeps the other storage keys untouched', () => {
    const storage = VscodeStorage.open(dbPath);
    storage.writeRaw('some.other.key', 'kept');
    storage.writeDisabledExtensions([{ id: 'a' }]);
    expect(storage.readRaw('some.other.key')).toBe('kept');
    storage.close();
  });

  it('reopens the file and finds the value written before', () => {
    const first = VscodeStorage.open(dbPath);
    first.writeDisabledExtensions([{ id: 'a' }]);
    first.close();
    const second = VscodeStorage.open(dbPath);
    expect(second.readDisabledExtensions()).toEqual([{ id: 'a' }]);
    second.close();
  });
});
