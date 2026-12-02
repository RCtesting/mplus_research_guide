# M+ Research Guide

A static, single-page site that presents the **M+ Research Centre Research
Guides** ([mplus.libguides.com](https://mplus.libguides.com/)) as a D3.js
force-directed graph — explore 98 guides by artist or concept, click a node
to see what the guide covers, and open the full guide on LibGuides.

Live site (intended): https://rctesting.github.io/mplus_research_guide/

## What it contains

- **98 guides** — 49 artist guides, 48 concept guides, and 1 general guide
  ("Using the Research Centre", the how-to guide for the M+ Reference
  Library, linking to the LibGuides home page).
- **One node per guide**, coloured by type (artist gold `#E6A817`, concept
  teal `#4ecdc4`, general coral `#ff6b6b`), grouped around a central
  "M+ Research Centre" hub, with "Artist Guides" and "Concept Guides"
  group nodes so the graph stays readable (101 nodes in total).
- **Search** by guide name and **filters** All / Artist / Concept / General.
- **Detail panel** for each guide: its name, type, the standard section
  headings it follows, and a prominent "Open on LibGuides ↗" link to the
  real guide page.

## Circle Packing view (p5.js)

A second visualisation of the same 98 guides lives at
[`circle-packing.html`](circle-packing.html) (live:
https://rctesting.github.io/mplus_research_guide/circle-packing.html).
It draws three group circles — Artist (49, gold), Concept (48, teal),
General (1, coral) — with one circle per guide packed inside its group.
A guide circle's size reflects only how many section headings that
guide has (most have 7, the general guide has 5). Hover a circle for
its name, click it for its sections and the "Open on LibGuides ↗" link;
search and All / Artist / Concept / General filters work the same as
on the network-graph page, and the two pages link to each other.

The sketch (`circle-packing.js`) is original code written for this site
with p5.js v1.11.3 (CDN), loading the same `data/research-guides.json`
with `loadJSON()`. It is link-only and CC0-compatible, like the rest of
the site: no images, thumbnails or embedded content, and no code copied
from any OpenProcessing sketch.

## 3D Orbit view (three.js)

A third visualisation of the same 98 guides lives at
[`orbit.html`](orbit.html) (live:
https://rctesting.github.io/mplus_research_guide/orbit.html), linked
from the network-graph page by the "3D Orbit" button. It draws the
guides as glowing spheres on three tilted orbit rings — Artist (49,
gold), Concept (48, teal), General (1, coral) — around a glowing
purple "M+ Research Centre" hub. There is no central figure and no
image: the hub is a sphere with a text label. Spheres pass in front
of and behind the hub as they orbit, the front-to-back effect of the
girl01 OpenProcessing sketch by reona396, re-implemented here in
original code (that sketch's code and image were not copied, and its
licence is CC BY-NC-SA, not CC0).

Drag to rotate, scroll or pinch to zoom. Hover a sphere for its name;
click a sphere — or pick a name from the A–Z directory — to see its
sections and the "Open on LibGuides ↗" link. Search and All / Artist /
Concept / General filters work the same as on the other pages (other
spheres dim). A Play ▶ / Stop ■ bar sits at the bottom centre of the
stage: Play resumes the orbit animation, Stop freezes it immediately,
with an Orbiting / Stopped status label.

The sketch (`orbit.js`) is original code written for this site with
three.js r149 (CDN, cdnjs — the last three.js release with a plain
global `<script>` build; r150+ deprecated it), loading the same
`data/research-guides.json` with `fetch()`. It is link-only and
CC0-compatible, like the rest of the site.

## Section headings

Each guide follows the standard LibGuides structure, confirmed against
sample guides (King of Kowloon, Elements: Fire, Archigram):

1. Introduction
2. M+ Reference Library — books with call numbers
3. M+ Collection: Highlights
4. M+ Collection Archives: Highlights
5. M+ Exhibitions
6. M+ Magazine / Media
7. External Resources / Recommendations

Not every guide has every section. The general guide ("Using the Research
Centre") follows a shorter variant of the same structure. This site lists
only the headings and a one-line description of each — the full book lists,
call numbers and article text live on LibGuides and are not copied here.

## Links only — no embedded content or thumbnails

This site contains **links only**. There are no images, no preview
thumbnails, no article or video embeds, and no M+ object images anywhere
in the site. For each guide, the site links out to its LibGuides URL and
nothing else is embedded.

The guide metadata used here — guide name, LibGuides URL, and
artist/concept type, plus the standard section headings, which are factual
headings — is used under CC0-compatible / link-only terms. Everything
else (book lists, call numbers, article text, video, images) stays on
LibGuides; follow the link to see it.

## Source of the guide list

`data/research-guides.json` lists all 98 guides as `{name, url, type,
sections}`. The 97 named guides and their URLs come from the LibGuides
alphabetical list; no guide URL was invented. One source URL carries the
LibGuides site's own spelling, `https://mplus.libguides.com/art-edtucation`
("Art Education").

## D3.js presentation

The force-directed graph (`graph.js`), dark/gold theme (`styles.css`) and
the search / filter / detail-panel layout (`index.html`, `main.js`) are
adapted from the
[M+ Collection Explorer](https://github.com/RCtesting/mplus_collection_explorer)
— only its D3 data-presentation approach is reused. No collection data
(19,000 objects), articles or archives pages were copied.

## Preview locally

```bash
cd mplus_research_guide
python3 -m http.server 8000
# open http://localhost:8000/
```

No build step is needed — the site is static HTML, CSS and JavaScript, with
D3.js v7 loaded from the d3js.org CDN.

## Deploy

GitHub Pages is deployed with the GitHub Actions workflow in
`.github/workflows/deploy-pages.yml` (push to `main` or manual dispatch).
