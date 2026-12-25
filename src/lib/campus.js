// Campus choice lives only on this device. Coordinates are the school's public
// address from IPEDS, never the visitor's own position.
export const CAMPUS_KEY = 'layer:campus:v1';
export const CORNELL = { id: 190415, name: 'Cornell University', city: 'Ithaca', state: 'NY', lat: 42.4534, lon: -76.4735, tz: 'America/New_York' };
const NEARBY_KM = 8;
const finite = v => typeof v === 'number' && Number.isFinite(v);

export function readCampus(raw) {
  try {
    const c = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Number.isInteger(c?.id) || !finite(c.lat) || !finite(c.lon) || Math.abs(c.lat) > 90 || Math.abs(c.lon) > 180) return null;
    if (![c.name, c.city, c.state, c.tz].every(v => typeof v === 'string' && v)) return null;
    new Intl.DateTimeFormat('en-US', { timeZone: c.tz }); // Throws for a zone this browser cannot show.
    return { id: c.id, name: c.name, city: c.city, state: c.state, lat: c.lat, lon: c.lon, tz: c.tz };
  } catch { return null; }
}
export const isCornell = campus => campus.id === CORNELL.id;

let loading;
/** The list is about 80 KB compressed, so it loads only when someone opens the picker. */
export function loadCampuses() {
  loading ??= import('../data/campuses.json').then(({ default: data }) => unpack(data)).catch(error => { loading = undefined; throw error; });
  return loading;
}
export function unpack(data) {
  return data.campuses.map(([id, name, city, state, lat, lon, zone, alias]) => {
    const words = plain(name).split(' ');
    return { id, name, city, state, lat, lon, tz: data.zones[zone], words: [...words, ...plain(`${city} ${state} ${alias}`).split(' ')],
      plain: words.join(' '), codes: [words.filter(w => !SMALL.has(w)).map(w => w[0]).join(''), ...plain(alias.replaceAll('.', '')).split(' ')] };
  });
}
const SMALL = new Set(['of', 'the', 'at', 'and', 'in', 'for']);
const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Schools arrive largest first, and equal matches keep that order. */
export function searchCampuses(list, query, limit = 8) {
  const q = plain(query);
  if (!q) return [];
  const parts = q.split(' ');
  const score = c => {
    if (c.plain === q) return 0;
    if (c.codes.includes(q.replaceAll(' ', ''))) return 1;
    if (c.plain.startsWith(q) || c.plain.startsWith(`the ${q}`)) return 2;
    if (c.plain.startsWith(`university of ${q}`) || c.plain.startsWith(`the university of ${q}`)) return 2;
    return parts.every(p => c.words.some(w => w.startsWith(p))) ? 3 : null;
  };
  const found = [];
  list.forEach((campus, order) => { const s = score(campus); if (s !== null) found.push({ campus, s, order }); });
  return found.sort((a, b) => a.s - b.s || a.order - b.order).slice(0, limit).map(f => f.campus);
}
export function kmBetween(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const nearCampus = (campus, point) => kmBetween(campus, point) <= NEARBY_KM;
/** Closest first. A big city has several schools within a few blocks, so offer a short list. */
export function closestCampuses(list, point, limit = 5, withinKm = 80) {
  return list.map(campus => ({ campus, km: kmBetween(campus, point) })).filter(c => c.km <= withinKm)
    .sort((a, b) => a.km - b.km).slice(0, limit);
}
