# Binary Clock: handover

## What this is

A single-page binary clock meant to be left running fullscreen as a screensaver. No build step, no dependencies, no backend. Three static files served from any web server, or opened straight from disk.

The display is a 6 x 4 grid of squares. Nothing else is on screen: no numerals, no date, no controls, no branding. That is deliberate and requested, so do not add a digital readout underneath.

## How the clock encodes time

Binary-coded decimal, one column per decimal digit of a 12-hour time:

| Column (left to right) | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Meaning | tens of hours | units of hours | tens of minutes | units of minutes | tens of seconds | units of seconds |

Within a column the **bottom** row is the least significant bit (value 1) and the **top** row is the most significant (value 8). Reading a column bottom-up gives bits 1, 2, 4, 8.

Tens of hours only ever needs 1 bit, and tens of minutes and seconds only need 3, but every column still renders 4 rows. That is intentional: the requester wants a consistent rectangular grid, so the surplus cells stay dark forever. Do not optimise them away.

Hours are 12-hour, and midnight and noon render as 12 rather than 00, via `getHours() % 12 || 12`.

Worked example, 11:56:37, six columns written top-bit-first:

```
0001  0001  0101  0110  0011  0111
  1     1     5     6     3     7
```

That exact case is the regression test described under "How to test".

## File map

The three site files live in `public/`, which is the Worker's asset directory. Nothing outside `public/` is served.

- `public/index.html`: document shell. Holds the empty `<main class="clock">` that the script fills, plus a visually hidden `#readout` live region carrying the time as text for screen readers. Inline SVG data-URI favicon. No external assets.
- `public/style.css`: all colour tokens in `:root`, plus the grid and the on/off cell states.
- `public/script.js`: grid construction, per-second tick, idle cursor hiding, fullscreen toggle. Around 100 lines, no framework.

## Colour and sizing tokens

All in `:root` in `style.css`:

- `--bg` `hsl(20 24% 5%)`: flat near-black with a warm brown cast. The brief was "not too black, just a hint of colour". An earlier version painted a radial lift behind the grid; once the grid shrank, the gradient banded visibly across the empty field, so the background is now a single flat colour. Do not reintroduce it.
- `--off` `0.055`: the opacity an unlit cell sits at. Every cell is painted `--cell-on` and only its opacity changes, so an unlit cell is a very dim version of whatever the lit colour currently is. `script.js` overwrites this per palette entry, scaling it against the colour's lightness, because a fixed opacity makes a dim colour's unlit grid disappear while a near-white one stays too visible.
- `--cell-on` `hsl(6 62% 95%)`: lit cell, near white with warmth and a pink lean.
- `--glow`: low-alpha warm halo used as the lit cell's `box-shadow`.
- `--cell` `min(76px, 15vw, 22vh)`: square edge length. The `76px` term normally wins, putting the grid at roughly a laptop touchpad's width against its screen. It is deliberately not screen-filling, and it has been dialled down twice, so treat any instinct to enlarge it with suspicion.

  The px term is also what makes Chrome zoom work. An earlier version sized the cell purely in `vw`/`vh`, which made zoom a no-op: zoom shrinks the CSS pixel viewport by exactly the factor the viewport units grow by, so the grid held the same fraction of the screen at every zoom level. A px length scales with zoom the way everything else on a page does. The `vw`/`vh` terms are overflow rails for small windows and heavy zoom, and they only engage past about 300% zoom, where they cap the grid at roughly 77% of screen width instead of letting it run off the edges.
- `--gap` `calc(var(--cell) * 0.04)`: a hairline divider, nothing more. Squares should read as nearly touching. There is no corner radius anywhere: every edge is sharp, by request.

Everything scales off `--cell`, so resizing the window is the only sizing control that exists.

## State model

The only persisted state is the palette index in `localStorage` under `binclock:palette`. Beyond that there is effectively no state. Each tick reads `new Date()`, derives six digits, and toggles the `.on` class on the 24 cells. Nothing is stored between ticks and nothing persists across reloads.

`cells` in `script.js` is indexed `cells[column][row]` with row 0 at the top. The DOM itself is row-major, because that is how CSS grid flows, so the build loop iterates rows outside and columns inside while the update loop iterates columns outside. Keep that in mind before rewriting either loop.

## Performance

A bit flip only changes `opacity`, which the compositor handles without repaint or relayout, and `will-change: opacity` keeps the 24 cells on their own layers for the life of the session. Measured over 6 seconds of running: 78ms of total task time, about 1.3% of one core, 6 layouts, 31 style recalcs, 1.2MB JS heap.

The 6 layouts are one per tick, caused by writing the hidden `#readout` text for screen readers. That is a 1px element and the cost is noise, but it is the only per-tick layout in the app, so if you ever profile this and wonder where it comes from, that is it.

## Timing

