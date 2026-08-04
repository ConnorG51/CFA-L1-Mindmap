# CFA Level I Mind Map

An interactive, zoomable mind map of the CFA Level I curriculum. Ten topic
bubbles sized by their exam weight; click one and the map zooms into that
topic's learning modules, then into the learning outcome statements each
module contains.

![Topic overview](docs/overview.png)

| Inside a topic | Inside a module |
|---|---|
| ![Modules](docs/topic.png) | ![Outcomes](docs/outcomes.png) |

## Contents

The map covers the **2026 Level I curriculum**: 10 topics, 93 learning
modules and all 365 learning outcome statements, transcribed from the
official [CFA Institute 2026 Level I Topic Outlines][src].

| Topic | Session | Weight | Modules | LOS |
|---|---|---|---|---|
| Ethical and Professional Standards | 1 | 15–20% | 5 | 21 |
| Quantitative Methods | 1 | 6–9% | 11 | 38 |
| Economics | 1 | 6–9% | 8 | 30 |
| Financial Statement Analysis | 1 | 11–14% | 12 | 53 |
| Corporate Issuers | 1 | 6–9% | 7 | 22 |
| Equity Investments | 2 | 11–14% | 8 | 66 |
| Fixed Income | 2 | 11–14% | 19 | 51 |
| Derivatives | 2 | 5–8% | 10 | 22 |
| Alternative Investments | 2 | 7–10% | 7 | 22 |
| Portfolio Management | 2 | 8–12% | 6 | 40 |

## Running it

No build step and no dependencies — open `index.html` in a browser.

```
git clone https://github.com/ConnorG51/CFA-L1-Mindmap.git
cd CFA-L1-Mindmap
open index.html          # or: python3 -m http.server
```

To produce a single self-contained file (handy for sharing or for offline
study on a phone):

```
node build.js            # -> dist/cfa-l1-mindmap.html
```

## Using it

| | |
|---|---|
| Click a bubble | Zoom in one level |
| Click the background, `Esc` or `Backspace` | Zoom back out |
| Scroll / drag | Free zoom and pan |
| `[` `]` | Previous / next module |
| `1`–`9`, `0` | Jump to a topic / back to the overview |
| `/` | Search |
| Click an outcome card | Mark it studied |

Search matches module names and the full text of every outcome, and jumps
straight to the card. Progress is kept in `localStorage`, shown as a green
arc around each topic and module bubble and as a percentage in the side
panel. The theme follows your system setting and can be toggled with ◐.

## Layout

```
assets/data.js      curriculum: topics -> modules -> outcomes
assets/app.js       layout, camera, rendering, interaction
assets/styles.css   theming and chrome
index.html          shell
build.js            inlines the above into dist/
```

`data.js` is plain data, so correcting or extending the curriculum means
editing that file only — nothing in `app.js` is topic-specific.

Bubble areas are proportional to the midpoint of each topic's weight range,
then relaxed off an elliptical seed ring so nothing overlaps; the layout is
deterministic, so it looks the same on every load. Modules sit on one or two
rings inside their topic, and outcomes fan out either side of their module.
Zooming is a single animated `viewBox`, which is why the levels are one
continuous space rather than separate screens.

## Accuracy

Outcome text is transcribed verbatim from the source PDF. The exam is
governed by the CFA Institute curriculum itself — treat this as a study aid,
not as the syllabus of record, and check [the source][src] when it matters.

CFA Institute does not endorse, promote, or warrant the accuracy or quality
of this project. CFA® and Chartered Financial Analyst® are registered
trademarks owned by CFA Institute.

[src]: https://www.cfainstitute.org/sites/default/files/docs/programs/cfa-program/2026-l1-topics-combined.pdf
