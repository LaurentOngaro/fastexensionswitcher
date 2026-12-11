import { describe, expect, it } from 'vitest';
import { RememberedStateStore } from '../src/fastexensionswitcher/state-store';
import { FakeMemento } from './helpers';

describe('RememberedStateStore', () => {
  it('returns an empty state when nothing was stored', () => {
    const store = new RememberedStateStore(new FakeMemento());
    const state = store.read();
    expect(state.choices).toEqual({});
    expect(state.pending).toEqual([]);
    expect(state.updatedAt).toBe(0);
  });

  it('stores the explicit choices and the pending list', async () => {
    const memento = new FakeMemento();
    const store = new RememberedStateStore(memento);
    await store.write({ 'github.copilot': false, 'kilocode.kilo-code': true }, ['GitHub.copilot']);

    const state = store.read();
    expect(state.choices['github.copilot']).toBe(false);
    expect(state.choices['kilocode.kilo-code']).toBe(true);
    expect(state.pending).toEqual(['github.copilot']);
  });

  it('normalizes the identifiers of the keys and of the pending list', async () => {
    const store = new RememberedStateStore(new FakeMemento());
    await store.write({ 'GitHub.Copilot': false }, ['  GitHub.Copilot  ']);
    const state = store.read();
    expect(state.choices['github.copilot']).toBe(false);
    expect(state.pending).toEqual(['github.copilot']);
  });

  it('migrates the flat disabled list of the 0.1.0 format', () => {
    const memento = new FakeMemento();
    memento.set('fastExtensionSwitcher.rememberedState', {
      disabled: ['GitHub.copilot', 'kilocode.kilo-code'],
      updatedAt: 42,
    });

    const state = new RememberedStateStore(memento).read();
    expect(state.choices['github.copilot']).toBe(false);
    expect(state.choices['kilocode.kilo-code']).toBe(false);
    expect(state.pending).toEqual([]);
  });

  it('ignores the malformed values', () => {
    const memento = new FakeMemento();
    memento.set('fastExtensionSwitcher.rememberedState', { choices: { a: 'yes', b: false }, pending: [1, 'c'] });
    const state = new RememberedStateStore(memento).read();
    expect(state.choices['a']).toBeUndefined();
    expect(state.choices['b']).toBe(false);
    expect(state.pending).toEqual(['c']);
  });
});
