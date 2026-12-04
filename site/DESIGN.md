# faultferry website: design note

Art direction: a maritime chart. The page is a printed nautical chart of
the waters between processes. Errors are cargo, the ferry carries them from
the place they were thrown to a port of call, and every section is a part
of the chart: notices to mariners, sailing directions, a legend, a tide
table, a pilot book and a title block.

## Type

- Display: Stardos Stencil (bold), the lettering stamped on cargo crates
  and chart titles. Used only for the wordmark, section titles and big
  numbers.
- Text: Spectral, a reading serif with italics for chart notes,
  soundings and captions. Japanese pages add Noto Serif JP.
- Code and coordinates: Courier Prime, the typewriter of a ship's log.
- Section labels are set like chart annotations: small caps mono with
  letter spacing, under a stencil sheet number such as `03`.

## Palette

Light, day chart:

- paper `#f2e8cf`, paper shade `#e8dcbc`, sea tint `#d3e4dc`, shallows `#bcd7d0`
- ink `#1c2a39`, faded ink `#5b6670`, contour `#b2875a`
- buoy red `#c2362c` (the only loud color, used for errors and the crate)
- buoy green `#2f7a4f`, signal yellow `#e3b03a`

Dark, night chart:

- deep water `#0a1520`, panel `#102030`, land `#16283a`
- ink `#eadfc4` (paper colored lines on dark water), faded `#9aa7ad`
- contour `#36566b`, lighthouse beam `#ffd27a`, buoy red `#ff6a5c`

Both themes switch on `data-theme` on `<html>`, which Monsoon reads too.

## Grid

A chart frame: every major block sits inside a neatline with degree ticks
along the edges. Content runs in a 12 column grid with a wide left margin
for coordinates and marginal notes, like the border of a printed chart.
Sections are separated by a double rule, not by colored bands.

## Hero concept

The hero is the chart itself. A title cartouche in the top left names the
chart. The water holds a home port (where the error is thrown) and four
ports of call: Worker, Child process, HTTP and Queue, linked by dashed
routes. Pick a port with the signal flag selector and the ferry, a beaver
poling a raft with a red exclamation crate, sails the route. While it
sails, the manifest beside the chart is written by the real library
(serialize, then JSON) and the arrival log checks what deserialize rebuilt.

## Motion

- The ferry follows its route path at a steady pace and rocks gently.
- Contour lines draw in once when the chart scrolls into view.
- At night a lighthouse beam sweeps across the chart.
- Everything is static under prefers-reduced-motion: the ferry jumps to the
  port and the manifest is written at once.

## Signature interactions

1. Signal flag port selector: choosing a port sails the ferry and rewrites
   the manifest and the arrival log with live results.
2. Compass rose: the needle turns toward the pointer over the chart and
   settles back to north when the pointer leaves.
3. Tide table buoys: the comparison uses chart buoys (green cone kept, red
   can lost, yellow spar partial), and hovering a row raises its buoys.

## Illustrations

Engraved line art in ink with flat chart tints: coastlines with contour
rings, soundings, a compass rose, a lighthouse, the ferry and the crate.
Harbor signal flags (geometric patterns) mark the legend entries.
