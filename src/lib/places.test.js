import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import data from '../data/campuses.json';
import { CORNELL, unpack } from './campus.js';
import { PHOTOS, placePhoto, seasonAt } from './places.js';

const folder = 'public/backgrounds/places/';
const at = (month, day = 15) => new Date(Date.UTC(2026, month - 1, day, 18));
const school = (state, tz = 'America/New_York') => ({ ...CORNELL, id: 1, state, tz });

describe('seasonal places', () => {
  it('has a file and a credit for every photograph, and no stray files', () => {
    const files = readdirSync(folder).filter(f => f.endsWith('.webp')).map(f => f.replace('.webp', ''));
    expect(files.sort()).toEqual(Object.keys(PHOTOS).sort());
    const credits = readFileSync(`${folder}CREDITS.md`, 'utf8');
    for (const [key, p] of Object.entries(PHOTOS)) {
      expect(existsSync(`${folder}${key}.webp`)).toBe(true);
      for (const part of [key, p.place, p.author, p.license, p.source]) expect(credits).toContain(part);
    }
  });
  it('covers every state in the campus list in summer and autumn, except where no photo fits', () => {
    const states = [...new Set(unpack(data).map(c => c.state))];
    const without = month => states.filter(s => !placePhoto(school(s), at(month), 70)).sort();
    expect(without(7)).toEqual(expect.not.arrayContaining(['NY', 'TX', 'FL', 'OH', 'WA', 'AK', 'HI']));
    expect(without(10)).toEqual(expect.not.arrayContaining(['CA', 'VT', 'CO', 'MI', 'OR', 'ND', 'GA']));
  });
  it('matches the region and the season', () => {
    expect(placePhoto(school('VT'), at(10), 55).place).toBe('Lake Willoughby, Vermont');
    expect(placePhoto(school('TX', 'America/Chicago'), at(4), 75).key).toBe('plains-spring');
    expect(placePhoto(school('AZ', 'America/Phoenix'), at(1), 60).key).toBe('desert');
  });
  it('never puts a snowy photograph behind a warm day', () => {
    expect(placePhoto(school('GA'), at(1), 68)).toBeNull();
    expect(placePhoto(school('MN', 'America/Chicago'), at(1), 12).key).toBe('midwest-winter');
    expect(placePhoto(school('MN', 'America/Chicago'), at(1), undefined)).toBeNull();
  });
  it('uses the season where the campus is', () => {
    const newYear = new Date('2026-06-01T03:00:00Z');
    expect(seasonAt(newYear, 'America/New_York')).toBe('spring');
    expect(seasonAt(newYear, 'Pacific/Guam')).toBe('summer');
  });
});
