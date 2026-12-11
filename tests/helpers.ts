import { DatabaseSync } from 'node:sqlite';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type * as vscode from 'vscode';
import { Uri } from './mocks/vscode';

/** Creates an empty VS Code storage file in the given folder. */
export function createStateDatabase(folder: string): string {
  fs.mkdirSync(folder, { recursive: true });
  const dbPath = path.join(folder, 'state.vscdb');
  const db = new DatabaseSync(dbPath);
  db.exec('CREATE TABLE IF NOT EXISTS ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);');
  db.close();
  return dbPath;
}

/** Reads a raw value from a VS Code storage file. */
export function readRawValue(dbPath: string, key: string): string | undefined {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const row = db.prepare('SELECT value FROM ItemTable WHERE key = ?').get(key) as { value?: string } | undefined;
    return row?.value;
  } finally {
    db.close();
  }
}

/** Writes a raw value into a VS Code storage file. */
export function writeRawValue(dbPath: string, key: string, value: string): void {
  const db = new DatabaseSync(dbPath);
  try {
    db.prepare('INSERT INTO ItemTable (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, value);
  } finally {
    db.close();
  }
}

/** In-memory implementation of the extension global state. */
export class FakeMemento implements vscode.Memento {
  private readonly store = new Map<string, unknown>();

  keys(): readonly string[] {
    return [...this.store.keys()];
  }

  get<T>(key: string): T | undefined {
    return this.store.get(key) as T | undefined;
  }

  async update(key: string, value: unknown): Promise<void> {
    this.store.set(key, value);
  }

  set(key: string, value: unknown): void {
    this.store.set(key, value);
  }
}

/** Builds a fake extension context rooted in the given folder. */
export function createFakeContext(globalStorageFolder: string): vscode.ExtensionContext {
  const extensionFolder = path.join(globalStorageFolder, 'LaurentOngaro.fastexpressionswitcher');
  fs.mkdirSync(extensionFolder, { recursive: true });
  return {
    globalState: new FakeMemento(),
    workspaceState: new FakeMemento(),
    subscriptions: [],
    globalStorageUri: Uri.file(extensionFolder) as unknown as vscode.Uri,
    storageUri: undefined,
  } as unknown as vscode.ExtensionContext;
}
