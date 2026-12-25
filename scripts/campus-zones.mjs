// Look up each campus time zone once, so the app does not ship a time zone map.
// Usage: npm install --no-save tz-lookup && node scripts/campus-zones.mjs hd2023.csv > zones.json
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const lookup = createRequire(import.meta.url)('tz-lookup');
// The lookup is approximate, so points beside a border can land in the next country.
const across = { 'America/Moncton': 'America/New_York', 'America/Monterrey': 'America/Chicago', 'America/Winnipeg': 'America/Chicago', 'Pacific/Apia': 'Pacific/Pago_Pago' };
const zones = {};
for (const line of readFileSync(process.argv[2], 'latin1').split(/\r?\n/)) {
  const id = /^(?:\uFEFF|ï»¿)?"?(\d{6})"?,/.exec(line)?.[1];
  // Longitude and latitude are the third and fourth columns from the end.
  const [lon, lat] = line.split(',').slice(-4).map(Number);
  if (id && Math.abs(lat) > 1 && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) { const zone = lookup(lat, lon); zones[id] = across[zone] ?? zone; }
}
console.log(JSON.stringify(zones));
