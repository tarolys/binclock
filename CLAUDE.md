# binclock

**Read `HANDOVER.md` first.** It covers the encoding scheme, the colour tokens, the timing model, and the traps already hit.

## Quick facts

Static site, three files, no build and no dependencies: `public/index.html`, `public/style.css`, `public/script.js`. Deployed as a Cloudflare Worker asset site, live at https://binclock.tarolysander.workers.dev, via `wrangler deploy`.

A binary clock screensaver. A 6 x 4 grid of squares shows BCD digits for a 12-hour time. Columns left to right are hour tens, hour units, minute tens, minute units, second tens, second units. Bottom row is the 1 bit, top row is the 8 bit.

## Non-negotiables

- Never add a numeric time readout to the visible page. The hidden `#readout` element exists for screen readers only.
- Every column keeps all 4 rows, including the ones whose bits can never light. The consistent rectangle is the point.
- Colour and size values stay as `:root` custom properties in `style.css`. Do not hardcode them at use sites. `script.js` overwrites `--cell-on` and `--off` when the palette changes, so those two are contracts, not private details.
- `--cell` keeps a px term as its first `min()` argument. Sizing it purely in viewport units silently breaks Chrome zoom.
- Right-click cycles the cell colour through 18 entries. Left click is fullscreen.

## Running it

```bash
npx --no-install serve public
```

Read the actual port out of the serve output. It falls back to a random port when the requested one is taken.
