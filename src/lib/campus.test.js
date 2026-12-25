import { describe, expect, it } from 'vitest';
import data from '../data/campuses.json';
import { CORNELL, closestCampuses, kmBetween, nearCampus, readCampus, searchCampuses, unpack } from './campus';
import { forecastUrl, locationIssue, precisePoints, readWeatherCache } from './weather-client';
const list = unpack(data);
const first = q => searchCampuses(list, q)[0]?.name;
const find = name => list.find(c => c.name === name);

describe('campus list', () => {
  it('covers every state with usable records', () => {
    expect(list.length).toBeGreaterThan(2500);
    expect(new Set(list.map(c => c.id)).size).toBe(list.length);
    for (const s of 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' ')) expect(list.some(c => c.state === s), s).toBe(true);
    for (const c of list) expect(readCampus(c), c.name).not.toBeNull();
  });
  it('keeps Cornell exactly where it was', () => expect(readCampus(find('Cornell University'))).toEqual(CORNELL));
  it('uses the local time zone', () => {
    expect(find('Arizona State University').tz).toBe('America/Phoenix');
    expect(find('University of Hawaii at Manoa').tz).toBe('Pacific/Honolulu');
    expect(find('The University of Texas at Austin').tz).toBe('America/Chicago');
    expect(new Set(list.filter(c => c.state === 'ME').map(c => c.tz))).toEqual(new Set(['America/New_York']));
  });
});
describe('campus search', () => {
  it.each([['cornell', 'Cornell University'], ['MIT', 'Massachusetts Institute of Technology'], ['ucla', 'University of California, Los Angeles'],
    ['nyu', 'New York University'], ['uiuc', 'University of Illinois Urbana-Champaign'], ['michigan ann', 'University of Michigan, Ann Arbor'],
    ['texas austin', 'The University of Texas at Austin'], ['st johns', "St. John's University, New York"], ['ohio state', 'Ohio State University'], ['stanford', 'Stanford University']])('%s finds %s', (q, name) => expect(first(q)).toBe(name));
  it('matches a city and returns nothing for nonsense', () => {
    expect(searchCampuses(list, 'ithaca').map(c => c.name)).toEqual(expect.arrayContaining(['Cornell University', 'Ithaca College']));
    expect(searchCampuses(list, 'zzqx')).toEqual([]);
    expect(searchCampuses(list, '  ')).toEqual([]);
  });
});
describe('location', () => {
  const berkeley = readCampus(find('University of California, Berkeley'));
  it('measures distance and lists the closest schools', () => {
    expect(kmBetween(CORNELL, { lat: 42.4222, lon: -76.4941 })).toBeCloseTo(3.86, 1);
    expect(closestCampuses(list, { lat: 42.4222, lon: -76.4941 })[0].campus.name).toBe('Ithaca College');
    expect(closestCampuses(list, { lat: 0, lon: 0 })).toEqual([]);
  });
  it('checks a position against the chosen campus, not Ithaca', () => {
    const here = { latitude: 37.8716, longitude: -122.2727, accuracy: 30 };
    expect(locationIssue(here)).toBe('outside');
    expect(locationIssue(here, berkeley)).toBeNull();
    expect(precisePoints(here, berkeley)).toHaveLength(5);
    expect(nearCampus(CORNELL, { lat: 42.4534, lon: -76.4735 })).toBe(true);
  });
  it('asks for the forecast in the campus time zone', () => {
    const url = new URL(forecastUrl([[berkeley.lat, berkeley.lon]], false, berkeley.tz));
    expect(url.searchParams.get('timezone')).toBe('America/Los_Angeles');
    expect(url.searchParams.get('latitude')).toBe(String(berkeley.lat));
  });
});
describe('saved choices', () => {
  it('rejects damaged records', () => {
    for (const bad of [null, '', '{', '{}', { ...CORNELL, lat: 'x' }, { ...CORNELL, tz: 'Mars/Base' }, { ...CORNELL, lat: 120 }]) expect(readCampus(bad)).toBeNull();
    expect(readCampus({ ...CORNELL, extra: 1 })).toEqual(CORNELL);
  });
  it('never shows one campus the weather saved for another', () => {
    const now = Date.now(), at = now - 60_000, t = Math.floor(at / 1000);
    const saved = { at, data: { current: { actual: 60, apparent: 58, time: t }, hourly: { time: [t] } } };
    expect(readWeatherCache(saved, now)).toEqual(saved); // Written before campuses: Cornell.
    expect(readWeatherCache(saved, now, 110635)).toBeNull();
    expect(readWeatherCache({ ...saved, campus: 110635 }, now, 110635)).not.toBeNull();
    expect(readWeatherCache({ ...saved, campus: 110635 }, now)).toBeNull();
  });
});
