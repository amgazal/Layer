import { buildOuting, outingTemperature } from './outing';
import { classifyWeather, rainIntensityFromRate } from './weather';

const HOUR = 60 * 60_000;
/**
 * The same outing at each coming hour. Every entry uses the calculation behind
 * the main recommendation, so choosing one never changes its number.
 */
export function dayAhead(wx, model, { duration, activity, cycling }, nowMs, hours = 12) {
  const slots = [];
  for (let i = 0; i <= hours; i++) {
    const start = i ? Math.floor(nowMs / HOUR) * HOUR + i * HOUR : nowMs;
    if (i === 1 && start - nowMs < 10 * 60_000) continue; // Too close to "Now" to be a separate choice.
    const plan = buildOuting(wx, start, duration, i === 0);
    if (!plan) break;
    const wet = plan.codes.map((code, j) => classifyWeather(code, plan.daylight[j] ?? 1, plan.precipRates[j] ?? 0));
    slots.push({
      at: i ? start : null, start,
      temperature: outingTemperature(plan, model, activity, cycling).effective,
      code: plan.depart.code, isDay: plan.depart.isDay, rate: plan.depart.precipRate,
      wet: wet.some(w => w.wet || w.snow) || rainIntensityFromRate(plan.peakRainRate) > 0 || plan.maxPrecip >= 45,
    });
  }
  return slots;
}
/** One sentence about when to go, or null when every hour is much the same. */
export function bestWindow(slots) {
  if (slots.length < 3) return null;
  const wet = slots.filter(s => s.wet).length;
  if (wet === slots.length) return { kind: 'wet' };
  if (wet) {
    let best = [], run = [];
    for (const s of slots) { run = s.wet ? [] : [...run, s]; if (run.length > best.length) best = run; }
    return { kind: 'dry', from: best[0], to: best.at(-1) };
  }
  const byTemperature = [...slots].sort((a, b) => a.temperature - b.temperature || a.start - b.start);
  const low = byTemperature[0], high = byTemperature.at(-1);
  return high.temperature - low.temperature < 5 ? null : { kind: 'range', low, high };
}
