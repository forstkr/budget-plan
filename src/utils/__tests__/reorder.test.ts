import { describe, expect, it } from 'vitest';
import { reorderById } from '../reorder';

describe('reorderById', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('moves a later item forward to an earlier slot', () => {
    expect(reorderById(items, 'c', 'a').map((i) => i.id)).toEqual(['c', 'a', 'b']);
  });

  it('moves an earlier item backward to a later slot', () => {
    expect(reorderById(items, 'a', 'c').map((i) => i.id)).toEqual(['b', 'c', 'a']);
  });

  it('swaps adjacent items cleanly', () => {
    expect(reorderById(items, 'b', 'a').map((i) => i.id)).toEqual(['b', 'a', 'c']);
    expect(reorderById(items, 'b', 'c').map((i) => i.id)).toEqual(['a', 'c', 'b']);
  });

  it('returns a shallow copy unchanged when ids are identical or missing', () => {
    expect(reorderById(items, 'b', 'b').map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(reorderById(items, 'missing', 'a').map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
});
