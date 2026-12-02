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
