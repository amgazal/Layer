# Layer

**The forecast says 52°. What do you actually wear?** Layer answers that for you in particular. You tell it whether you usually run cold or warm and what you're heading out to do, and it turns the weather on your campus into clothes. Rate it afterwards and it adjusts.

**[Try it at layer.amgazal.com](https://layer.amgazal.com)**. No account needed.

I started Layer at Cornell after realizing that the temperature alone doesn't tell you what the weather will feel like. It now covers about 3,100 colleges across the US.

## What it does

- **Dresses you for the whole outing.** Going out for four hours at sunset is different from a 20-minute walk at noon, so it looks at the weather until you're back and says what to wear now and what to bring.
- **Learns from you.** It keeps separate adjustments for cold, mild and warm days, and notices whether wind, damp or sun bothers you more than most people.
- **Shows the best hour to leave.** The next 12 hours, each with the temperature to dress for.
- **Covers a whole day out.** One outfit for the next 12 hours, drawn as layers: coat until 11, sweater through lunch, coat back on after sunset.
- **Looks like where you are.** The background is a landscape from your part of the country in the current season: Vermont in October, Texas bluebonnets in April.
- **Is honest about the forecast.** It says how old the weather is, and shows an error instead of made-up numbers when it can't get any.

## How it works

| Part | What to look at |
| --- | --- |
| [Outing planner](src/lib/outing.js) | Samples 15-minute forecasts across the outing and leans toward the colder part, without dressing for one extreme reading |
| [Layers for a day](src/lib/wardrobe.js) | The coldest hour decides what to bring. Each hour then keeps on the least that's still warm enough |
| [Comfort model](src/lib/model.js) | Small, bounded updates from each rating. Sparse feedback on cold days borrows from the other days |
| [Campus list](scripts/build-campuses.py) | Built from public [IPEDS](https://nces.ed.gov/ipeds/) records of degree-granting schools with 500 or more students |
| [Database rules](supabase/) | With an optional account, row-level security means people can only read their own profile |

These are explainable rules of thumb. They haven't been scientifically validated.

**Built with** React 19, JavaScript, Vite, PostgreSQL and Supabase. Weather comes from [Open-Meteo](https://open-meteo.com/).

## Privacy

Setup, ratings and your campus stay on your device unless you sign in to sync them. Your location is used only if you ask for it, only for that one weather lookup, and is never saved. There are no analytics.

## Run it

Use Node 22.12 or newer.

```bash
npm ci
npm run dev
npm run verify         # source checks, unit tests, production build
npm run test:browser   # 52 browser tests, including accessibility at seven screen sizes
```

It meets the automated WCAG 2.2 checks up to AAA contrast. The rain video can be paused, and it never loads for people who ask for less motion.

## Read more

- [Weather, planning and what Layer remembers](docs/HOW_IT_WORKS.md)
- [Database setup](docs/BACKEND_SETUP.md) and [sign-in setup](docs/ACCOUNTS_SETUP.md)
- [Earlier engineering notes](docs/history)

## Credits

Weather data from [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adapted into clothing guidance. The landscapes come from Wikimedia Commons, and [CREDITS.md](public/backgrounds/places/CREDITS.md) names every photographer and license.
