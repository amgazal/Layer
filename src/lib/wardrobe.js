/**
 * One outfit for a whole day out. The coldest hour decides what to bring, and
 * each hour then keeps on only what it needs. Temperatures are the same
 * "dress for" numbers shown under When to go, so the two never disagree.
 */
const COMFORTABLE = 65; // From here up, the base layer is enough.
const SLACK = 2; // Nobody puts on a coat over two degrees.

// Same steps as the main recommendation. `adds` is roughly how many degrees
// cooler it can feel before that piece stops being enough on its own.
const WARDROBES = [
  { below: 29, base: 'Thermal base layer', pieces: [['mid', 'Warm sweater or fleece', 8], ['outer', 'Heavy insulated parka', 26], ['ends', 'Hat, gloves and scarf', 6]] },
  { below: 38, base: 'Thermal or long-sleeve shirt', pieces: [['mid', 'Sweater or fleece', 8], ['outer', 'Insulated winter coat', 18], ['ends', 'Beanie and gloves', 4]] },
  { below: 47, base: 'Long-sleeve shirt', pieces: [['mid', 'Sweater or fleece', 10], ['outer', 'A warm coat', 18]] },
  { below: 56, base: 'Long sleeve or sweater', pieces: [['outer', 'A real jacket', 18]] },
  { below: COMFORTABLE, base: 'Long sleeve or light sweater', pieces: [['outer', 'A light jacket', 10]] },
  { below: 74, base: 'T-shirt or long sleeve', pieces: [] },
  { below: Infinity, base: 'Light, breathable clothes', pieces: [] },
];

/** The least you can wear and still be warm enough. If nothing is enough, everything. */
function wornAt(temperature, pieces) {
  const need = COMFORTABLE - temperature - SLACK;
  if (need <= 0) return [];
  // Hat and gloves only join a full outfit; the rest can be worn in any mix.
  const sets = Array.from({ length: 2 ** pieces.length }, (_, bits) => pieces.filter((_, i) => bits & (1 << i)))
    .filter(set => set.length === pieces.length || !set.some(([key]) => key === 'ends'));
  const warmth = set => set.reduce((sum, [, , adds]) => sum + adds, 0);
  return sets.filter(set => warmth(set) >= need).sort((a, b) => warmth(a) - warmth(b))[0]?.map(([key]) => key)
    ?? pieces.map(([key]) => key);
}

/** Taking something off for an hour or two isn't worth it. */
const steady = on => on.map((worn, i) => worn || [[1, 1], [1, 2], [2, 1]].some(([back, ahead]) => on[i - back] && on[i + ahead]));

/** Consecutive hours, as [first, last] slot indexes. */
export function stretches(on) {
  const out = [];
  on.forEach((worn, i) => {
    if (!worn) return;
    if (on[i - 1]) out.at(-1)[1] = i; else out.push([i, i]);
  });
  return out;
}

export function dayInLayers(slots) {
  if (slots.length < 6) return null;
  const coldest = Math.min(...slots.map(s => s.temperature));
  const { base, pieces } = WARDROBES.find(w => coldest < w.below);
  const worn = slots.map(s => wornAt(s.temperature, pieces));
  const rows = [
    ...pieces.map(([key, label]) => ({ key, label, on: steady(worn.map(set => set.includes(key))) })).filter(row => row.on.some(Boolean)),
    ...(slots.some(s => s.wet) ? [{ key: 'rain', label: 'Umbrella or rain jacket', on: slots.map(s => Boolean(s.wet)) }] : []),
  ];
  // Outermost first, the way you'd take them off.
  const order = ['rain', 'ends', 'outer', 'mid'];
  rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  return { base, rows, changes: rows.some(row => row.on.includes(false)) };
}
