import { rainSignalFromLocation, campusRainConsensus } from './weather';
import { CORNELL, isCornell, nearCampus } from './campus';

export const CACHE_KEY = 'layer:wx-cache:v8'; // v7 may contain synthetic weather
export const STALE_MS = 15 * 60_000;
// Current conditions use 15-minute steps; allow two intervals for normal provider cadence.
export const SOURCE_STALE_MS = 30 * 60_000;
export const MAX_CACHE_MS = 24 * 60 * 60_000;
export const CAMPUS_POINTS = [[42.4534,-76.4735],[42.4603,-76.478],[42.448,-76.463],[42.446,-76.482],[42.461,-76.465]];
const around = (lat, lon) => [[lat,lon],[lat+.006,lon],[lat-.006,lon],[lat,lon+.008],[lat,lon-.008]];
export const campusPoints = campus => isCornell(campus) ? CAMPUS_POINTS : around(campus.lat, campus.lon);
export const timeMs = value => typeof value === 'number' ? value * 1000 : Date.parse(value);
const finite = v => typeof v === 'number' && Number.isFinite(v);
export function usableWeather(data) {
  const c = data?.current;
  return !!c && finite(c.actual) && finite(c.apparent) && c.actual >= -80 && c.actual <= 140
    && c.apparent >= -100 && c.apparent <= 160 && Number.isFinite(timeMs(c.time))
    && Array.isArray(data.hourly?.time) && data.hourly.time.length > 0;
}
export function readWeatherCache(raw, now = Date.now(), campusId = CORNELL.id) {
  try {
    const cached = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!finite(cached?.at) || cached.at > now || now - cached.at > MAX_CACHE_MS || !usableWeather(cached.data)) return null;
    if ((cached.campus ?? CORNELL.id) !== campusId) return null;
    if (now - timeMs(cached.data.current.time) > MAX_CACHE_MS) return null;
    return cached;
  } catch { return null; }
}
export function weatherTrust(data, updatedAt, now = Date.now()) {
  if (!usableWeather(data) || !finite(updatedAt)) return 'unavailable';
  const retrievalAge = now - updatedAt, sourceAge = now - timeMs(data.current.time);
  if (Math.max(retrievalAge, sourceAge) > MAX_CACHE_MS) return 'unavailable';
  return retrievalAge > STALE_MS || sourceAge > SOURCE_STALE_MS ? 'stale' : 'recent';
}
export function weatherFreshness(updatedAt, now, trust, refreshing, failed) {
  if (refreshing) return 'Updating…';
  if (trust === 'unavailable') return 'Weather unavailable';
  if (trust === 'stale') return 'Weather may be outdated';
  if (failed) return 'Couldn’t update · Showing recent weather';
  const minutes = Math.max(0, Math.floor((now - updatedAt) / 60_000));
  return minutes < 1 ? 'Updated now' : `Updated ${minutes} min ago`;
}
export function locationIssue(coords, campus = CORNELL) {
  const { latitude: lat, longitude: lon, accuracy } = coords ?? {};
  if (![lat, lon, accuracy].every(finite) || accuracy < 0 || accuracy > 500) return 'unavailable';
  return nearCampus(campus, { lat, lon }) ? null : 'outside';
}
export function precisePoints(coords, campus = CORNELL) {
  return locationIssue(coords, campus) ? null : around(coords.latitude, coords.longitude);
}
export function readPosition(geolocation = globalThis.navigator?.geolocation) {
  return new Promise(resolve => {
    if (!geolocation) return resolve(null);
    geolocation.getCurrentPosition(p => resolve(p.coords), () => resolve(null), { enableHighAccuracy: false, maximumAge: 0, timeout: 8000 });
  });
}
export async function locateOnce(geolocation, campus = CORNELL) {
  const coords = await readPosition(geolocation);
  return { points: precisePoints(coords, campus), issue: locationIssue(coords, campus) };
}
export function forecastUrl(points, probe = false, timezone = CORNELL.tz) {
  const params = new URLSearchParams({
    latitude: points.map(p => p[0]).join(','), longitude: points.map(p => p[1]).join(','),
    current: probe ? 'weather_code,precipitation,rain,showers' : 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,rain,showers,is_day',
    minutely_15: probe ? 'weather_code,precipitation,rain' : 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,rain,is_day',
    temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', timezone, timeformat: 'unixtime',
    past_minutely_15: '2', forecast_minutely_15: probe ? '2' : '96', forecast_days: '2',
  });
  if (!probe) params.set('hourly', 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,precipitation_probability,is_day');
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}
export async function fetchWeather({ campus = CORNELL, points = campusPoints(campus), signal, fetcher = fetch, precise = false } = {}) {
  const read = async url => {
    const response = await fetcher(url, { signal, referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error('Weather unavailable');
    return response.json();
  };
  const [main, probe] = await Promise.allSettled([read(forecastUrl([points[0]], false, campus.tz)), read(forecastUrl(points, true, campus.tz))]);
  if (main.status !== 'fulfilled') throw main.reason;
  const data = main.value;
  const c = data.current;
  if (!finite(c?.temperature_2m) || !finite(c?.apparent_temperature)) throw new Error('Invalid weather');
  const primary = rainSignalFromLocation(data);
  // Probability describes the preceding hour, so use the interval containing now.
  const pi = data.hourly?.time?.findIndex(t => timeMs(t) >= timeMs(c.time)) ?? -1;
  const probability = Number(data.hourly?.precipitation_probability?.[pi] ?? 0);
  const locations = probe.status === 'fulfilled' ? (Array.isArray(probe.value) ? probe.value : [probe.value]) : [];
  const signals = locations.map(rainSignalFromLocation);
  signals[0] = primary;
  const consensus = campusRainConsensus(signals, probability);
  const payload = {
    current: { actual: c.temperature_2m, apparent: c.apparent_temperature,
      code: primary.severity ? primary.code : consensus.severity ? consensus.code : c.weather_code,
      wind: c.wind_speed_10m ?? 0, gust: c.wind_gusts_10m ?? c.wind_speed_10m ?? 0,
      precip: probability, precipRate: Math.max(primary.rate, consensus.rate),
      rainScope: consensus.scope, rainSupport: consensus.support, time: c.time, isDay: c.is_day },
    minutely: data.minutely_15 ?? null, hourly: data.hourly, locationLabel: precise ? 'Near you on campus' : 'Campus',
  };
  if (!usableWeather(payload)) throw new Error('Invalid weather');
  return payload; // Never return API metadata: it includes coordinates.
}

export const CORRECTION_MS = 15 * 60_000;
export function activeCorrection(correction, now = Date.now()) {
  return correction && ['rain','snow','dry'].includes(correction.kind)
    && correction.at <= now && now - correction.at < CORRECTION_MS ? correction : null;
}
export function correctCurrent(current, correction, now = Date.now()) {
  const active = activeCorrection(correction, now);
  if (!active || !current) return current;
  return { ...current, code: active.kind === 'rain' ? 61 : active.kind === 'snow' ? 71 : 3,
    precipRate: active.kind === 'rain' ? 0.2 : 0, precip: active.kind === 'dry' ? 0 : current.precip,
    rainScope: 'reported', reported: active.kind };
}
