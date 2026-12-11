import { describe, expect, it } from 'vitest';
import {
  addDisabled,
  applyDisabledSet,
  isDisabled,
  parseDisabledList,
  removeDisabled,
  sameDisabledList,
  serializeDisabledList
} from '../src/fastexensionswitcher/disabled-list';

describe('parseDisabledList', () => {
  it('returns an empty list for an empty payload', () => {
    expect(parseDisabledList(undefined)).toEqual([]);
    expect(parseDisabledList(null)).toEqual([]);
    expect(parseDisabledList('')).toEqual([]);
  });

  it('returns an empty list for a malformed payload', () => {
    expect(parseDisabledList('{not json')).toEqual([]);
    expect(parseDisabledList('{"id":"a"}')).toEqual([]);
  });

  it('keeps the identifier and the uuid', () => {
    const parsed = parseDisabledList('[{"id":"GitHub.copilot-chat","uuid":"1234"}]');
    expect(parsed).toEqual([{ id: 'GitHub.copilot-chat', uuid: '1234' }]);
  });

  it('drops the entries without a usable identifier', () => {
    const parsed = parseDisabledList('[{"id":""},{"uuid":"1"},{"id":"a"},null,42]');
    expect(parsed).toEqual([{ id: 'a' }]);
  });

  it('drops an empty uuid', () => {
    const parsed = parseDisabledList('[{"id":"a","uuid":"   "}]');
    expect(parsed).toEqual([{ id: 'a' }]);
  });
});

describe('serializeDisabledList', () => {
  it('produces the payload shape used by VS Code', () => {
    const payload = serializeDisabledList([{ id: 'a' }, { id: 'b', uuid: 'u' }]);
    expect(payload).toBe('[{"id":"a"},{"id":"b","uuid":"u"}]');
  });

  it('round-trips through the parser', () => {
    const list = [{ id: 'a' }, { id: 'b', uuid: 'u' }];
    expect(parseDisabledList(serializeDisabledList(list))).toEqual(list);
  });
});

describe('isDisabled', () => {
  it('compares the identifiers case-insensitively', () => {
    expect(isDisabled([{ id: 'GitHub.copilot' }], 'github.copilot')).toBe(true);
    expect(isDisabled([{ id: 'GitHub.copilot' }], 'GitHub.copilot-chat')).toBe(false);
  });
});

describe('addDisabled', () => {
  it('appends an unknown identifier', () => {
    expect(addDisabled([], 'a')).toEqual([{ id: 'a' }]);
  });

  it('does not duplicate an identifier already listed', () => {
    const list = [{ id: 'a' }];
    expect(addDisabled(list, 'A')).toEqual([{ id: 'a' }]);
  });

  it('keeps the uuid of an identifier already listed', () => {
    const list = [{ id: 'a', uuid: 'u' }];
    expect(addDisabled(list, 'a')).toEqual([{ id: 'a', uuid: 'u' }]);
  });

  it('completes the uuid of an identifier listed without one', () => {
    const list = [{ id: 'a' }];
    expect(addDisabled(list, 'a', 'u')).toEqual([{ id: 'a', uuid: 'u' }]);
  });

  it('does not mutate the input list', () => {
    const list = [{ id: 'a' }];
    addDisabled(list, 'b');
    expect(list).toEqual([{ id: 'a' }]);
  });
});

describe('removeDisabled', () => {
  it('removes the matching identifier', () => {
    expect(removeDisabled([{ id: 'a' }, { id: 'b' }], 'A')).toEqual([{ id: 'b' }]);
  });

  it('leaves the list untouched when the identifier is absent', () => {
    expect(removeDisabled([{ id: 'a' }], 'z')).toEqual([{ id: 'a' }]);
  });
});

describe('sameDisabledList', () => {
  it('ignores the order of the entries', () => {
    expect(sameDisabledList([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'a' }])).toBe(true);
  });

  it('detects a different identifier', () => {
    expect(sameDisabledList([{ id: 'a' }], [{ id: 'b' }])).toBe(false);
  });

  it('detects a different uuid', () => {
    expect(sameDisabledList([{ id: 'a', uuid: 'u1' }], [{ id: 'a', uuid: 'u2' }])).toBe(false);
  });

  it('compares the identifiers case-insensitively', () => {
    expect(sameDisabledList([{ id: 'A' }], [{ id: 'a' }])).toBe(true);
  });

  it('detects a different length', () => {
    expect(sameDisabledList([{ id: 'a' }], [{ id: 'a' }, { id: 'b' }])).toBe(false);
  });
});

describe('applyDisabledSet', () => {
  it('keeps the identifiers that are not managed', () => {
    const list = [{ id: 'other.extension' }, { id: 'a' }];
    const next = applyDisabledSet(list, ['a'], []);
    expect(next).toEqual([{ id: 'other.extension' }]);
  });

  it('adds the identifiers that must be disabled', () => {
    const next = applyDisabledSet([], ['a', 'b'], ['a']);
    expect(next).toEqual([{ id: 'a' }]);
  });

  it('preserves the uuid of a managed identifier', () => {
    const list = [{ id: 'a', uuid: 'u' }];
    const next = applyDisabledSet(list, ['a'], ['a']);
    expect(next).toEqual([{ id: 'a', uuid: 'u' }]);
  });

  it('is idempotent', () => {
    const list = [{ id: 'a', uuid: 'u' }, { id: 'other' }];
    const once = applyDisabledSet(list, ['a'], ['a']);
    const twice = applyDisabledSet(once, ['a'], ['a']);
    expect(twice).toEqual(once);
  });
});
