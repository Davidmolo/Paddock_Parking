import { describe, expect, it } from 'vitest';
import { lots } from '../data/seed.js';
import { writeYard, type YardStore } from './yard-store.js';

function store(yards: YardStore['yards']): YardStore {
  return {
    yards,
    lots: lots.filter((lot) => lot.propertyId === 'prop-16'),
    customers: [],
  };
}

describe('writeYard paddock', () => {
  it('lets staff restore an archived space on save', () => {
    const prev = {
      id: 'prop-16',
      name: 'Paddock 16',
      kind: 'picture',
      length: 100,
      width: 100,
      radius: 0,
      span: 0,
      outline: [],
      spaces: [{ id: 'lot-a', use: 'other', label: 'A', length: 10, width: 10, archived: true }],
    };
    const state = store([prev]);
    writeYard(state, {
      ...prev,
      spaces: [{ id: 'lot-a', use: 'other', label: 'A', length: 10, width: 10, archived: false, status: 'available' }],
    });
    const saved = state.yards[0]?.spaces?.find((space) => space.id === 'lot-a');
    expect(saved?.archived).not.toBe(true);
    expect(state.lots.some((lot) => lot.id === 'lot-a')).toBe(true);
  });
});