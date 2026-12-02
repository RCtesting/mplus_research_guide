/* main.js — M+ Research Guide.
 * Loads data/research-guides.json (98 guides from the M+ Research Centre
 * LibGuides, https://mplus.libguides.com/), builds a D3 force-directed
 * graph with a central "M+ Research Centre" hub, search, type filters and
 * a detail side panel. The full guide content lives on LibGuides; this
 * site only presents the guide names, types and standard section headings.
 */
(function () {
  'use strict';

  var TYPE_COLOR = { artist: '#E6A817', concept: '#4ecdc4', general: '#ff6b6b' };
  var TYPE_LABEL = { artist: 'Artist', concept: 'Concept', general: 'General' };
  var HUB_ID = 'M+ Research Centre';
  var HUB_COLOR = '#a78bfa';

  // One-line descriptions of the standard LibGuides section headings,
  // confirmed against sample guides (King of Kowloon, Elements: Fire,
  // Archigram) on mplus.libguides.com. Not every guide has every section.
  var SECTION_DESCRIPTIONS = {
    'Introduction': 'What the artist or concept is, and what the guide covers.',
    'M+ Reference Library': 'Books on the topic held in the M+ Reference Library, listed with call numbers.',
    'M+ Collection: Highlights': 'Selected works from the M+ Collection related to the topic.',
    'M+ Collection': 'Selected works from the M+ Collection related to the topic.',
    'M+ Collection Archives: Highlights': 'Selected archival items — drawings, photographs and ephemera — from the M+ Collection Archives.',
    'M+ Collection Archives': 'Selected items from the M+ Collection Archives.',
    'M+ Exhibitions': 'Past and current M+ exhibitions featuring the topic.',
    'M+ Magazine / Media': 'M+ Magazine articles, videos and other media about the topic.',
    'External Resources / Recommendations': 'Further reading and resources beyond M+.'
  };

  var guides = [];
  var guideByName = {};
  var graph = null;
  var currentFilter = 'all';

  var searchInput = document.getElementById('searchInput');
  var searchDropdown = document.getElementById('searchDropdown');
  var sidePanel = document.getElementById('sidePanel');
  var panelTitle = document.getElementById('panelTitle');
  var panelTypeLabel = document.getElementById('panelTypeLabel');
  var panelColorIndicator = document.getElementById('panelColorIndicator');
  var panelSummary = document.getElementById('panelSummary');
  var panelSections = document.getElementById('panelSections');
  var panelNote = document.getElementById('panelNote');
  var openGuideBtn = document.getElementById('openGuideBtn');
  var loadingEl = document.getElementById('loading');
  var graphContainer = document.getElementById('graph-container');
  var countLabel = document.getElementById('countLabel');

  function buildGraphData(filter) {
    var nodes = [];
    var links = [];
    var shown = guides.filter(function (g) {
      return filter === 'all' || g.type === filter;
    });

    nodes.push({ id: HUB_ID, count: 98, color: HUB_COLOR, type: 'hub', typeLabel: 'Research Centre' });

    var types = [];
    if (filter === 'all' || filter === 'artist') types.push('artist');
    if (filter === 'all' || filter === 'concept') types.push('concept');

    types.forEach(function (t) {
      var n = guides.filter(function (g) { return g.type === t; }).length;
      nodes.push({
        id: TYPE_LABEL[t] + ' Guides',
        count: n,
        color: TYPE_COLOR[t],
        type: 'type',
        typeLabel: n + ' guides'
      });
      links.push({ source: HUB_ID, target: TYPE_LABEL[t] + ' Guides', weight: 5 });
    });

    shown.forEach(function (g) {
      nodes.push({
        id: g.name,
        count: g.type === 'general' ? 12 : (g.type === 'artist' ? 10 : 8),
        color: TYPE_COLOR[g.type] || '#4ecdc4',
        type: g.type,
        typeLabel: TYPE_LABEL[g.type] || g.type
      });
      if (g.type === 'general') {
        links.push({ source: HUB_ID, target: g.name, weight: 5 });
      } else {
        links.push({ source: TYPE_LABEL[g.type] + ' Guides', target: g.name, weight: 2 });
      }
    });

    return { nodes: nodes, links: links };
  }

  function renderGraph() {
    if (graph) graph.destroy();
    document.getElementById('graph').innerHTML = '';
    graph = window.GuideGraph.createGuideGraph('#graph', buildGraphData(currentFilter));
    var shown = currentFilter === 'all'
      ? guides.length
      : guides.filter(function (g) { return g.type === currentFilter; }).length;
    countLabel.textContent = shown + ' of ' + guides.length + ' guides';
  }

  function showGuide(name) {
    var g = guideByName[name];
    if (!g) {
      // Hub or type-group node: show a summary instead of a guide.
      if (name === HUB_ID) {
        panelTitle.textContent = HUB_ID;
        panelTypeLabel.textContent = 'Hub';
        panelColorIndicator.style.background = HUB_COLOR;
        panelSummary.textContent = '98 research guides from the M+ Research Centre — 49 artist guides, 48 concept guides and 1 general guide.';
        panelSections.innerHTML = '';
        panelNote.textContent = 'Click any guide node to see its sections and open it on LibGuides.';
        openGuideBtn.href = 'https://mplus.libguides.com/';
        openGuideBtn.textContent = 'Open LibGuides home ↗';
      } else if (/ Guides$/.test(name)) {
        var type = name === 'Artist Guides' ? 'artist' : 'concept';
        var list = guides.filter(function (x) { return x.type === type; });
        panelTitle.textContent = name;
        panelTypeLabel.textContent = TYPE_LABEL[type] + ' guides';
        panelColorIndicator.style.background = TYPE_COLOR[type];
        panelSummary.textContent = list.length + ' guides in this group.';
        panelSections.innerHTML = '';
        list.slice(0, 20).forEach(function (item) {
          var row = document.createElement('div');
          row.className = 'section-row';
          var t = document.createElement('div');
          t.className = 'section-name';
          var a = document.createElement('a');
          a.href = item.url;
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = item.name;
          t.appendChild(a);
          row.appendChild(t);
          panelSections.appendChild(row);
        });
        panelNote.textContent = list.length > 20 ? 'Showing the first 20 — use search to find the rest.' : '';
        openGuideBtn.href = 'https://mplus.libguides.com/';
        openGuideBtn.textContent = 'Open LibGuides home ↗';
      } else {
        return;
      }
      sidePanel.classList.add('open');
      return;
    }

    panelTitle.textContent = g.name;
    panelTypeLabel.textContent = (TYPE_LABEL[g.type] || g.type) + ' guide';
    panelColorIndicator.style.background = TYPE_COLOR[g.type] || '#4ecdc4';
    panelSummary.textContent = g.type === 'general'
      ? 'General guide · M+ Research Centre'
      : 'Research guide · ' + (TYPE_LABEL[g.type] || g.type) + ' · M+ Research Centre';
    panelNote.textContent = g.note || '';
    panelSections.innerHTML = '';
    (g.sections || []).forEach(function (section) {
      var row = document.createElement('div');
      row.className = 'section-row';
      var nameEl = document.createElement('div');
      nameEl.className = 'section-name';
      nameEl.textContent = section;
      var descEl = document.createElement('div');
      descEl.className = 'section-desc';
      descEl.textContent = SECTION_DESCRIPTIONS[section] || '';
      row.appendChild(nameEl);
      row.appendChild(descEl);
      panelSections.appendChild(row);
    });
    openGuideBtn.href = g.url;
    openGuideBtn.textContent = 'Open on LibGuides ↗';
    sidePanel.classList.add('open');
  }

  function closePanel() {
    sidePanel.classList.remove('open');
  }

  function runSearch(query) {
    var q = (query || '').trim().toLowerCase();
    searchDropdown.innerHTML = '';
    if (!q) {
      searchDropdown.classList.remove('show');
      return;
    }
    var matches = guides.filter(function (g) {
      return g.name.toLowerCase().indexOf(q) !== -1;
    }).slice(0, 10);
    if (!matches.length) {
      searchDropdown.classList.remove('show');
      return;
    }
    matches.forEach(function (g) {
      var item = document.createElement('div');
      item.className = 'search-item';
      var dot = document.createElement('span');
      dot.className = 'search-item-dot';
      dot.style.background = TYPE_COLOR[g.type] || '#4ecdc4';
      var nameEl = document.createElement('span');
      nameEl.className = 'search-item-name';
      nameEl.textContent = g.name;
      var typeEl = document.createElement('span');
      typeEl.className = 'search-item-type';
      typeEl.textContent = TYPE_LABEL[g.type] || g.type;
      item.appendChild(dot);
      item.appendChild(nameEl);
      item.appendChild(typeEl);
      item.addEventListener('click', function () {
        searchDropdown.classList.remove('show');
        searchInput.value = g.name;
        showGuide(g.name);
      });
      searchDropdown.appendChild(item);
    });
    searchDropdown.classList.add('show');
  }

  document.getElementById('closePanel').addEventListener('click', closePanel);
  document.getElementById('zoomIn').addEventListener('click', function () { if (graph) graph.zoomIn(); });
  document.getElementById('zoomOut').addEventListener('click', function () { if (graph) graph.zoomOut(); });
  document.getElementById('resetZoom').addEventListener('click', function () { if (graph) graph.resetZoom(); });

  document.querySelectorAll('#filterButtons .filter-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#filterButtons .filter-btn').forEach(function (b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-type') || 'all';
      closePanel();
      renderGraph();
    });
  });

  searchInput.addEventListener('input', function () { runSearch(searchInput.value); });
  searchInput.addEventListener('focus', function () { runSearch(searchInput.value); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.search-container')) searchDropdown.classList.remove('show');
  });
  searchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      var q = searchInput.value.trim().toLowerCase();
      var match = guides.find(function (g) { return g.name.toLowerCase() === q; })
        || guides.find(function (g) { return g.name.toLowerCase().indexOf(q) !== -1; });
      if (match) {
        searchDropdown.classList.remove('show');
        showGuide(match.name);
      }
    }
  });

  window.addEventListener('guide:click', function (e) {
    showGuide(e.detail.guide);
  });

  fetch('./data/research-guides.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      guides = data;
      guides.forEach(function (g) { guideByName[g.name] = g; });
      loadingEl.style.display = 'none';
      graphContainer.style.display = '';
      renderGraph();
    })
    .catch(function (err) {
      loadingEl.textContent = 'Could not load the research guide data: ' + err.message;
    });
})();
