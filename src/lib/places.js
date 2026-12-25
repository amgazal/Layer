// Which photograph stands behind the outfit. Weather decides first (rain, snow
// and night have their own scenes). On a dry day the background is a landscape
// from the school's part of the country in the current season.
//
// Every photograph is named and credited, because it shows the region and not
// the campus. Sources and licenses are listed in public/backgrounds/places/CREDITS.md.
const REGIONS = {
  northeast: 'CT MA ME NH NJ NY PA RI VT',
  south: 'AR DC DE GA KY MD MS NC SC TN VA WV AL',
  midwest: 'IA IL IN MI MN MO OH WI',
  plains: 'KS ND NE OK SD TX',
  mountain: 'CO ID MT UT WY',
  northwest: 'OR WA',
  california: 'CA',
  desert: 'AZ NM NV',
  gulf: 'FL LA PR',
  hawaii: 'HI',
  alaska: 'AK',
};
const REGION_OF = Object.fromEntries(Object.entries(REGIONS).flatMap(([region, states]) => states.split(' ').map(state => [state, region])));
const COLD_F = 45; // A snowy photograph never sits behind a warm day.

const by = (place, author, license, file) => ({ place, author, license, source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}` });
export const PHOTOS = {
  'northeast-spring': by('New York', 'King of Hearts', 'CC BY-SA 3.0', 'New York Botanical Garden April 2015 009.jpg'),
  'northeast-summer': by('Adirondacks, New York', 'Internetjessy', 'CC0', 'Aerial Shot of Adirondack Camp During Summer.jpg'),
  'northeast-autumn': by('Lake Willoughby, Vermont', 'King of Hearts', 'CC BY-SA 4.0', 'Lake Willoughby October 2021 003.jpg'),
  'northeast-winter': by('Jericho, Vermont', 'Dylanvt', 'CC BY-SA 3.0', 'Lee River, Jericho, Vermont, February 2008.jpg'),
  'south-spring': by('Shenandoah, Virginia', 'National Park Service', 'Public domain', 'Swift Run Overlook in spring (54386347848).jpg'),
  'south-summer': by('Shenandoah, Virginia', 'G. Edward Johnson', 'CC BY 4.0', 'Tanners Ridge Overlook summer evening Shenandoah National Park VA 2022-06-19 20-01-50.jpg'),
  'south-autumn': by('Great Smoky Mountains', 'Rhododendrites', 'CC BY-SA 4.0', 'Meadow in the Smoky Mountains (41665h).jpg'),
  'south-winter': by('Shenandoah, Virginia', 'National Park Service', 'Public domain', 'Winter Sunset at Pinnacles Overlook (51860743417).jpg'),
  'midwest-summer': by('Cuyahoga Valley, Ohio', 'Photoupload8', 'CC BY-SA 4.0', 'Indigo Lake (Ohio), Summer 2020.jpg'),
  'midwest-autumn': by('Lake Superior, Michigan', 'National Park Service', 'Public domain', 'Leaves are changing colors above Lake Superior and Lovers Leap (c1428ff7-b54a-4e68-96a2-177cdb404eb4).JPG'),
  'midwest-winter': by('Lake Superior, Minnesota', 'MichaelDPhotos', 'CC BY-SA 4.0', 'Split Rock Light Station.jpg'),
  'plains-spring': by('Texas', '8bit12man', 'CC BY 4.0', 'Bluebonnets and Indian Paintbrush Field Sunset.jpg'),
  'plains-summer': by('Flint Hills, Kansas', 'U.S. Fish and Wildlife Service', 'Public domain', 'Konza Prairie, part of the Flint Hills in Kansas (19130964193).jpg'),
  'plains-autumn': by('Little Missouri River, North Dakota', 'Acroterion', 'CC BY-SA 4.0', 'Little Missouri in Theodore Roosevelt NP ND1.jpg'),
  'mountain-summer': by('Maroon Bells, Colorado', 'Rhododendrites', 'CC BY-SA 4.0', 'Maroon Bells (11553)a.jpg'),
  'mountain-autumn': by('Crystal, Colorado', 'John Fowler', 'CC BY 2.0', 'Crystal Mill, Colorado.jpg'),
  'mountain-winter': by('Boulder, Colorado', 'Jesse Varner and AzaToth', 'CC BY-SA 2.5', 'Flatirons Winter Sunrise edit 2.jpg'),
  'northwest-spring': by('The Palouse, Washington', 'Caleb Riston', 'CC BY 4.0', 'PalouseFromSteptoeButteMay2023-2.jpg'),
  'northwest-summer': by('Mount Rainier, Washington', 'Bob Collowan', 'CC BY-SA 3.0', 'Mount Rainier behind the flowering meadows of Paradise Park (18 August 2012).jpg'),
  'northwest-autumn': by('Columbia River Gorge, Oregon', 'King of Hearts', 'CC BY-SA 4.0', 'Wahkeena Falls October 2019.jpg'),
  'california-spring': by('Thousand Oaks, California', 'King of Hearts', 'CC BY-SA 4.0', 'Lang Ranch Oakbrook North Ranch Thousand Oaks May 2019 panorama 5.jpg'),
  'california-autumn': by('Napa Valley, California', 'Brocken Inaglory', 'CC BY-SA 3.0', 'Vineyard in Napa 10.jpg'),
  'california-winter': by('Yosemite Valley, California', 'Brocken Inaglory', 'CC BY-SA 3.0', 'Yosemite Valley in Winter.jpg'),
  desert: by('Valley of Fire, Nevada', 'The Cosmonaut', 'CC BY-SA 2.5 CA', 'Aztec Sandstone - Valley of Fire1.jpg'),
  gulf: by('Canaveral coast, Florida', 'TripOfALifestyle.com', 'CC BY 4.0', 'Canaveral National Seashore.jpg'),
  hawaii: by('Island of Hawaiʻi', 'Frank Schulenburg', 'CC BY-SA 3.0', 'Big Island, Southeastern coast (near Kahakai Park).jpg'),
  'alaska-summer': by('Eagle River, Alaska', 'Diego Delso', 'CC BY-SA 4.0', 'Parque Eagle River, Anchorage, Alaska, Estados Unidos, 2017-09-01, DD 02.jpg'),
  'alaska-autumn': by('Chugach Mountains, Alaska', 'Eric Kilby', 'CC BY-SA 4.0', 'Snowy Peaks in the Water - Alaska, Chugach mountains.jpg'),
};
const SNOWY = new Set(['northeast-winter', 'south-winter', 'midwest-winter', 'mountain-winter', 'california-winter']);

/** Season where the campus is, by calendar month. */
export function seasonAt(when, tz) {
  const month = Number(when.toLocaleString('en-US', { month: 'numeric', timeZone: tz }));
  return ['winter', 'spring', 'summer', 'autumn'][Math.floor((month % 12) / 3)];
}

/** The photograph for a dry day at this campus, or null when none is honest for the season. */
export function placePhoto(campus, when, tempF) {
  const region = REGION_OF[campus.state];
  if (!region) return null;
  const key = PHOTOS[region] ? region : `${region}-${seasonAt(when, campus.tz)}`;
  if (!PHOTOS[key] || (SNOWY.has(key) && !(tempF <= COLD_F))) return null;
  return { key, ...PHOTOS[key], file: `backgrounds/places/${key}.webp` };
}
