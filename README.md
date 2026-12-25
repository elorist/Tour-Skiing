# Skinder

[![Skinder. Love at first descent. A skier climbs a snowy slope in Austria.](docs/assets/preview.jpg)](https://elorist.github.io/Tour-Skiing/)

[Play Skinder](https://elorist.github.io/Tour-Skiing/)

Meet ten ski tours. You might fall for an untouched powder bowl, a hut with excellent strudel or 23.8 km of snow in very flat light.

The [photographs](ARTWORK.md) show real places. **Every tour, measurement and avalanche rating is fictional.** This is a parody. Never plan a trip from these cards. Consult the official local avalanche bulletin.

## Playing

- Swipe or drag right to match, left to pass. The heart and cross do the same thing. Use **→** or **←** on a keyboard.
- The number beside a tour’s name is its maximum slope angle. Tap either side of the image to cycle through three photos, or use the expand button to see them in full. Tap the photographer’s name for the original or the license for reuse terms.
- Scroll the card, swipe up or press **↑** for the bio, views and other details. Use the curved arrow or **Z** to undo.
- Open **Matches** at any time. After ten decisions you get the complete list of right swipes. Open a match to see its profile again, undo the final swipe or play a new round.

A first visit opens on Velvet Ridge. The other nine cards are drawn without replacement from the remaining eleven. Each replay starts on a different scenic tour, then shuffles the rest. The deck and choices are saved in this browser under `skinder:round:v1`. If local storage is unavailable, the current page still works in memory. There are no accounts, trackers or server-side votes.

## Editing the tours

Edit [docs/tours.json](docs/tours.json). Each entry contains the card and the full profile. Keep at least ten unique entries. Keep a tour’s `id` stable so saved rounds continue to work.

| Field | What it controls |
| --- | --- |
| `name`, `location` | Title and region |
| `maxSlope` | Steepest angle in degrees, shown in place of an age |
| `freshSnowCm`, `ascentM`, `views` | Fresh snow in centimetres, elevation gain in metres and a view score out of ten |
| `avalancheTomorrow` | Fictional danger level for tomorrow, an integer from 1 to 5 or `null` for unavailable |
| `distanceKm`, `time`, `aspect` | Route length, duration and orientation |
| `bio`, `snow`, `view`, `prompt`, `answer` | Profile text and dating prompt |
| `photos` | Three photo records in gallery order |

To add a tour, copy an entry and give it a unique lowercase ID. Put three WebP files in [docs/assets/tours](docs/assets/tours) named `id-1.webp`, `id-2.webp` and `id-3.webp`, replacing `id` with that value. The first is the cover. Keep the full composition of each original for the viewer. The site crops it to fit cards and match thumbnails.

Each `photos` record has an `alt` description, a CSS `focus` position (for example `"35% 64%"`), the original file `title`, the photographer’s `author` credit, a `source` link to the Wikimedia Commons file page, the `license` name and its `licenseUrl`. Put the subject near the middle of the card, clear of the text at the bottom. Update [the photo credits](ARTWORK.md) when changing a file. The stable profile IDs are internal keys and can outlast changes to names and locations.

The avalanche display uses the five labels from the [European Avalanche Danger Scale](https://www.avalanches.org/standards/avalanche-danger-scale/). Changing a number changes the example shown on that card. The site has no forecast feed. It deliberately keeps the fictional label visible. A live version would need a regional source, validity date, attribution and handling for missing or expired forecasts.

## Running and testing

The site is static HTML, CSS and JavaScript. GitHub Pages publishes the [docs](docs) directory of `main`. No build is needed. Serve the directory over HTTP so that browsers can load the modules and catalogue.

With Node.js 20 or newer, run `node tests/server.cjs` and open [the local site](http://127.0.0.1:8080/Tour-Skiing/).

Run `node --test tests/round.test.js` for the data, gallery, swipe and matching tests. These checks cover all 1,024 possible rounds of ten decisions.

The optional browser suite checks the galleries, credits, swipe controls and saved rounds in WebKit and Firefox. It saves screenshots under `test-results/`.

```sh
npm install
npx playwright install webkit firefox
npm run test:browser
```

## Credits

The [36 photographs](docs/assets/tours) come from Wikimedia Commons. See the [photo credits](ARTWORK.md) for photographers, source files, licenses and changes, including the cover photograph by Ewald Gabardi. The site serves DM Sans locally under the [SIL Open Font License](docs/assets/fonts/OFL.txt).
