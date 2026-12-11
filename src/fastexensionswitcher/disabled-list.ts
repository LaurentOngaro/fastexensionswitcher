import type { ExtensionIdentifier, TargetId } from '../types';
import { isSameId } from './targets';

/**
 * Pure helpers around the `extensionsIdentifiers/disabled` payload.
 *
 * The payload is a JSON array of `{ id, uuid }` entries. These helpers are
 * intentionally free of any VS Code or file system dependency so they can be
 * unit-tested without a running extension host.
 */

/** Parses the raw storage value into a list of identifiers. */
export function parseDisabledList(raw: string | null | undefined): ExtensionIdentifier[] {
  if (!raw) {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  const result: ExtensionIdentifier[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const candidate = entry as Record<string, unknown>;
    const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
    if (id.length === 0) continue;
    const uuid = typeof candidate.uuid === 'string' && candidate.uuid.trim().length > 0 ? candidate.uuid.trim() : undefined;
    result.push(uuid ? { id, uuid } : { id });
  }
  return result;
}

/**
 * Serializes the list back to the storage payload.
 *
 * The shape matches exactly what VS Code writes, so the file stays readable by
 * VS Code and by the other tools that inspect it.
 */
export function serializeDisabledList(list: readonly ExtensionIdentifier[]): string {
  const payload = list.map(({ id, uuid }) => (uuid ? { id, uuid } : { id }));
  return JSON.stringify(payload);
}

/** `true` when the identifier is present in the list. */
export function isDisabled(list: readonly ExtensionIdentifier[], id: TargetId): boolean {
  return list.some((entry) => isSameId(entry.id, id));
}

/**
 * Adds an identifier to the list.
 *
 * The UUID is preserved when the extension is already listed, so a disabled
 * extension keeps pointing at the same install. The list is returned unchanged
 * when the identifier is already present.
 */
export function addDisabled(list: readonly ExtensionIdentifier[], id: TargetId, uuid?: string): ExtensionIdentifier[] {
  const existing = list.find((entry) => isSameId(entry.id, id));
  if (existing) {
    if (!uuid || existing.uuid === uuid) {
      return [...list];
    }
    return list.map((entry) => (isSameId(entry.id, id) ? { id: entry.id, uuid } : entry));
  }
  return [...list, uuid ? { id, uuid } : { id }];
}

/** Removes an identifier from the list. */
export function removeDisabled(list: readonly ExtensionIdentifier[], id: TargetId): ExtensionIdentifier[] {
  return list.filter((entry) => !isSameId(entry.id, id));
}

/**
 * Compares two lists of identifiers, whatever their order.
 *
 * The order of the payload is irrelevant to VS Code, so a reordering must not
 * be reported as a change.
 */
export function sameDisabledList(left: readonly ExtensionIdentifier[], right: readonly ExtensionIdentifier[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const key = (entry: ExtensionIdentifier): string => `${entry.id.toLowerCase()}|${entry.uuid ?? ''}`;
  const leftKeys = left.map(key).sort();
  const rightKeys = right.map(key).sort();
  return leftKeys.every((value, index) => value === rightKeys[index]);
}

/**
 * Rewrites the list so that the managed identifiers match the desired state.
 *
 * Every managed identifier is removed first, then the ones that must stay
 * disabled are added back. Identifiers that are not managed by this extension
 * are left untouched, so a manual change made from the Extensions view on
 * another extension survives.
 */
export function applyDisabledSet(
  list: readonly ExtensionIdentifier[],
  managedIds: readonly TargetId[],
  disabled: readonly TargetId[]
): ExtensionIdentifier[] {
  let result: ExtensionIdentifier[] = [];
  for (const entry of list) {
    if (!managedIds.some((id) => isSameId(id, entry.id))) {
      result.push(entry);
    }
  }
  for (const id of disabled) {
    const previous = list.find((entry) => isSameId(entry.id, id));
    result = addDisabled(result, id, previous?.uuid);
  }
  return result;
}
