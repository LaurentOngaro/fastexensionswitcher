import { describe, expect, it } from 'vitest';
import { buildItems, describeStatus } from '../src/fastexensionswitcher/ui/quickpick';
import { buildTargets } from '../src/fastexensionswitcher/targets';
import type { StateSnapshot, TargetStatus } from '../src/types';

/** Builds a snapshot with a single target in the given state. */
function buildSnapshot(overrides: Partial<TargetStatus> = {}): StateSnapshot {
  const targets = buildTargets();
  const status: TargetStatus = {
    target: targets[0],
    desiredEnabled: true,
    persistedDisabled: false,
    runtimeActive: true,
    pendingReload: false,
    ...overrides,
  };
  return {
    targets: [status],
    hasPendingChanges: status.pendingReload,
    activeTargetIds: status.runtimeActive ? [status.target.id] : [],
    storageAvailable: true,
  };
}

describe('describeStatus', () => {
  it('mentions the runtime state and the persisted state', () => {
    const text = describeStatus(buildSnapshot().targets[0]);
    expect(text).toContain('loaded in this window');
    expect(text).toContain('enabled in the profile');
  });

  it('mentions the pending restart', () => {
    const text = describeStatus(buildSnapshot({ pendingReload: true }).targets[0]);
    expect(text).toContain('restart required');
  });

  it('reports a disabled extension in the profile', () => {
    const text = describeStatus(buildSnapshot({ desiredEnabled: false, persistedDisabled: true }).targets[0]);
    expect(text).toContain('disabled in the profile');
  });

  it('reports an extension that is not loaded', () => {
    const text = describeStatus(buildSnapshot({ runtimeActive: false }).targets[0]);
    expect(text).toContain('not loaded in this window');
  });
});

describe('buildItems', () => {
  it('creates one item per target plus the action items', () => {
    const items = buildItems(buildSnapshot());
    const targetItems = items.filter((item) => item.targetId !== undefined);
    expect(targetItems).toHaveLength(1);
    expect(items.length).toBeGreaterThan(targetItems.length);
  });

  it('checks the items that must stay enabled', () => {
    const items = buildItems(buildSnapshot({ desiredEnabled: true }));
    expect(items[0].picked).toBe(true);
  });

  it('unchecks the items that must be disabled', () => {
    const items = buildItems(buildSnapshot({ desiredEnabled: false, persistedDisabled: true }));
    expect(items[0].picked).toBe(false);
  });

  it('exposes the identifier in the description', () => {
    const items = buildItems(buildSnapshot());
    expect(items[0].description).toBe('GitHub.copilot');
  });

  it('ends with the restart action', () => {
    const items = buildItems(buildSnapshot());
    expect(items[items.length - 1].label).toContain('Restart VS Code');
  });
});
