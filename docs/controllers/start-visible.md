# Start Visible

Starts other controllers when their element nears the screen. The controller loader imports a controller, and the
libraries it imports, only when its identifier appears in `data-controller`, so a controller started this way also
downloads its library only then. [Map](../components/map.md), [Chart](../components/chart.md) and
[Carousel](../components/carousel.md) use it through `start="visible"`.

**Identifier:** `start-visible`

Use it for an application controller that is heavy and sits further down the page:

```html
<section data-controller="start-visible" data-start-visible-controller-value="floor-plan">
    ...
</section>
```

The element gets `floor-plan` added to its `data-controller` once it is 300px from the screen, and keeps it: a Turbo
morph does not take it away. An element hidden with `display: none`, such as an inactive tab panel, starts when it is
shown and nears the screen. In browsers without `IntersectionObserver`, the controllers start at once.

## Values

| Value | Default | Description |
| --- | --- | --- |
| `controller` | — | Identifiers to start, separated by spaces. |
| `margin` | `300px` | How far from the screen the element starts, as a CSS margin: `0px` waits for it to be on screen. Map, Chart and Carousel use the default. |

## Events

| Event | Detail | When |
| --- | --- | --- |
| `start-visible:started` | `controllers` | The identifiers it added to `data-controller`, without those already there. |
