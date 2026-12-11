import type { Preset, Target, TargetFamily, TargetId } from '../types';

/**
 * Built-in targets.
 *
 * The list is intentionally explicit: these extensions are the heavy ones the
 * user wants to keep out of the VS Code startup path. Extra identifiers can be
 * added through the `fastExtensionSwitcher.targets` setting.
 */
export const BUILTIN_TARGETS: readonly Target[] = [
  {
    id: 'GitHub.copilot',
    label: 'GitHub Copilot',
    family: 'copilot',
    description: 'Inline completions and chat agent (core extension)',
  },
  {
    id: 'GitHub.copilot-chat',
    label: 'GitHub Copilot Chat',
    family: 'copilot',
    description: 'Chat panel, agent mode and model picker',
  },
  {
    id: 'GitHub.copilot-language-server',
    label: 'GitHub Copilot Language Server',
    family: 'copilot',
    description: 'Local language server used by Copilot (Windows only)',
  },
  {
    id: 'google.google-antigravity',
    label: 'Google Antigravity',
    family: 'antigravity',
    description: 'Antigravity agent and its language server',
  },
  {
    id: 'kilocode.kilo-code',
    label: 'Kilo Code',
    family: 'kilo',
    description: 'Kilo Code agent, autocomplete and MCP client',
  },
  {
    id: 'mistralai.mistral-vibe-code',
    label: 'Mistral Vibe',
    family: 'vibe',
    description: 'Mistral Vibe coding agent',
  },
];

/**
 * Normalizes an extension identifier for comparison.
 *
 * VS Code compares identifiers case-insensitively, so the extension must do
 * the same to avoid storing the same extension twice.
 */
export function normalizeId(id: string): string {
  return id.trim().toLowerCase();
}

/** `true` when both identifiers point to the same extension. */
export function isSameId(left: string, right: string): boolean {
  return normalizeId(left) === normalizeId(right);
}

/**
 * Builds the effective target list.
 *
 * The built-in targets come first, then the user-defined ones. An identifier
 * already covered by a built-in target is ignored, which lets the user list
 * `github.copilot-chat` without creating a duplicate entry.
 */
export function buildTargets(extraIds: readonly string[] = []): Target[] {
  const targets: Target[] = [...BUILTIN_TARGETS];
  const known = new Set(targets.map((target) => normalizeId(target.id)));

  for (const raw of extraIds) {
    const id = raw.trim();
    if (id.length === 0) continue;
    const key = normalizeId(id);
    if (known.has(key)) continue;
    known.add(key);
    targets.push({
      id,
      label: id,
      family: 'custom',
      description: 'User-defined target',
    });
  }

  return targets;
}

/** Returns the target matching the identifier, or `undefined`. */
export function findTarget(targets: readonly Target[], id: TargetId): Target | undefined {
  return targets.find((target) => isSameId(target.id, id));
}

/** Presets exposed by the `Apply a preset` command. */
export const PRESETS: readonly Preset[] = [
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Every managed extension is disabled: the lightest possible startup',
    enabledFamilies: [],
  },
  {
    id: 'copilot',
    label: 'Copilot only',
    description: 'Only GitHub Copilot is enabled',
    enabledFamilies: ['copilot'],
  },
  {
    id: 'antigravity',
    label: 'Antigravity only',
    description: 'Only Google Antigravity is enabled',
    enabledFamilies: ['antigravity'],
  },
  {
    id: 'kilo',
    label: 'Kilo Code only',
    description: 'Only Kilo Code is enabled',
    enabledFamilies: ['kilo'],
  },
  {
    id: 'vibe',
    label: 'Mistral Vibe only',
    description: 'Only Mistral Vibe is enabled',
    enabledFamilies: ['vibe'],
  },
  {
    id: 'all',
    label: 'Everything',
    description: 'Every managed extension is enabled',
    enabledFamilies: ['copilot', 'antigravity', 'kilo', 'vibe', 'custom'],
  },
];

/** Returns the preset matching the identifier, or `undefined`. */
export function findPreset(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

/**
 * Computes the list of identifiers that must be disabled for a preset.
 *
 * Every target whose family is not enabled by the preset ends up in the
 * disabled list. Custom targets are only kept by the `all` preset, because no
 * other preset can guess whether the user wants them.
 */
export function computeDisabledForPreset(targets: readonly Target[], preset: Preset): TargetId[] {
  const enabled = new Set<TargetFamily>(preset.enabledFamilies);
  return targets.filter((target) => !enabled.has(target.family)).map((target) => target.id);
}
