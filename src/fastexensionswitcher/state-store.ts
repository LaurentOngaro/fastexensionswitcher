import type * as vscode from 'vscode';
import { REMEMBERED_STATE_KEY } from '../consts';
import type { RememberedState, TargetId } from '../types';
import { normalizeId } from './targets';

/**
 * Persists the state remembered by the extension.
 *
 * The payload is stored in the extension global state, which VS Code scopes to
 * the active profile: each VS Code profile therefore keeps its own set of
 * enabled extensions.
 *
 * The state holds the **explicit choices** of the user, not a global on/off
 * switch. A target the user never touched keeps the state VS Code gave it,
 * which matters because VS Code ships some extensions disabled by default
 * (`github.copilot-chat` for instance): managing them implicitly would enable
 * extensions the user never asked for.
 *
 * The `pending` list holds the targets whose change is not applied to the
 * running window yet. VS Code reads its enablement state when the application
 * starts, so a change only becomes effective after a restart. The list is what
 * makes the UI able to say "a restart is required" instead of silently
 * pretending the change is live.
 */
export class RememberedStateStore {
  constructor(private readonly memento: vscode.Memento) {}

  /** Reads the remembered state. An empty state means "nothing decided yet". */
  read(): RememberedState {
    const raw = this.memento.get<Record<string, unknown>>(REMEMBERED_STATE_KEY);
    if (!raw || typeof raw !== 'object') {
      return { choices: {}, pending: [], updatedAt: 0 };
    }

    const choices: Record<string, boolean> = {};
    const rawChoices = raw.choices;
    if (rawChoices && typeof rawChoices === 'object') {
      for (const [id, value] of Object.entries(rawChoices)) {
        if (typeof value === 'boolean') {
          choices[normalizeId(id)] = value;
        }
      }
    } else if (Array.isArray(raw.disabled)) {
      // Migration from the 0.1.0 format: a flat list of disabled identifiers.
      for (const id of raw.disabled) {
        if (typeof id === 'string' && id.trim().length > 0) {
          choices[normalizeId(id)] = false;
        }
      }
    }

    const pending = Array.isArray(raw.pending)
      ? raw.pending.filter((id): id is string => typeof id === 'string' && id.trim().length > 0).map(normalizeId)
      : [];

    return { choices, pending, updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0 };
  }

  /** Writes the remembered state and returns the value that was stored. */
  async write(choices: Record<string, boolean>, pending: readonly TargetId[] = []): Promise<RememberedState> {
    const state: RememberedState = {
      choices,
      pending: pending.map(normalizeId),
      updatedAt: Date.now(),
    };
    await this.memento.update(REMEMBERED_STATE_KEY, state);
    return state;
  }
}
