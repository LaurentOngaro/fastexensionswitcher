import { describe, expect, it } from 'vitest';
import { BUILTIN_TARGETS, PRESETS, buildTargets, computeDisabledForPreset, findPreset, findTarget, isSameId, normalizeId } from '../src/fastexensionswitcher/targets';

describe('normalizeId', () => {
  it('trims and lowercases the identifier', () => {
    expect(normalizeId('  GitHub.Copilot  ')).toBe('github.copilot');
  });
});

describe('isSameId', () => {
  it('compares the identifiers case-insensitively', () => {
    expect(isSameId('GitHub.copilot', 'github.COPILOT')).toBe(true);
  });

  it('separates two different extensions', () => {
    expect(isSameId('GitHub.copilot', 'GitHub.copilot-chat')).toBe(false);
  });
});

describe('buildTargets', () => {
  it('returns the built-in targets when no extra is given', () => {
    expect(buildTargets()).toHaveLength(BUILTIN_TARGETS.length);
  });

  it('appends the user-defined targets', () => {
    const targets = buildTargets(['acme.my-extension']);
    expect(targets).toHaveLength(BUILTIN_TARGETS.length + 1);
    expect(targets[targets.length - 1].id).toBe('acme.my-extension');
    expect(targets[targets.length - 1].family).toBe('custom');
  });

  it('ignores a user-defined target already covered by a built-in one', () => {
    const targets = buildTargets(['github.copilot']);
    expect(targets).toHaveLength(BUILTIN_TARGETS.length);
  });

  it('ignores the blank identifiers', () => {
    const targets = buildTargets(['', '   ']);
    expect(targets).toHaveLength(BUILTIN_TARGETS.length);
  });

  it('covers the four families requested by the user', () => {
    const families = new Set(BUILTIN_TARGETS.map((target) => target.family));
    expect(families.has('copilot')).toBe(true);
    expect(families.has('antigravity')).toBe(true);
    expect(families.has('kilo')).toBe(true);
    expect(families.has('vibe')).toBe(true);
  });
});

describe('findTarget', () => {
  it('finds a target whatever the case', () => {
    const targets = buildTargets();
    expect(findTarget(targets, 'github.copilot-chat')?.label).toBe('GitHub Copilot Chat');
  });

  it('returns undefined for an unknown identifier', () => {
    expect(findTarget(buildTargets(), 'nope.nope')).toBeUndefined();
  });
});

describe('presets', () => {
  it('exposes the minimal preset with no enabled family', () => {
    const preset = findPreset('minimal');
    expect(preset).toBeDefined();
    expect(preset?.enabledFamilies).toEqual([]);
  });

  it('computes the disabled list of the minimal preset', () => {
    const targets = buildTargets();
    const preset = findPreset('minimal');
    expect(computeDisabledForPreset(targets, preset!)).toHaveLength(targets.length);
  });

  it('computes the disabled list of the copilot preset', () => {
    const targets = buildTargets();
    const preset = findPreset('copilot');
    const disabled = computeDisabledForPreset(targets, preset!);
    expect(disabled).not.toContain('GitHub.copilot');
    expect(disabled).not.toContain('GitHub.copilot-chat');
    expect(disabled).toContain('kilocode.kilo-code');
    expect(disabled).toContain('mistralai.mistral-vibe-code');
  });

  it('disables the custom targets in every preset but the full one', () => {
    const targets = buildTargets(['acme.my-extension']);
    expect(computeDisabledForPreset(targets, findPreset('copilot')!)).toContain('acme.my-extension');
    expect(computeDisabledForPreset(targets, findPreset('all')!)).not.toContain('acme.my-extension');
  });

  it('exposes a preset for every family', () => {
    const ids = PRESETS.map((preset) => preset.id);
    expect(ids).toContain('minimal');
    expect(ids).toContain('copilot');
    expect(ids).toContain('antigravity');
    expect(ids).toContain('kilo');
    expect(ids).toContain('vibe');
    expect(ids).toContain('all');
  });
});
