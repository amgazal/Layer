import { expect, it } from 'vitest';
import { bestWindow, dayAhead } from './day';
import { buildOuting, outingTemperature } from './outing';
import { EMPTY_MODEL, deepCopy } from './model';
const HOUR = 3600, now = Date.parse('2026-10-05T14:20:00Z'), t0 = Math.floor(now / 3600_000) * HOUR;
function weather(rainy = () => false, hours = 40) {
  const series = (n, step) => { const time = Array.from({ length: n }, (_, i) => t0 + i * step), h = t => (t - t0) / HOUR;
    return { time, temperature_2m: time.map(t => 50 + h(t)), apparent_temperature: time.map(t => 50 + h(t)), weather_code: time.map(t => rainy(h(t)) ? 61 : 1),
      wind_speed_10m: time.map(() => 4), wind_gusts_10m: time.map(() => 6), precipitation: time.map(t => rainy(h(t)) ? .1 : 0), precipitation_probability: time.map(() => 0), is_day: time.map(() => 1) }; };
  return { current: { time: t0, actual: 50, apparent: 50, code: 1, wind: 4, gust: 6, precip: 0, precipRate: 0, isDay: 1 }, minutely: series(4 * Math.min(hours, 24), 900), hourly: series(hours, HOUR) };
}
const plan = { duration: 60, activity: 'walking', cycling: false }, model = deepCopy(EMPTY_MODEL);
it('matches the main recommendation for every hour', () => {
  const slots = dayAhead(weather(), model, plan, now);
  expect(slots).toHaveLength(13);
  expect(slots[0].at).toBeNull();
  for (const s of slots.slice(1)) {
    expect(s.start % 3600_000).toBe(0);
    expect(s.temperature).toBe(outingTemperature(buildOuting(weather(), s.start, 60, false), model, 'walking', false).effective);
  }
});
it('stops where the forecast stops', () => expect(dayAhead(weather(undefined, 6), model, plan, now).length).toBeLessThan(6));
it('skips an hour that is about to start', () => {
  const late = Date.parse('2026-10-05T14:55:00Z');
  expect(dayAhead(weather(), model, plan, late)[1].start).toBe(Date.parse('2026-10-05T16:00:00Z'));
});
it('finds the longest dry stretch', () => {
  const best = bestWindow(dayAhead(weather(h => h < 3 || h > 9 && h < 11), model, plan, now));
  expect(best.kind).toBe('dry');
  expect(best.from.start).toBe((t0 + 3 * HOUR) * 1000);
  expect(best.to.start).toBeLessThan((t0 + 10 * HOUR) * 1000);
});
it('reports a steady warm-up, constant rain, and nothing when hours match', () => {
  expect(bestWindow(dayAhead(weather(), model, plan, now))).toMatchObject({ kind: 'range' });
  expect(bestWindow(dayAhead(weather(() => true), model, plan, now))).toEqual({ kind: 'wet' });
  expect(bestWindow([1, 2, 3].map(start => ({ start, temperature: 60, wet: false })))).toBeNull();
});
