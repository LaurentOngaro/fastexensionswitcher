import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ExtensionSwitcherService } from '../src/fastexensionswitcher/service';
import { buildTargets, findPreset } from '../src/fastexensionswitcher/targets';
import { createFakeContext, createStateDatabase, readRawValue, writeRawValue } from './helpers';
import { mockState, resetMockState } from './mocks/vscode';

const DISABLED_KEY = 'extensionsIdentifiers/disabled';

describe('ExtensionSwitcherService', () => {
  let root = '';
  let dbPath = '';
  let service: ExtensionSwitcherService;

  beforeEach(() => {
    resetMockState();
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'fes-service-'));
    dbPath = createStateDatabase(path.join(root, 'globalStorage'));
    service = new ExtensionSwitcherService(createFakeContext(path.join(root, 'globalStorage')), buildTargets());
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('locates the profile storage file', () => {
    expect(service.getProfileDatabasePath()).toBe(dbPath);
  });

  it('starts with every target enabled', () => {
    const snapshot = service.getSnapshot();
    expect(snapshot.targets.every((status) => status.desiredEnabled)).toBe(true);
    expect(snapshot.hasPendingChanges).toBe(false);
    expect(snapshot.storageAvailable).toBe(true);
  });

  it('disables a target and persists it in the VS Code storage', async () => {
    const result = await service.setTargetEnabled('GitHub.copilot', false);
    expect(result.changed).toBe(true);
    expect(readRawValue(dbPath, DISABLED_KEY)).toBe('[{"id":"GitHub.copilot"}]');
  });

  it('removes the identifier from the VS Code storage when it is re-enabled', async () => {
    await service.setTargetEnabled('GitHub.copilot', false);
    await service.setTargetEnabled('GitHub.copilot', true);
    expect(readRawValue(dbPath, DISABLED_KEY)).toBeUndefined();
  });

  it('keeps the extensions it does not manage', async () => {
    writeRawValue(dbPath, DISABLED_KEY, '[{"id":"someone.else"}]');
    await service.setTargetEnabled('kilocode.kilo-code', false);
    const raw = JSON.parse(readRawValue(dbPath, DISABLED_KEY) ?? '[]') as Array<{ id: string }>;
    expect(raw.map((entry) => entry.id).sort()).toEqual(['kilocode.kilo-code', 'someone.else']);
  });

  it('asks for a restart when a loaded extension must be disabled', async () => {
    mockState.loadedExtensions.add('GitHub.copilot');
    const result = await service.setTargetEnabled('GitHub.copilot', false);
    expect(result.requiresRestart).toBe(true);

    const snapshot = service.getSnapshot();
    const status = snapshot.targets.find((entry) => entry.target.id === 'GitHub.copilot');
    expect(status?.runtimeActive).toBe(true);
    expect(status?.desiredEnabled).toBe(false);
    expect(status?.pendingReload).toBe(true);
    expect(snapshot.hasPendingChanges).toBe(true);
  });

  it('asks for a restart when a disabled extension must be enabled', async () => {
    writeRawValue(dbPath, DISABLED_KEY, '[{"id":"GitHub.copilot"}]');
    const result = await service.setTargetEnabled('GitHub.copilot', true);
    expect(result.requiresRestart).toBe(true);
    expect(service.getSnapshot().hasPendingChanges).toBe(true);
  });

  it('does not ask for a restart for an extension that is not installed', async () => {
    const result = await service.setTargetEnabled('GitHub.copilot', false);
    expect(result.requiresRestart).toBe(false);
    const snapshot = service.getSnapshot();
    const status = snapshot.targets.find((entry) => entry.target.id === 'GitHub.copilot');
    expect(status?.pendingReload).toBe(false);
    expect(snapshot.hasPendingChanges).toBe(false);
  });

  it('does not ask for a restart when the runtime already matches the intent', async () => {
    mockState.loadedExtensions.add('GitHub.copilot');
    await service.setTargetEnabled('GitHub.copilot', false);
    mockState.loadedExtensions.clear();
    const result = await service.reconcile({ enforce: true });
    expect(result).toBeUndefined();
    expect(service.getSnapshot().hasPendingChanges).toBe(false);
  });

  it('keeps the pending list when the runtime still contradicts the intent', async () => {
    mockState.loadedExtensions.add('GitHub.copilot');
    await service.setTargetEnabled('GitHub.copilot', false);
    const result = await service.reconcile({ enforce: true });
    // The persisted state already matches the intent, so nothing is rewritten.
    expect(result).toBeUndefined();
    // The running window still loads the extension, so a restart is required.
    expect(service.getSnapshot().hasPendingChanges).toBe(true);
  });

  it('re-applies the remembered state during the reconciliation', async () => {
    await service.setTargetEnabled('GitHub.copilot', false);
    writeRawValue(dbPath, DISABLED_KEY, '[]');

    const result = await service.reconcile({ enforce: true });
    expect(result?.changed).toBe(true);
    expect(readRawValue(dbPath, DISABLED_KEY)).toBe('[{"id":"GitHub.copilot"}]');
  });

  it('does not touch the storage during the reconciliation when the state matches', async () => {
    await service.setTargetEnabled('GitHub.copilot', false);
    const result = await service.reconcile({ enforce: true });
    expect(result).toBeUndefined();
  });

  it('reports the drift without writing when the enforcement is disabled', async () => {
    await service.setTargetEnabled('GitHub.copilot', false);
    writeRawValue(dbPath, DISABLED_KEY, '[]');

    const result = await service.reconcile({ enforce: false });
    expect(result?.changed).toBe(false);
    expect(result?.summary).toContain('differ');
    expect(readRawValue(dbPath, DISABLED_KEY)).toBe('[]');
  });

  it('applies a preset and disables every extension outside the preset', async () => {
    const preset = findPreset('kilo');
    const result = await service.applyPreset(preset!);
    expect(result.changed).toBe(true);
    const raw = JSON.parse(readRawValue(dbPath, DISABLED_KEY) ?? '[]') as Array<{ id: string }>;
    const ids = raw.map((entry) => entry.id);
    expect(ids).not.toContain('kilocode.kilo-code');
    expect(ids).toContain('GitHub.copilot');
    expect(ids).toContain('mistralai.mistral-vibe-code');
  });

  it('reports the extensions loaded in the current window', () => {
    mockState.loadedExtensions.add('GitHub.copilot');
    const snapshot = service.getSnapshot();
    expect(snapshot.activeTargetIds).toEqual(['GitHub.copilot']);
    const status = snapshot.targets.find((entry) => entry.target.id === 'GitHub.copilot');
    expect(status?.runtimeActive).toBe(true);
  });

  it('degrades gracefully when the storage file cannot be opened', () => {
    fs.rmSync(dbPath);
    const snapshot = service.getSnapshot();
    expect(snapshot.storageAvailable).toBe(false);
    expect(snapshot.hasPendingChanges).toBe(false);
  });

  it('leaves the VS Code defaults untouched when the user made no choice', async () => {
    writeRawValue(dbPath, DISABLED_KEY, '[{"id":"github.copilot-chat"}]');
    const result = await service.reconcile({ enforce: true });
    expect(result).toBeUndefined();
    // The default disablement of Copilot Chat is preserved.
    expect(readRawValue(dbPath, DISABLED_KEY)).toBe('[{"id":"github.copilot-chat"}]');
  });

  it('reports the effective state of a target the user never touched', () => {
    writeRawValue(dbPath, DISABLED_KEY, '[{"id":"GitHub.copilot-chat"}]');
    const snapshot = service.getSnapshot();
    const status = snapshot.targets.find((entry) => entry.target.id === 'GitHub.copilot-chat');
    expect(status?.desiredEnabled).toBe(false);
    expect(status?.persistedDisabled).toBe(true);
    expect(status?.pendingReload).toBe(false);
  });

  it('registers an explicit choice when a default-disabled target is enabled', async () => {
    writeRawValue(dbPath, DISABLED_KEY, '[{"id":"GitHub.copilot-chat"}]');
    await service.setTargetEnabled('GitHub.copilot-chat', true);
    const snapshot = service.getSnapshot();
    const status = snapshot.targets.find((entry) => entry.target.id === 'GitHub.copilot-chat');
    expect(status?.desiredEnabled).toBe(true);
    expect(status?.pendingReload).toBe(true);
  });

  it('does not write anything when the user restores the effective state', async () => {
    writeRawValue(dbPath, DISABLED_KEY, '[{"id":"GitHub.copilot-chat"}]');
    await service.setTargetEnabled('GitHub.copilot-chat', true);
    await service.setTargetEnabled('GitHub.copilot-chat', false);
    const raw = JSON.parse(readRawValue(dbPath, DISABLED_KEY) ?? '[]') as Array<{ id: string }>;
    expect(raw.map((entry) => entry.id)).toContain('GitHub.copilot-chat');
  });
});
