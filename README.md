# Skinder

[![Skinder. Love at first descent. A skier heads up a sunlit ridge.](docs/assets/preview.jpg)](https://elorist.github.io/Tour-Skiing/)

[Play Skinder](https://elorist.github.io/Tour-Skiing/)

Meet ten of the 30 ski tours in each round. You might fall for an untouched powder bowl, a hut with excellent strudel or 23.8 km of absolutely flat snow.

**Every tour, measurement and avalanche rating is fictional.** This is a parody. Never plan a trip from these cards. Consult the official local avalanche bulletin.

## Playing

- Swipe or drag right to match, left to pass. The heart and cross do the same thing. Use **→** or **←** on a keyboard.
- The number beside a tour’s name is its maximum slope angle. Tap either side of the image to cycle through three photos, or use the expand button to see them in full.
- Tap **Map** or the map in the full profile to explore the region. Drag to pan, pinch or use **+** and **−** to zoom, and use the crosshair to reset. Keyboard users can pan with the arrow keys and press **Home** to reset. The same controls work in a match.
- **Max altitude** is the highest point above sea level. **Ascent** counts all the climbing, including uphill sections after a descent. The map and full profile also show the starting altitude.
- Scroll the card, swipe up or press **↑** for the bio, views and other details. Use the curved arrow or **Z** to undo.
- Open **Matches** at any time. After ten decisions you get the complete list of right swipes. Open a match to see its profile again, undo the final swipe or play a new round.

A first visit opens on Velvet Ridge. The other nine cards are drawn without replacement from the remaining 29. Each replay starts on a different scenic tour, then shuffles the rest. The deck and choices are saved in this browser under `skinder:round:v1`. If local storage is unavailable, the current page still works in memory. There are no accounts, trackers or server-side votes.

## Editing the tours

Edit [docs/tours.json](docs/tours.json). Each entry contains the card and the full profile. Keep at least ten unique entries. Keep a tour’s `id` stable so saved rounds continue to work.

| Field | What it controls |
| --- | --- |
| `name`, `location` | Title and region |
| `maxSlope` | Steepest angle in degrees, shown in place of an age |
| `freshSnowCm`, `ascentM`, `views` | Fresh snow in centimetres, elevation gain in metres and a view score out of ten |
| `startAltitudeM`, `altitudeM` | Starting and maximum altitude in metres above sea level |
| `map.lat`, `map.lon` | Approximate centre of the region in decimal degrees |
| `map.places` | Nearby labels as `[name, latitude, longitude]` triples |
| `avalancheTomorrow` | Fictional danger level for tomorrow, an integer from 1 to 5 or `null` for unavailable |
| `distanceKm`, `time`, `aspect` | Route length, duration and orientation |
| `bio`, `snow`, `view`, `prompt`, `answer` | Profile text and dating prompt |
| `photos` | Three image descriptions in gallery order |
| `coverY` | Optional vertical crop position for the cover, from 0 (top) to 100 (bottom) |

To add a tour, copy an entry and give it a unique lowercase ID. Put three portrait WebP files in [docs/assets/tours](docs/assets/tours) named `id-1.webp`, `id-2.webp` and `id-3.webp`, replacing `id` with that value. The first is the cover. Generate the terrain map using the instructions below.

The avalanche display uses the five labels from the [European Avalanche Danger Scale](https://www.avalanches.org/standards/avalanche-danger-scale/). Changing a number changes the example shown on that card. The site has no forecast feed. The help and avalanche details explain that the ratings are made up. A live version would need a regional source, validity date, attribution and handling for missing or expired forecasts.

## Region maps

The heart marks the general setting of each imagined tour. The maps show real terrain without a route or trailhead. The altitude figures belong to the game and are independent of the height of the ground at the pin.

Each [map](docs/assets/maps) covers an 80 km square, north up. The static site serves the relief and draws the labels locally. Only the optional OpenStreetMap link opens an external map.

To add a map or change its centre, install [sharp](https://sharp.pixelplumbing.com/) with `npm install --no-save sharp` and run `node tools/render-maps.cjs jungfrau` with the relevant ID. Omit the ID to regenerate every map. The renderer caches elevation tiles in the system temporary directory or the folder specified by `SKINDER_DEM`. Editing the place names or altitude fields needs no rebuild.

Relief produced using [Copernicus WorldDEM-90](https://registry.opendata.aws/copernicus-dem/) © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The renderer converts surface heights into shaded relief with locally scaled colours.

Place labels were selected and rounded from [GeoNames](https://www.geonames.org/export/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with additional landmarks including [Pyramid Peak](https://en.wikipedia.org/wiki/Pyramid_Peak_%28El_Dorado_County%2C_California%29), [Rogers Pass](https://apps.gov.bc.ca/pub/bcgnws/names/24081.html), [Mount Sir Donald](https://en.wikipedia.org/wiki/Mount_Sir_Donald), [Haugastøl](https://en.wikipedia.org/wiki/Haugast%C3%B8l_Station), [Hofsós](https://en.wikipedia.org/wiki/Hofs%C3%B3s), [Marble](https://edits.nationalmap.gov/apps/gaz-domestic/public/summary/175531), [Eklutna Glacier](https://mapcarta.com/24068670) and [Lake George](https://en.wikipedia.org/wiki/Knik_Glacier).

## Running and testing

The site is static HTML, CSS and JavaScript. GitHub Pages publishes the [docs](docs) directory of `main`. No build is needed. Serve the directory over HTTP so that browsers can load the modules and catalogue.

With Node.js 20 or newer, run `node tests/server.cjs` and open [the local site](http://127.0.0.1:8080/Tour-Skiing/).

Run `node --test tests/round.test.js` for the data, map, gallery, swipe and matching tests. These checks cover all 1,024 possible rounds of ten decisions.

The browser suite is optional. It runs in WebKit and Firefox and saves screenshots under `test-results/`.

```sh
npm install
npx playwright install webkit firefox
npm run test:browser
```

## Artwork

The [90 gallery images](docs/assets/tours) are AI-generated illustrations of imagined tours. [Artwork notes](ARTWORK.md) include the prompt set. The site serves DM Sans locally under the [SIL Open Font License](docs/assets/fonts/OFL.txt).
