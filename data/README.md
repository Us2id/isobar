# The world map

The site opens with these files, so the first view needs no map server. `npm run build-world` makes them from the tiles of [OpenFreeMap](https://openfreemap.org/) and [VersaTiles](https://versatiles.org/), keeping only what the map draws. Coastlines and borders hardly change, so running it once a year is plenty.

| File | What it holds |
|---|---|
| `world.gz` | Map zooms 0 to 2: water, ice shelves and country borders of the whole world |
| `world-3-*.gz`, `world-4-*.gz` | Zooms 3 and 4 in blocks of 16 tiles, with state borders and, at zoom 4, rivers |
| `borders.gz` | Borders for zooms 5 to 10 around places where the site draws them from lines of its own, kept in `tools/own-borders.json` |
| `names.json` | Continents, countries, states and larger cities, as `[kind, name, longitude, latitude, rank, 2 if a national capital]` |

A `.gz` file is a list of where each tile starts and ends, followed by the tiles, which are ordinary vector tiles. `js/base-tiles.js` reads it.

Contains information from [OpenStreetMap](https://www.openstreetmap.org/copyright), which is made available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/) (ODbL), and from [Natural Earth](https://www.naturalearthdata.com/), which is public domain. The lines in `tools/own-borders.json` come from OpenStreetMap too. All of these files are available under the ODbL as well. The tiles follow the [OpenMapTiles](https://www.openmaptiles.org/) schema. Keep the credits shown on the map.
