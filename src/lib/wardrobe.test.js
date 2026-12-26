import { expect, it } from 'vitest';
import { dayInLayers, stretches } from './wardrobe';

const day = (temperatures, wet = []) => temperatures.map((temperature, i) => ({ temperature, wet: wet.includes(i), start: i }));
const row = (plan, key) => plan.rows.find(r => r.key === key);

it('takes the coat off for a warm afternoon and puts it back on at night', () => {
  const plan = dayInLayers(day([41, 44, 50, 57, 63, 66, 66, 64, 58, 51, 45, 42]));
  expect(plan.base).toBe('Long-sleeve shirt');
  expect(stretches(row(plan, 'outer').on)).toEqual([[0, 2], [9, 11]]);
  // The sweater does the milder hours by itself.
  expect(row(plan, 'mid').on[3]).toBe(true);
  expect(row(plan, 'mid').on[5]).toBe(false);
  expect(plan.changes).toBe(true);
});
it('never leaves an hour colder than the wardrobe can handle', () => {
  for (let low = -20; low < 90; low += 3) {
    const plan = dayInLayers(day([low, low + 5, low + 9, low + 14, low + 9, low + 5, low]));
    // At the coldest hour, everything needed for it is on.
    if (low < 63) expect(plan.rows.some(r => r.on[0]), `${low}°`).toBe(true);
    // Warmer hours never need more pieces than colder ones.
    const pieces = i => plan.rows.filter(r => r.on[i]).length;
    if (low >= 65) expect(pieces(0)).toBe(0);
    expect(pieces(3), `${low}°`).toBeLessThanOrEqual(pieces(0));
  }
});
it('has nothing to change on a steady day', () => {
  expect(dayInLayers(day(Array(8).fill(52)))).toMatchObject({ changes: false, rows: [{ key: 'outer' }] });
  expect(dayInLayers(day(Array(8).fill(80)))).toMatchObject({ changes: false, rows: [] });
});
it('ignores an hour or two of warmth', () => {
  expect(row(dayInLayers(day([52, 52, 66, 52, 52, 52])), 'outer').on).toEqual(Array(6).fill(true));
  expect(row(dayInLayers(day([52, 66, 66, 52, 52, 52])), 'outer').on).toEqual(Array(6).fill(true));
  expect(row(dayInLayers(day([52, 66, 66, 66, 52, 52])), 'outer').on).toEqual([true, false, false, false, true, true]);
});
it('brings something for rain only when it is wet', () => {
  const plan = dayInLayers(day(Array(8).fill(70), [3, 4]));
  expect(plan.rows).toHaveLength(1);
  expect(stretches(row(plan, 'rain').on)).toEqual([[3, 4]]);
});
it('says nothing about a day it can only partly see', () => expect(dayInLayers(day([50, 50, 50]))).toBeNull());
