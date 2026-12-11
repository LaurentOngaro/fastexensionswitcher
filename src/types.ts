/**
 * Types shared between the VS Code runtime layer and the domain layer.
 */

/** A VS Code extension identifier, as persisted in the storage scopes. */
export interface ExtensionIdentifier {
  /** Extension identifier in the `publisher.name` form. */
  readonly id: string;
  /** Optional install UUID, only present for some extensions. */
  readonly uuid?: string;
}

/** The set of extensions managed by this extension. */
export type TargetId = string;

/** A target extension the user can toggle. */
export interface Target {
  /** Extension identifier in the `publisher.name` form. */
  readonly id: TargetId;
  /** Short label displayed in the UI. */
  readonly label: string;
  /** Family the extension belongs to, used by the presets. */
  readonly family: TargetFamily;
  /** Longer description displayed in the UI. */
  readonly description: string;
}

/** Families used to build the presets. */
export type TargetFamily = 'copilot' | 'antigravity' | 'kilo' | 'vibe' | 'custom';

/** A named set of enabled families. */
export interface Preset {
  /** Stable identifier of the preset. */
  readonly id: string;
  /** Label displayed in the UI. */
  readonly label: string;
  /** Description displayed in the UI. */
  readonly description: string;
  /** Families enabled by this preset. */
  readonly enabledFamilies: readonly TargetFamily[];
}

/** The state remembered by the extension, persisted in the extension global state. */
export interface RememberedState {
  /** Explicit choices of the user, keyed by normalized identifier. */
  readonly choices: Readonly<Record<string, boolean>>;
  /** Identifiers whose change is not applied to the running window yet. */
  readonly pending: readonly TargetId[];
  /** Epoch milliseconds of the last write. */
  readonly updatedAt: number;
}

/** Where an enablement change is applied. */
export type EnablementScope = 'profile' | 'workspace';

/** Runtime status of a single target. */
export interface TargetStatus {
  /** The target itself. */
  readonly target: Target;
  /** `true` when the remembered state wants the extension enabled. */
  readonly desiredEnabled: boolean;
  /** `true` when VS Code currently persists the extension as disabled. */
  readonly persistedDisabled: boolean;
  /** `true` when the extension is loaded in the current window. */
  readonly runtimeActive: boolean;
  /** `true` when a restart is required for the remembered state to be applied. */
  readonly pendingReload: boolean;
}

/** Aggregated view of the extension state, used by the UI. */
export interface StateSnapshot {
  /** Per-target status, in display order. */
  readonly targets: readonly TargetStatus[];
  /** `true` when at least one target needs a restart to be applied. */
  readonly hasPendingChanges: boolean;
  /** Identifiers of the extensions that are currently loaded. */
  readonly activeTargetIds: readonly TargetId[];
  /** `true` when the VS Code storage file could be opened. */
  readonly storageAvailable: boolean;
}

/** Result of an enablement change. */
export interface ChangeResult {
  /** `true` when the persisted state was actually modified. */
  readonly changed: boolean;
  /** `true` when VS Code must be restarted for the change to take effect. */
  readonly requiresRestart: boolean;
  /** Human readable summary, shown in the UI. */
  readonly summary: string;
}