`tick()` renders, then schedules itself with `setTimeout(tick, 1000 - now.getMilliseconds() + 5)`. That re-aligns to the wall-clock second on every tick instead of accumulating drift the way a plain `setInterval(..., 1000)` would. The `+ 5` is slack so the timeout cannot land a millisecond early and repaint the same second twice.

Background tabs get throttled by the browser, so `visibilitychange` calls `tick()` again on return, resyncing immediately rather than waiting out a stale timer.

## Interaction

- Click anywhere, or press `F` or `Enter`, to toggle fullscreen via the Fullscreen API. Failures are swallowed, since `requestFullscreen` rejects when it is not driven by a user gesture.
- The cursor hides after 2 seconds without pointer, key, or wheel input, through `body.idle { cursor: none }`, and returns on any of them.
- Each bit fades as it flips, 150ms each way, shortened to 100ms under `prefers-reduced-motion: reduce`. The fade is never removed. An earlier version had a slow 700ms decay against a fast rise, which dragged.
- Right-click cycles the cell colour and suppresses the context menu. The order is the warm white default, eight brights (red, green, blue, yellow, pink, purple, orange, cyan), the same eight as pastels, grey, then back to white. Grey sits at 40% lightness, well below the pastels, and is meant to be seriously dim rather than merely desaturated. The choice is stored in `localStorage` under `binclock:palette`, so a screensaver keeps its colour across reloads. Storage failures are swallowed, since a blocked `localStorage` is not worth breaking the clock over.

## Traps already hit

- **`serve -l <port>` is not honoured when the port is busy.** During the build, `npx serve . -l 5178` silently fell back to a random port because 5178 was held by an unrelated project, and the first Puppeteer run ended up screenshotting another site's directory listing. Always read the real URL out of the serve output instead of assuming the port you asked for.
- **Faking the clock for tests needs `evaluateOnNewDocument`, not `evaluate`.** `script.js` reads the time as soon as it parses, so a `Date` override injected after navigation is too late.
- **`prefers-reduced-motion: reduce` is the default in more places than you would expect.** Headless Chrome reports `reduce` unless you call `page.emulateMediaFeatures`, and desktop Chrome reports it whenever Windows has animation effects switched off in Accessibility settings. An earlier version disabled the bit transition entirely under that query, which made the clock look like it had no fade at all on a perfectly normal machine. That is why the media query now shortens the durations rather than setting `transition: none`.
- **`getComputedStyle(el, '::after')` does not report in-flight transition values.** An earlier version ran the fade on a pseudo-element, and every trace showed an instant 0 to 1 jump even when the fade was working. Keep animated properties on real elements so they stay measurable.

## How to test

Serve `public/` and check the bit pattern against a known time rather than eyeballing it:

```bash
npx --no-install serve public
```

Then run a Puppeteer script that stubs `window.Date` to a fixed timestamp via `page.evaluateOnNewDocument`, navigates, and reads `[...document.querySelectorAll('.bit')]` in DOM order. Rebuild columns with `bits[row * 6 + col]`. For 11:56:37 the six columns must be `0001, 0001, 0101, 0110, 0011, 0111`. Screenshot afterwards for the visual pass.

To check zoom, shrink the viewport by the zoom factor, which is what Chrome zoom does to the CSS viewport, and confirm the grid's device-pixel width actually grows: it should scale linearly to 200% and then be capped by the `vw`/`vh` rails rather than overflowing.

To check the palette, right-click 19 times and read `--cell-on` off the root each time. It must walk all 18 entries and land back on the warm white.

To check the fade, sample `getComputedStyle(cell).opacity` on every animation frame for a couple of seconds and confirm intermediate values appear on both edges. Run that trace under both `prefers-reduced-motion` values via `page.emulateMediaFeatures`, and run it as the only browser on the machine: two concurrent Puppeteer instances starve `requestAnimationFrame` down to a few frames per second and the trace comes back empty for the wrong reason.

Manual checks worth doing when changing timing: leave it running across a minute rollover, across the hour, and across 12:59:59 into 01:00:00.

## How to deploy

Deployed as a Cloudflare Worker serving static assets, live at https://binclock.tarolysander.workers.dev

```bash
wrangler deploy
```

That is the whole deploy. `wrangler.jsonc` points the assets binding at `./public` and there is no Worker script at all, no `main` entry, no bindings, no KV, no secrets. The `not_found_handling` is set to `single-page-application` so any path serves the clock rather than a 404.

Connecting the Worker to the GitHub repo for automatic deploys is dashboard-only, with no wrangler command and no public API for it. The CLI deploy above has already run once, which is the prerequisite.

## Known gaps

- Portrait phone screens make the grid small, because the `21vh` term dominates when the viewport is tall and narrow. Fine for the stated desktop screensaver use, but a portrait media query raising that term would fix it.
- No wake lock, so the OS screensaver or display sleep can still take over on top of this one. `navigator.wakeLock.request('screen')` on the fullscreen toggle would address it.
- No animation beyond the per-bit opacity fade. Bits flip independently, with no sweep or ripple.
- Time zone is whatever the browser reports. There is no override.
