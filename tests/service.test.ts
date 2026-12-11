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
    expect(result.requiresRestart).toBe(true);
    expect(readRawValue(dbPath, DISABLED_KEY)).toBe('[{"id":"GitHub.copilot"}]');
  });

  it('does not report a change when the state is already applied', async () => {
    const first = await service.setTargetEnabled('GitHub.copilot', false);
    expect(first.changed).toBe(true);
    const second = await service.setTargetEnabled('GitHub.copilot', false);
    expect(second.changed).toBe(false);
    expect(second.requiresRestart).toBe(false);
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

  it('reports a pending change when the storage does not match the remembered state', async () => {
    await service.setTargetEnabled('GitHub.copilot', false);
    writeRawValue(dbPath, DISABLED_KEY, '[]');
    const snapshot = service.getSnapshot();
    const status = snapshot.targets.find((entry) => entry.target.id === 'GitHub.copilot');
    expect(status?.desiredEnabled).toBe(false);
    expect(status?.persistedDisabled).toBe(false);
    expect(status?.pendingReload).toBe(true);
    expect(snapshot.hasPendingChanges).toBe(true);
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
});
