# `<hw:map>`

Renders a sized `<div>` with the `map` Stimulus controller mounted and the center/zoom/markers/url values pre-filled. Wraps [Leaflet](https://leafletjs.com/) — see the [controller docs](../controllers/map.md) for the runtime side.

## Quick example

```blade
{{-- Pin at an address --}}
<hw:map
    :center="[-23.5505, -46.6333]"
    :zoom="12"
    :markers="[[-23.5505, -46.6333, 'São Paulo']]"
    height="400px"
/>

{{-- GeoJSON via endpoint --}}
<hw:map url="/api/locations" height="400px" />

{{-- Subclass swap (custom tiles, handlers, clusters) --}}
<hw:map controller="store-locator" url="/api/stores" />
```

## Props

| Prop                | Type            | Default   | Description                                                                                              |
|---------------------|-----------------|-----------|----------------------------------------------------------------------------------------------------------|
| `center`            | `array\|null`   | `null`    | `[lat, lng]` initial view. Required if `markers` and `url` are both null                                 |
| `zoom`              | `int`           | `13`      | Initial zoom level                                                                                       |
| `markers`           | `array\|null`   | `null`    | Inline markers as `[[lat, lng, label?], ...]`; serialized to JSON and embedded as a data attribute       |
| `url`               | `string\|null`  | `null`    | Endpoint that returns a GeoJSON `FeatureCollection`; fetched on connect                                  |
| `fit`               | `bool\|null`    | `null`    | Fit the view to the data. By default, [auto-fit](#auto-fit) applies when you omit `center`.             |
| `scroll-wheel-zoom` | `bool`          | `true`    | Whether mouse-wheel scrolling controls zoom. Disable with `:scroll-wheel-zoom="false"` for long pages    |
| `height`            | `string`        | `'400px'` | CSS height applied inline                                                                                |
| `width`             | `string\|null`  | `null`    | CSS width applied inline; defaults to `100%` when omitted                                                |
| `class`             | `string`        | `''`      | Merged on the wrapper element                                                                            |
| `controller`        | `string`        | `'map'`   | Stimulus identifier — swap for a subclass (e.g. `controller="store-locator"`)                            |
| `start`             | `string\|null`  | `null`    | `visible` loads the map when it nears the screen. See [Loading near the screen](#loading-near-the-screen) |

**At least one** of `center`, `markers`, or `url` is required. The component throws `InvalidArgumentException` otherwise.

## Inline markers

Marker tuples accept an optional third element used as the popup HTML when present:

```blade
<hw:map :markers="[
    [-23.5505, -46.6333, 'São Paulo'],
    [-22.9068, -43.1729, 'Rio de Janeiro'],
    [-30.0346, -51.2177, 'Porto Alegre'],
]" />
```

Markers without a label render as plain pins with no popup. Note there's no `:center` or `:zoom` here — the component **auto-fits** to show all markers (see "Auto-fit" below).

## GeoJSON URL

For dynamic or larger collections, point `url` at an endpoint that returns a GeoJSON `FeatureCollection`. The controller fetches on connect and renders the response via `L.geoJSON`:

```blade
<hw:map url="/api/locations" height="320px" />
```

```php
// Laravel route
Route::get('/api/locations', function () {
    return [
        'type' => 'FeatureCollection',
        'features' => Location::all()->map(fn ($loc) => [
            'type' => 'Feature',
            'geometry' => ['type' => 'Point', 'coordinates' => [$loc->lng, $loc->lat]],
            'properties' => ['name' => $loc->name],
        ]),
    ];
});
```

The endpoint returns the **complete FeatureCollection**, not just data — server-side filtering keeps the payload small.

## Auto-fit

When you pass `markers` or `url` but **no `center`**, the component automatically frames the map to show everything you provided — Leaflet computes the bounding box of the markers (plus any GeoJSON features once they load) and `fitBounds` the map to it. Padding (20px) and a `maxZoom: 15` cap keep a single-marker case from "zooming until you see the asphalt".

```blade
{{-- Auto-fit: shows all three pins, no manual zoom math --}}
<hw:map :markers="[
    [-23.5505, -46.6333, 'São Paulo'],
    [-22.9068, -43.1729, 'Rio de Janeiro'],
    [-30.0346, -51.2177, 'Porto Alegre'],
]" />
```

When you pass `:center`, the component respects it and skips the auto-fit — you said what you wanted to see. If you want both (a center hint and the auto-fit), override the decision with `:fit="true"`:

```blade
<hw:map :center="[-23.5, -46.6]" :fit="true" :markers="$pins" />
```

To opt out of the auto-fit even when no `:center` is given (rare; usually means you want the default `[0, 0]` center), pass `:fit="false"`.

## Loading near the screen

A map further down the page, such as the location at the end of a listing, does not need Leaflet when the page opens.
With `start="visible"`, the map and its library load when the map is about to scroll into view:

```blade
<hw:map :center="[$property->lat, $property->lng]" :markers="$markers" start="visible" />
```

The map keeps its `height` while it waits, so the page does not move when it appears. It starts once it is within
300px of the screen, through [Start Visible](../controllers/start-visible.md).

## Disabling scroll-wheel zoom

By default the map zooms when the user scrolls with the mouse wheel — convenient inside a dashboard, but it traps page scroll on long content. Pass `:scroll-wheel-zoom="false"` for pages where the map is one section among many:

```blade
<hw:map :center="[0, 0]" :scroll-wheel-zoom="false" height="320px" />
```

## Sizing

```blade
<hw:map :center="[0, 0]" height="500px" width="800px" />
```

Both props become inline `style` declarations. `height` is required (Leaflet won't render in a zero-height container); `width` defaults to `100%`.

## Dark mode

Both official presets theme the map with the rest of the page. Leaflet's zoom, layers, scale and attribution
controls, popups and tooltips use the semantic tokens, so they follow the nearest `data-theme` scope like any other
component.

Raster tiles are images, so tokens cannot recolour them. Inside a dark scope the preset applies a CSS filter to
Leaflet's tile pane that turns the default OpenStreetMap tiles into a dark map. Markers, GeoJSON layers, popups and
controls sit in other panes and keep their own colours. The filter stops at a nested `data-theme="light"` boundary.

Set `--map-tile-filter` to change or drop the filter, for example when a tile provider already serves dark tiles or
when inverted satellite imagery would look wrong:

```blade
<hw:map url="/api/locations" style="--map-tile-filter: none" />
```

```css
[data-slot="map"] { --map-tile-filter: invert(1) hue-rotate(180deg) brightness(0.8); }
```

Leaflet's own stylesheet is imported by the controller and reaches the page without a cascade layer, and unlayered
rules beat layered ones whatever their specificity. The preset therefore keeps its Leaflet control colours unlayered,
and application overrides of those colours must be unlayered too. `--map-tile-filter` and the tile filter itself are
not affected by this.

## OpenStreetMap attribution

By default, `<hw:map>` loads tiles from `https://tile.openstreetmap.org/{z}/{x}/{y}.png` and shows
© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors in the corner of the map.
Keep the credit visible and let the browser send a valid `Referer` header. The
[tile usage policy](https://operations.osmfoundation.org/policies/tiles/) prohibits bulk downloads and prefetching.

Use the public server for development and light traffic. It has no uptime guarantee, and heavy use can be
blocked without notice. For a commercial service or a busy site, choose a provider that supports your traffic
or host your own tiles.

## Controller swap — subclass extensibility

To switch providers, override `tileLayerUrl()` and `tileLayerOptions()` in a subclass. The `url` prop still
points to your GeoJSON data. Setting `attribution` replaces the entire credit, so include every required source.
This example uses [CARTO Voyager](https://carto.com/basemaps/). Replace `YOUR_KEY` with your public basemap key.

```js
// resources/js/controllers/store_locator_controller.js
import MapController from "@hotwire/map_controller.js";

export default class extends MapController {
    tileLayerUrl() {
        return "https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=YOUR_KEY";
    }

    tileLayerOptions() {
        return {
            attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, ' +
                '© <a href="https://carto.com/attribution/">CARTO</a>',
            maxNativeZoom: 18,
            maxZoom: 20,
        };
    }

    afterInit() {
        this.map.on("click", (e) => {
            this.dispatch("pin-drop", { detail: { latlng: e.latlng } });
        });
    }
}
```

Then point the component at it via `controller`:

```blade
<hw:map controller="store-locator" url="/api/stores" height="500px" />
```

## Combining with other behavior

Stack additional controllers on the wrapper via `data-controller`:

```blade
<hw:map
    url="/api/locations"
    height="400px"
    data-controller="lazy-load"
    data-action="resize@window->lazy-load#check"
/>
```

The package merges your `data-controller` with the `map` identifier transparently.

## See also

- [Controller documentation](../controllers/map.md)
- [Leaflet API reference](https://leafletjs.com/reference.html)
- `docs/recipes/maps.md` — patterns for inline markers, GeoJSON endpoints, and custom tile providers

## Styling hooks

The component exposes stable `data-slot` hooks for preset and application CSS:

- `data-slot="map"`
