import type * as vscode from 'vscode';
import { REMEMBERED_STATE_KEY } from '../consts';
import type { RememberedState, TargetId } from '../types';

/**
 * Persists the state remembered by the extension.
 *
 * The payload is stored in the extension global state, which VS Code scopes to
 * the active profile: each VS Code profile therefore keeps its own set of
 * enabled extensions.
 */
export class RememberedStateStore {
  constructor(private readonly memento: vscode.Memento) {}

  /** Reads the remembered state. An empty state means "everything enabled". */
  read(): RememberedState {
    const raw = this.memento.get<RememberedState>(REMEMBERED_STATE_KEY);
    if (!raw || !Array.isArray(raw.disabled)) {
      return { disabled: [], updatedAt: 0 };
    }
    const disabled = raw.disabled.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
    return { disabled, updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0 };
  }

  /** Writes the remembered state and returns the value that was stored. */
  async write(disabled: readonly TargetId[]): Promise<RememberedState> {
    const state: RememberedState = {
      disabled: [...disabled],
      updatedAt: Date.now(),
    };
    await this.memento.update(REMEMBERED_STATE_KEY, state);
    return state;
  }
}
