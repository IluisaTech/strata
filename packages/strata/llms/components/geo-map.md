# GeoMap

> Places and areas on a map, reached by keyboard and screen reader through Find and a summary of the view.

Import: `import { GeoMap } from '@iluisa/strata/kit/map';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Setup, three parts (development logs each one missing): import @iluisa/strata/css/geomap.css once; pass workerUrl (with Vite, import workerUrl from maplibre-gl/dist/maplibre-gl-worker.mjs?url); and choose a basemap, worldBasemap(url) or "none". Without the worker or the sheet the map is a blank box.
- When where something is matters: sites by state, incidents by region, routes between places.
- For areas you hold as shapes (US counties, sales territories) with values in a table of your own: kind "areas" joins them by id, and a county with no row says "No data".
- Import it from @iluisa/strata/kit/map; the map engine loads only when a map is shown.
- Name every feature with its facts; the name is its button on the map and what Find matches.
- The world basemap ships with the package: import @iluisa/strata/assets/basemap-world.pmtiles?url and pass basemap={worldBasemap(url)}; your bundler serves it from your origin. basemap="none" needs nothing served.
- No table on screen: Find reaches any feature and says its values, and a hidden summary says what is in view. For a list beside the map, compose a DataTable with selectedKey.

## Use something else when
- For a value over time. → `LineChart` ([card](line-chart.md))
- When place adds nothing; a table reads faster. → `DataTable` ([card](data-table.md))

## It replaces
- a map library with a hosted tile service: it sends every viewer's position to someone else and reads only by mouse; GeoMap stays on your origin and lists every feature.

## Variants
- `layout (the frame's regions)`: Above the frame, only the title row (the title, and the app's ⋯ when it passes `actions`); everything else is on the map, as Google Maps, Apple Maps and flightradar24 do. Left column (`dock`), top to bottom: the search (`find`), Follow (while no card is open), the time control, the data's state (`status`: loading bar, error, zoom, stale), the chosen feature's `card`; at its foot (`dock-foot`) the "N features in view" note and the Layers panel (`key`). Top right: Full screen. Bottom right: the controls (`column`), with the credits (`attribution`) in the corner under them. The left column is one flex column up to the frame's middle less half a pan, so its parts never collide (the card scrolls first); on a map under 32rem wide the card is a sheet at its bottom. On a tile under 12rem high, the search is a button, the Layers panel is folded and only Full screen stays on the right. Each overlay turns off by its prop (`search={false}`, `layersPanel={false}`, `contextMenu={false}`, `renderSelected={false}`), so a simple sites map stays a title and a map.
- `Layers (the key and the switches)`: The bottom-left panel is both the key and the visibility controls, as Google Maps' and Felt's layer panels are. With two or more layers it is "Layers": a row per layer with a checkbox (shown or hidden), its name and its count in view, and its key under it while shown. With one layer it is "Key", the key alone (no checkbox to hide the only thing on the map). A hidden layer is not drawn, not in Find (Find says "Not searching hidden Flights"), not in the summary and not under a click. Uncontrolled by default (`defaultHiddenLayers`); controlled with `hiddenLayers` and `onLayersChange` (without `onLayersChange`, a controlled map shows no checkboxes). Under a layer's row its keys do not repeat its name ("Heading", "Altitude"). It folds to its button: open at first on a map 32rem wide and 36rem tall or larger, folded on a smaller one (`defaultLayersOpen` decides instead), and the person's choice holds. While a card is open the panel folds (they share the left column) and comes back as it was when the card closes; opened during the card, it stays open until then. It gives way before the card and scrolls inside itself, with a shadow at the edge that has more. `layersPanel={false}` leaves it out.
- `contextMenu / contextActions`: A right-click (a long press on touch; Shift+F10 or the context-menu key on the map surface, at its centre) opens a kit `ContextMenu` headed by the point ("45.500° N, 6.123° E", with "2 here · " first when there are features under it): first what is under the pointer, nearest first (each opens its card; a moving point has "Follow X" beside it, or Details and Follow in a submenu when there are several; eight at most, then "Zoom in here (N more)"), then the app's own rows (`contextActions({ lngLat, features })`) as their own group, then the map's: Centre here, Zoom in here, Zoom out, Copy coordinates ("lat, lng" to 5 places, then "Copied …" is said), Layers › (a checked row per layer, as in the panel), Reset view (north up, flat, fitted to the layers). `contextMenu={false}` leaves the browser's own menu.
- `kind: "points"`: Places as markers. `points` picks the drawing: `"auto"` (the default) chooses by how many are in view (markers to 120, small dots to 600, count bubbles to 5000, then density), with slack so panning along a line never flickers; `"icon"`, `"dot"`, `"cluster"` or `"density"` fixes one (`cluster: true` is `"cluster"`). Markers are named beside them where the names do not overlap. `color={{ value, label, domain, format }}` shades them in five steps of the kit sequential ramp, with a key, and said when chosen; `size` makes them graduated (area follows the value); `state` takes a kit status state for the tone, and a place not reporting or unknown is a hollow ring.
- `kind: "choropleth"`: Areas filled by class, quantile, equal or explicit breaks, 2 to 6 classes; each class has a pattern as well as a fill.
- `kind: "areas" (shapes and rows joined by id)`: Areas you hold as shapes (counties, states, sales territories, catchments) with values from rows you hold apart, joined by id, as Mapbox and MapLibre choropleths join on feature-state and Datawrapper and Flourish join a table to a shape set by a key column. `shapes` is GeoJSON (`{ geojson, id(feature), name(feature) }`) or a PMTiles archive on this origin (`{ pmtiles, sourceLayer, idProperty, index }`, where `index` lists every shape's `{ id, name, at, search? }`, so Find, the buttons and the counts work for shapes not yet loaded). `data` and `rowId(row)` give the rows; `value(row, step)` the number (follows `time`); `classes`, `scale`, `format` as for a choropleth. A shape with no row draws as "No data" (a hatch of its own, never the lowest class); a row with no shape is counted in the key ("3 rows match no area") and in the description, never dropped. A new value or step writes only the changed areas' classes (feature-state): the shapes are never sent again. Without `value` the layer is outlines only (state lines over counties); later layers draw over earlier ones. `minZoom`/`maxZoom` nest levels: states below zoom 4.5, counties above. The pointer over an area outlines it; a click chooses it and opens its card (its name, value and class, or "No data"); Find reaches it by name or `search` words. `fixtures/make-us-areas.mjs` builds the US counties and states (Census 2024, 1:20m, public domain) as a 1 MB archive plus a 160 KB index.
- `kind: "lines"`: Routes, links, pipes. `category` (at most four) gives each its own dash as well as colour; `value` sets the width. A chosen line is said with its length in km.
- `kind: "heatmap"`: The density of many points as lightness, not hue; zoomed in (zoom 8 and closer) the points are drawn and named. `weight` sets how much a point counts.
- `kind: "extrusion"`: Areas raised by a value, patterned by class on every face; the map tilts 45° and rotation stays off. Use only when height adds something a choropleth does not.
- `time={{ steps, mode }}`: A slider and Play over named steps; `at(row)` (points, heatmap, lines) or `value(feature, step)` (areas) read the step. Area classes are made over every step, so a class means the same as the slider moves.
- `track / time (the time bar)`: Where something was at a given moment. A points layer with `track(row)` (its samples, `{ t, lng, lat, alt? }`, any order) is a recorded track; with `time(row)` each row is an event at that moment. Either shows the time bar along the bottom of the frame by itself (`timeline={false}` leaves it out): Play or Pause, the speed (1× to 3600×; it starts at the slowest that plays the span in two minutes, as Kepler.gl fits playback to the data), step back and forward (about a 120th of the span), the track with a histogram of how much is recorded along it (hover previews the time there), the time with its zone, Live or Back to live when the data reaches the last two minutes, and the kit `TimeRangePicker` (with `onTimeRangeChange`). Between samples a point is placed on a straight line for legs up to 100 km and on the great circle for longer ones, heading along its leg (Cesium's `SampledPositionProperty` interpolates the same way). Before its first sample a track is not drawn (Cesium leaves a sampled position undefined outside its samples; flightradar24 playback shows only what was reporting); after its last it holds there, and once the gap allowance passes it stays dimmed where it was last seen, so the end of a record still shows where everything ended (tar1090 and flightradar24 grey a position that has stopped reporting). A gap longer than `trackGapMs` (default four times the usual interval, at least a minute) holds the last sample, dimmed, as tar1090 greys a position it has stopped hearing; the card says "Position uncertain" and when the samples stop and start. Events show from their moment for `timeWindow` (default a twelfth of the span, at least a minute), fading to 35% with age. The chosen track's card says "Estimated at 14:32:05 UTC" between samples (or "Recorded at", "Last sample at", "Last seen at", "Not recording yet: first sample at …") with its position, altitude, heading and the samples either side. `trailLength` (ms) draws every track's path up to the time; by default only the chosen and followed tracks draw theirs, and `null` draws the whole past.
- `timeAt / onTimeAtChange (the moment)`: The moment is `timeAt` (ms, or `null` for live), not `time`, which is already the stepped slider's prop; the deviation keeps both. Uncontrolled it opens at the end of the data, or live when the data reaches now (`defaultTimeAt` sets another start). `onTimeAtChange` is called when a moment is chosen (a drag ends, a step, a key, Pause, Back to live as `null`), never per frame of Play or a drag, so a controlled app does not fight the bar. `timeRange` / `onTimeRangeChange` set the bar's span with the kit `TimeRange` (Grafana-style: relative like "Last 6 hours" or absolute); `timeZone` (default the browser's) is the zone every time is shown in. To keep the moment in the address bar, bind it with `useUrlState`: `const [t, setT] = useUrlState('t', url.string, '')`, then `timeAt={t ? Date.parse(t) : null}` and `onTimeAtChange={(v) => setT(v === null ? '' : new Date(v).toISOString())}`; a shared link opens at the same moment.
- `basemap="none"`: No tiles: the layers on a plain surface. Works offline and needs nothing served.
- `basemap={worldBasemap(worldUrl)}`: The world basemap that ships with the package: land, lakes and country borders from Natural Earth (public domain), z0–5, about 0.6 MB, no labels. `import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url'`; your bundler serves it from your origin, and the map credits Natural Earth.
- `basemap={{ pmtiles: url }}`: A PMTiles archive on this origin (an object in your own store), read with range requests; vector with earth, water, roads and boundaries layers, or `type: "raster"`.
- `source={{ load, subscribe, refreshMs }}`: Live data for the view: `load({ bbox, zoom, signal })` answers for what is shown (a newer view aborts an older one), `subscribe` pushes upserts and removals, `refreshMs` polls, `tiled` caches by tile. Find and the summary read the same rows. Over the map: a bar while a load takes more than 300 ms, "{label} could not load" with Retry (the last rows kept), "Zoom in to see {label}" outside `minZoom`/`maxZoom` (a button that zooms), and "no update since" once `staleAfterMs` passes.
- `source={{ search, locate }}`: Find across everything the source holds, not only what is loaded for the view: `search(query, { signal })` returns hits (`{ key, label, detail?, position? }`), asked 250 ms after typing stops and cancelled by the next query. Find lists the loaded matches at once, then the hits not already among them, each marked "in view" or "elsewhere", with "Searching all Flights…" while it waits and a line when it fails (the loaded matches stay). Choosing a hit elsewhere moves the map to its `position` (or asks `locate(key)`), chooses it once the view loads it, and says it; a view that loads without it says it was not found. Without `search`, Find says "Searching what's loaded".
- `renderSelected`: The chosen feature's card, docked at the top left under the data's chips (a sheet at the bottom of a narrow map), never a popup over the point: `renderSelected(feature, { close, follow, isFollowing })` draws the app's own content (the feature has `name`, `layerLabel`, the layer's own `row` and its `facts`); the kit adds the frame and Close. Without it, the kit's card shows the name, the layer, the values one per line and Follow; `false` shows none. It sits under the search in the left column, so search, result and card read as one panel. The chosen point is ringed and named over everything in every drawing, taken out of its bubble.
- `motion={{ heading, speed, at }}`: Moving points (aircraft, vessels, vehicles): an arrow on the heading, carried on between fixes for at most twice `refreshMs` (10 s at most), eased 500 ms to each new fix, then held and dimmed. 30 redraws a second, 10 when frames cost too much, then fix to fix. `trail` keeps the last N positions or a time window; `altitude` raises the point (tilt to see it) with a stem.
- `kind: "links"`: Connections between the points of another layer (`of`), by key: drawn on the great circle (across the date line), raised into an arc with `height`, as wide as `weight`, with a kit status `state` for the tone and the dash. A link whose end is missing is counted as "not drawn" in the description, and said as "not on the map" when chosen.
- `kind: "tiles"`: Raster or vector `{z}/{x}/{y}` or PMTiles you already serve, from this origin, as an overlay; imagery has no features to find, so `label` says what it shows and `attribution` is credited.
- `followId / onFollowChange`: Keep one moving point in the middle, drawn over every layer at full strength while the rest step back; a follow or a Find pick lands at zoom 6 at most as close as the basemap draws (a closer zoom the person chose is kept), never on overzoomed sea. The card carries Follow for the chosen moving point (choose it on the map or with Find; `actions.follow` in an app's own card); with the card put away, a chip under the search reads "Follow X", and "Following X ×" while following (a press stops it). A drag, an arrow key, a pan button or Escape ends it.
- `view3d / projection`: `view3d` adds the 3D toggle (0 ↔ 50°) and a compass above the zoom column (a click resets north and tilt; a drag turns and tilts; Turn left and right, 15°, beside it), and Shift with the arrows; `{ pitch, bearing, maxPitch }` (max 60 by default) sets the start. `projection="globe"` draws the globe, `"auto"` the globe zoomed out and flat zoomed in.
- `search (Find)`: A search field at the top left of the map, on by default (a magnifier, "Search"; results drop under it inside the frame, over the card, and close once one is picked). It matches every layer's `name` and the layer's `search(row)` words (a callsign, a registration, a code), whole words first, at most 50 results, each with its layer and where it is first ("Flights, elsewhere · Lisbon to Paris"). "/" in the map goes to it. A pick chooses the feature, moves the map to it (zoom 6 at least) and, for a moving point, offers Follow, and says the feature with its values. `search={false}` leaves it out.
- `actions`: The app's own actions, in a ⋯ menu at the end of the head ("<title>: more"); without them there is no menu. For a download, `geoMapCsv(layers, time?)` gives every layer's rows as one CSV (Layer, Name, On the map, then each value; a cell a spreadsheet would run as a formula is defused).
- `a list beside the map`: When the list is a task in its own right, compose a `DataTable` with `selectedKey`/`onRowClick` beside the map and pass the same key as `selected={{ layer, key }}` (the side-list example). The map itself never shows a table.
- `a click in a dense view`: A click or tap chooses the feature drawn within 12 px of it (moving points where they are drawn now), at any density, with no clustering. With several there, a menu headed "3 here" on screen (named "3 here: BAW12, DLH4, …") lists them nearest first (12 at most, then "Zoom in here"), opening just beside the click (marked while it is open) and inside the map's frame.

## States
- playing (Pause shown, stops at the last step)
- time step with nothing in it (the map says nothing in view)
- too many line categories (fails closed)
- loading (busy surface)
- empty (`emptyMessage`)
- failed data (`error`, Retry)
- map could not be drawn (Retry; Find still chooses)
- refused off-origin source
- layer without a name (fails closed)
- source loading (a bar after 300 ms)
- source failed (chip with Retry, last rows kept)
- out of the zoom range (chip that zooms)
- stale (no update since T)
- following (Following pressed, said)
- finding (results as options, in view then elsewhere; a pick is said with its values)
- searching the source (Searching all X…; a failed search says so)
- a pick elsewhere on its way (the card says Finding X…)
- a pick elsewhere not found (a chip with Dismiss)
- chosen (ring, name and the card)
- card put away (Escape or Close; a new choice brings it back)
- several under a click (a menu lists them)
- tilted or turned (the compass needle turns and leans; 3D pressed)
- pointer over the map or focus in it (the pans and turns shown)
- full screen (the figure covers the window; Exit full screen)
- moving at 30, 10 or fix to fix (`data-geomap-motion-rate`)
- points as markers, dots, count bubbles or density
- map
- with the app's actions (⋯ at the end of the head)
- Layers open or folded (folded at first on a map under 32rem by 36rem, or by `defaultLayersOpen`; folded while a card is open; the person's choice holds)
- search folded to a button (a map under 24rem wide or 12rem high)
- a layer hidden (unchecked in Layers; not drawn, not found)
- right-click menu (on a feature, on empty map)
- time bar at the end of recorded data
- time bar live (Live chip; Back to live after a move)
- time bar playing (Pause shown, the slider's value held)
- a track between samples (the card says Estimated)
- a track in a long gap (dimmed; Position uncertain)
- a track before its first sample (not drawn; the card says Not recording yet)
- a track past its last sample (dimmed where last seen)

## Do
- Give every layer a `name` that states the facts ("Ashford: 3 open incidents").
- Set up all three parts before the first map: `import '@iluisa/strata/css/geomap.css'` once, `workerUrl` (with Vite, `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'`), and an explicit `basemap` (`worldBasemap(url)` or `"none"`). Development logs each one that is missing.
- Serve the basemap archive and the engine worker from your own origin.
- Compose a side list with `DataTable` when the list is a main task of the page; put a download in `actions` with `geoMapCsv`.
- Leave `points` on `"auto"` unless the drawing must not change with the count.
- Pass places without coordinates too; they are listed, not dropped.
- Give a moving layer `at` (the fix time) and `refreshMs`, so the cap matches how often fixes really come.
- Key links by the points layer's `rowKey`, never by name.
- Join areas by a stable code (FIPS, ISO, your own id), never by name; give a tiled areas layer its `index` so Find and the key cover every shape.
- Give `search` the codes people type (callsign, registration, asset tag) when the name is a sentence.
- Give a source `search` (and `locate`) when it loads only the view, so Find answers the same whatever is loaded.
- Keep a custom card short (four or five values); put the rest behind a link to the feature's own page.
- Give a recorded layer `track` (or an event layer `time`) and let the bar appear; bind `timeAt` to the URL when a moment is worth sharing.
- Set `trackGapMs` when your samples come at a known rate, so a missed report shows as uncertain at the right point.

## Don't
- Point it at a third-party tile host; it refuses, by design.
- Exaggerate altitude with `altitudeScale` without saying so in the title or a note ("heights ×20").
- Encode a class in colour alone; the patterns, dashes, lightness and ring are the second channel and stay on.
- Start Play by itself; it runs only when someone presses it.
- Call a position between samples recorded; the card says Estimated, and a gap says uncertain.
- Start following by itself; only the Follow button starts it.
- Turn on every overlay for a handful of sites; a short list of places reads best as a title and a map (`search={false}`, `contextMenu={false}`).
- Tilt for decoration; raise only what has a real height (altitude, an arc for a route).
- Use it for a region picker or a fleet overview; `WorldMap` is lighter and offline.
- Send the area shapes again for a new value; pass the same `shapes` and let the values move (a new geometry object reloads the source).

## Accessibility
- A `<figure>` named by its title, described by a sentence generated from the layers.
- A feature button never sits under the frame's own controls (the search, the card, the key, the controls, the time bar): a point whose 24px target would overlap one is still drawn and counted, and gets its button when the map moves it clear (WCAG 2.5.8). The chosen and followed keep theirs.
- On a feature button (a point, a line, an area), the arrow keys walk to the nearest button that way (ahead of it, at most twice as far across as along, nearer the line first; none that way, focus stays); Enter or Space chooses it. With a modifier the arrows are the map's.
- The map surface is one Tab stop: arrow keys move, plus and minus zoom; with `view3d`, Shift with Left and Right turns 15°, with Up and Down tilts. Without it, rotation is off and pitch is fixed (flat, or 45° with an extrusion).
- Tab order, matching the regions: the head (⋯), then the left column (the search, Follow, the time control, the data's chips, the card, the Layers button, the layer checkboxes and the keys), then the map surface, the feature buttons, the controls and Full screen. "/" from anywhere in the map (not while typing in a field) goes to the search.
- The Layers panel is a region named "<title>: layers" (with one layer, "<title>: key"): its button (`aria-expanded`, `aria-controls`), then a list named "<title>: layers" with one native checkbox per layer, labelled by the layer's name and count; a switch is said ("Flights hidden."). Each layer's key under its row is a real list named "<layer>: key".
- The right-click menu opens from the keyboard with Shift+F10 or the context-menu key on the map surface (at its centre); focus goes to its first row, arrows move, → opens Layers or a feature's submenu and ← closes it, Enter picks, Escape closes; focus goes back to the surface. Copy coordinates says what it copied, or that it could not.
- The key, with one layer, is a region named "<title>: key" with a Key button (`aria-expanded`, `aria-controls`) and each layer's key as a real list named "<layer>: key", with words and counts; the rows with no location are listed in it.
- The controls follow the feature buttons, for anyone who cannot drag (WCAG 2.5.7): a slim column at the bottom right (Zoom to fit, Zoom in, Zoom out; with `view3d`, above them the 3D toggle with `aria-pressed` and the compass, "Reset north and tilt", which says how far the map is turned, with Turn left and right beside it), Pan north, west, east and south (a third of the frame) at the middle of each edge, and Full screen at the top right. The pans show only while the pointer is on one or keyboard focus reaches it, and the turns with the compass (always on a touch screen); hidden, they still take focus, and focus shows them. A tile under 12rem high keeps only Full screen, which opens the map with every control. Every drag has a single-pointer route: the pans and zoom for moving, the turns and 3D for the compass drag. Escape on any control returns to the surface.
- The time slider is `role="slider"` with the step in words; arrows, Page Up and Down, Home and End. Play is a toggle (`aria-pressed`), one step a second, stopping at the end; moving the slider pauses it. Reduced motion changes the map without fading.
- The buttons and the names beside markers move with the map on every frame of a drag, zoom, turn, tilt or ease (not only when it settles).
- Up to 50 features in view are buttons over the canvas, named by `name`, in name order, with `aria-pressed` when chosen; a cluster button shows its count and zooms in. Escape returns to the surface. Above 50, the map says how many are in view and to zoom in or search; names drawn beside markers are `aria-hidden` (the buttons carry them).
- The surface is described by the generated sentence and a hidden summary of what is in view ("In view: Flights 212, Airports 14. Nearest the centre: DLH4, BAW12, …", five names at most), kept current. While focus is in the map, a polite live region says the summary again a second after the map settles, when the count or the nearest names change (only the count while following); a page of maps stays quiet on load. A second one says a source's state as it changes, "Following X" / "Stopped following X", and a chosen feature with its values ("DLH4 chosen: Flights. Heading 357°, speed 252 m/s."), once per choice, from the map, Find or the chooser.
- Follow (`aria-pressed`) is in the card while it is open, and a chip under the search otherwise; any pan (drag, arrow, pan button) or Escape ends following.
- Find is a `search` landmark named "Find in <title>" holding a combobox: the field keeps focus, the results are a listbox (open only once something is typed), ArrowUp and ArrowDown move the active option (`aria-activedescendant`), Enter picks; Escape closes the list, then clears the text, then goes back to the map. The number of results is said with the note. A pick says "X chosen" with the layer and the values ("X shown" without `onSelect`). On a small map it is a "Find in <title>" button that opens the field.
- Too many features for buttons: Find is the keyboard's and the screen reader's route to each one, located or not.
- The card is a region named "<name>: details", after the search and the data's chips in the reading order. A choice made from the keyboard (Find, a feature button, the chooser) moves focus into it; a pointer's leaves focus where it was. Escape in it, or its Close button ("Close <name> details"), puts it away and focus goes to the map surface; the feature stays chosen. It never covers the controls: the west pan moves beside it.
- Find sublabels say where each hit is ("Flights, in view", "Flights, elsewhere", "no location"); the line at the end of the list (what is searched, or that the search failed) is said with the number of matches.
- The click chooser is a kit `ContextMenu` with "N here" as a visible heading, named by the count and the first names; focus goes to its first row, arrows move, Enter picks, Escape closes; focus goes back to the map surface either way.
- The time bar is a group named "<title>: timeline" along the bottom of the frame, after the map's controls in the Tab order: Play (`aria-pressed`), the speed (a kit `Menu`), Back and Forward (named with their step, "Back 30 seconds"), the track, Back to live, then the range picker. The track is `role="slider"` named "<title>: time" with the time, date and zone in words as its value (", live" when following now). Keys on it: Left / Down and Right / Up one step, Page Down / Page Up a large step (about a 12th of the span), Home the start, End the end (live when the data reaches now), Space Play or Pause. While Play runs the slider's value is held and nothing is said per frame; Pause says "Paused at <time>". With reduced motion Play moves a step a second, with no gliding. The map's description starts with "Live." or "At <time>.".
- Reduced motion: moving points jump from fix to fix (no carrying on, no easing), the loading bar is still, Follow jumps.
- Area classes carry a pattern as well as a fill (extrusions on every face), line categories a dash, heat is lightness, and no signal is a hollow ring; the key draws each with words and counts.
- No table on screen, and no menu of the kit's own. With `actions`, the ⋯ ("<title>: more") is a kit `Menu`: Enter, Space or Down opens it, arrows move, Enter picks, Escape closes.
- Full screen: the figure covers the window (Find, menus and the chooser still open over it) and the page goes full screen where the browser allows; Escape or "Exit full screen" ends it.
- A click on density (nothing there to choose) zooms in two levels toward it, up to the zoom cap.
- Reduced motion jumps instead of easing; forced colours regenerate the style from system colours.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| GeoMap | `title` (required) | `string` |  | The map's name: its caption, and its accessible name. |
| GeoMap | `layers` (required) | `GeoMapLayer[]` |  | The layers, lowest first. Every layer has a `name` for its features. |
| GeoMap | `hideTitle` | `boolean` | `false` | Keep the title for assistive technology only (a panel header already shows it). |
| GeoMap | `as` | `'h2' \| 'h3' \| 'h4'` | `'h3'` | The heading level of the title. |
| GeoMap | `basemap` | `Basemap` |  | Choose one; left out, it is `none` and development says so. `none`: no tiles, the layers on a plain surface; works offline. `worldBasemap(url)`: the world archive in the package (`import url from '@iluisa/strata/assets/basemap-world.pmtiles?url'`). `{ pmtiles: url }`: a PMTiles archive served from this origin (vector, with `earth`, `water`, `roads` and `boundaries` layers; or `type: 'raster'`). |
| GeoMap | `view` | `GeoMapView` |  | Where the map opens: fitted to the layers (default) or a centre and zoom. |
| GeoMap | `actions` | `MenuEntry[]` |  | The app's own actions (say, "Download CSV" with `geoMapCsv`): a ⋯ menu at the end of the head, named "<title>: more". Without them there is no menu. |
| GeoMap | `selected` | `GeoMapSelection \| null` | `null` | The feature chosen, on the map, from Find or from the click chooser. |
| GeoMap | `onSelect` | `((s: GeoMapSelection) => void)` |  | Choosing a feature. Without it features still have names but choose nothing. |
| GeoMap | `loading` | `boolean` | `false` | The layers' data is still coming. |
| GeoMap | `error` | `unknown` |  | The layers' data could not be read: the thrown value. |
| GeoMap | `onRetry` | `(() => void)` |  |  |
| GeoMap | `emptyMessage` | `string` |  | What to say when no layer has a feature. |
| GeoMap | `height` | `string` | `'24rem'` | The map's height (a CSS length). Default `24rem`. |
| GeoMap | `workerUrl` | `string` |  | The engine's worker, served from this origin (with Vite: `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'`). Without it the engine looks beside its own module, which most bundlers do not serve (a blank map); development logs an error. |
| GeoMap | `time` | `GeoMapTime` |  | A time slider: the layers' `at(row)` (points, heatmap, lines) or `value(feature, step)` (areas) are read at the step shown. |
| GeoMap | `followId` | `string \| number \| null` | `null` | Keep this point (a points layer's row key) in the centre as it moves. Controlled: the map calls `onFollowChange(null)` when the user pans or presses Escape, and `onFollowChange(key)` from its Follow buttons. |
| GeoMap | `onFollowChange` | `((key: string \| null) => void)` |  |  |
| GeoMap | `view3d` | `boolean \| View3d` |  | Tilt and turn: `true`, or the tilt and turn it opens at and the most tilt (default 60°). On by itself for raised links, points with altitude and extrusions. |
| GeoMap | `projection` | `'auto' \| 'flat' \| 'globe'` | `'flat'` | `flat` (default), `globe`, or `auto`: a globe below zoom 3, flat closer in. |
| GeoMap | `search` | `boolean` | `true` | The Find box in the head (on by default): names and each layer's `search` words. `false` leaves it out. |
| GeoMap | `renderSelected` | `false \| ((feature: GeoMapChosen, actions: GeoMapCardActions) => ReactNode)` |  | The chosen feature's card, docked at the map's top left (a sheet at the bottom of a narrow map): the app's own content, with the kit's frame, Close and Escape. Without it the kit's card shows the name, the values and Follow; `false` shows no card (the ring and the said values stay). |
| GeoMap | `hiddenLayers` | `readonly string[]` |  | The layers hidden (controlled), by id: not drawn, not in Find, not in the summary or the click chooser. With `onLayersChange` the Layers panel and the right-click menu switch them. |
| GeoMap | `defaultHiddenLayers` | `readonly string[]` |  | The layers hidden at first (uncontrolled). |
| GeoMap | `onLayersChange` | `((hidden: string[]) => void)` |  |  |
| GeoMap | `layersPanel` | `boolean` | `true` | The Layers panel (the key, and a checkbox per layer when there are two or more) at the bottom left; `false` leaves it out. |
| GeoMap | `defaultLayersOpen` | `boolean` |  | The Layers panel open at first. Default: open on a map 32rem wide and 36rem tall or larger, folded on a smaller one. While a card is open the panel folds, and comes back when the card closes. |
| GeoMap | `contextMenu` | `boolean` | `true` | The right-click menu (also a long press, Shift+F10 or the context-menu key on the map); `false` leaves the browser's own. |
| GeoMap | `contextActions` | `((at: GeoMapContextAt) => MenuEntry[])` |  | The app's own rows for the right-click menu at a point, drawn as their own group above the map's. |
| GeoMap | `timeAt` | `number \| null` |  | Recorded tracks and point events (a layer's `track` or `time`): the moment shown, ms since the epoch; `null` is live (now, when the data reaches it), else the end of the data. Controlled with `onTimeAtChange`. Named `timeAt` because `time` is the stepped slider. |
| GeoMap | `defaultTimeAt` | `number \| null` |  | The moment shown at first (uncontrolled). Default: the end of the data, live when it reaches now. |
| GeoMap | `onTimeAtChange` | `((t: number \| null) => void)` |  | A moment chosen on the time bar (a drag ends, a step, a key, Pause, Back to live as `null`); not called every frame while it plays. Bind it to the URL (`useUrlState`) so a link opens at the same moment. |
| GeoMap | `timeRange` | `TimeRange` |  | The span the time bar shows (relative or ISO ends, as `TimeRangePicker` keeps them). Default: the data's extent. |
| GeoMap | `onTimeRangeChange` | `((range: TimeRange) => void)` |  | A new span from the bar's range picker. With `timeRange` controlled; without it the bar keeps its own. |
| GeoMap | `timeline` | `boolean` | `true` | The time bar, shown by itself when a layer has `track` or `time`; `false` leaves it out (the layers are drawn at `timeAt`). |
| GeoMap | `timeWindow` | `number` |  | Point events show for this long after their time, fading (ms). Default: a twelfth of the data's span, at least a minute. |
| GeoMap | `trailLength` | `number \| null` | `0` | How much of each track's past is drawn behind it (ms); `null` all of it. Default 0: only the chosen and followed tracks show theirs. |
| GeoMap | `timeZone` | `TimeZoneChoice` | `'browser'` | The zone the time bar reads and shows times in: `'browser'` (default), `'UTC'` or an IANA id. |
| GeoMap | `className` | `string` | `''` |  |

## Example

The code the site runs on its GeoMap page (`#/geo-map`), which has 8 more.

```tsx
import { GeoMap, worldBasemap, type GeoMapPoint } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';

const SITES: GeoMapPoint[] = [
  { id: 's1', name: 'Lisbon', lat: 38.72, lon: -9.14, state: 'healthy' },
  { id: 's2', name: 'Madrid', lat: 40.42, lon: -3.7, state: 'healthy' },
  { id: 's3', name: 'Paris', lat: 48.86, lon: 2.35, state: 'degraded' },
  { id: 's4', name: 'Frankfurt', lat: 50.11, lon: 8.68, state: 'healthy' },
  { id: 's5', name: 'Warsaw', lat: 52.23, lon: 21.01, state: 'failed' },
  { id: 's6', name: 'Edge box 7', lat: null, lon: null, state: 'unknown' },
];
const WORDS: Record<string, string> = { healthy: 'healthy', degraded: 'degraded', failed: 'down', unknown: 'not reporting' };

export default function SitesByState() {
  return (
    <GeoMap
      title="Sites"
      basemap={worldBasemap(worldUrl)}
      workerUrl={workerUrl}
      height="20rem"
      // Five places: a title and a map. No search box (the names are on the map); the key holds the one with no location.
      search={false}
      layers={[
        {
          id: 'sites',
          kind: 'points',
          label: 'Sites',
          data: SITES,
          name: (s) => `${s.name}: ${WORDS[s.state ?? 'unknown']}`,
          state: (s) => s.state,
        },
      ]}
    />
  );
}
```
