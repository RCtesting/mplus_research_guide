/* circle-packing.js — M+ Research Guide, Circle Packing view.
 * Original code written for this site (p5.js). It loads
 * data/research-guides.json and draws the 98 guides as nested circles:
 * three group circles (Artist 49, Concept 48, General 1), one small
 * circle per guide inside its group. A guide circle's size comes only
 * from how many section headings that guide has (most have 7, the
 * general guide has 5) — no other size metric is invented. Click a
 * guide to see its sections and open it on LibGuides; the full guide
 * content lives on LibGuides, this page only lists names, types and
 * section headings and links out.
 *
 * Packing technique (general idea only): each guide circle starts
 * small at a random spot inside its group, then grows a little at a
 * time until it would touch another guide circle or the group edge.
 * The code below is an original implementation of that idea.
 */
(function () {
  'use strict';

  var TYPE_COLOR = { artist: '#E6A817', concept: '#4ecdc4', general: '#ff6b6b' };
  var TYPE_LABEL = { artist: 'Artist', concept: 'Concept', general: 'General' };
  var GROUP_ORDER = ['artist', 'concept', 'general'];

  // One-line descriptions of the standard LibGuides section headings
  // (same factual descriptions as main.js).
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
  var groups = []; // { type, x, y, r, guides: [guideCircle] }
  var currentFilter = 'all';
  var searchQuery = '';
  var hovered = null;
  var selected = null;
  var canvas = null;
  var packed = false;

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
  var countLabel = document.getElementById('countLabel');
  var loadingEl = document.getElementById('loading');
  var tooltipEl = document.getElementById('packingTooltip');
  var containerEl = document.getElementById('packing-container');

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    return {
      r: parseInt(h.substring(0, 2), 16),
      g: parseInt(h.substring(2, 4), 16),
      b: parseInt(h.substring(4, 6), 16)
    };
  }

  // Target radius for a guide circle: proportional to the square root of
  // its section count, so area is proportional to section count.
  function targetRadius(guide, baseR) {
    var n = (guide.sections || []).length || 1;
    return baseR * Math.sqrt(n / 7);
  }

  function visibleTypes() {
    if (currentFilter === 'all') return GROUP_ORDER.slice();
    return [currentFilter];
  }

  function layoutGroups() {
    var w = containerEl.clientWidth || 900;
    var h = containerEl.clientHeight || 600;
    var types = visibleTypes();
    var positions = [];

    if (types.length === 1) {
      // Single group: centre it and let it fill the canvas.
      positions.push({ type: types[0], cx: w / 2, cy: h / 2, scale: 1.35 });
    } else if (w > 760) {
      positions.push({ type: 'artist', cx: w * 0.27, cy: h * 0.52, scale: 1 });
      positions.push({ type: 'concept', cx: w * 0.73, cy: h * 0.52, scale: 1 });
      positions.push({ type: 'general', cx: w * 0.5, cy: h * 0.10, scale: 1 });
    } else {
      // Narrow screens: stack the groups vertically.
      positions.push({ type: 'artist', cx: w / 2, cy: h * 0.24, scale: 0.62 });
      positions.push({ type: 'concept', cx: w / 2, cy: h * 0.62, scale: 0.62 });
      positions.push({ type: 'general', cx: w / 2, cy: h * 0.92, scale: 0.62 });
    }

    groups = [];
    positions.forEach(function (pos) {
      var members = guides.filter(function (g) { return g.type === pos.type; });
      if (!members.length) return;
      // Base guide radius scales with the canvas so the packing fits:
      // the group needs roughly sqrt(n) * baseR * 1.15 of radius.
      var baseR = Math.max(14, Math.min(30, Math.min(w, h) * 0.032 * pos.scale));
      var groupR = Math.sqrt(members.length) * baseR * 1.18 + baseR;
      if (pos.type === 'general') groupR = baseR * 2.4;
      groups.push({ type: pos.type, x: pos.cx, y: pos.cy, r: groupR, baseR: baseR, members: members, circles: [] });
    });
  }

  // Grow-until-collision packing, run once per layout (deterministic seed
  // so the same guides land in the same places on every load).
  function packAll() {
    if (typeof randomSeed === 'function') randomSeed(20261202);
    groups.forEach(function (group) {
      group.circles = [];
      // Shuffle the members so no guide is systematically favoured.
      var members = group.members.slice();
      for (var i = members.length - 1; i > 0; i--) {
        var j = Math.floor(random(i + 1));
        var tmp = members[i]; members[i] = members[j]; members[j] = tmp;
      }
      members.forEach(function (guide) {
        var maxR = targetRadius(guide, group.baseR);
        var circle = { guide: guide, x: group.x, y: group.y, r: 2, maxR: maxR };
        var placed = false;
        var attempts = 0;
        while (!placed && attempts < 400) {
          attempts++;
          var angle = random(TWO_PI);
          var dist = random(Math.max(0, group.r - maxR - 4));
          var x = group.x + Math.cos(angle) * dist;
          var y = group.y + Math.sin(angle) * dist;
          var ok = true;
          for (var k = 0; k < group.circles.length; k++) {
            var other = group.circles[k];
            var dx = x - other.x;
            var dy = y - other.y;
            if (Math.sqrt(dx * dx + dy * dy) < other.r + 3) { ok = false; break; }
          }
          if (ok) { circle.x = x; circle.y = y; placed = true; }
        }
        if (!placed) { circle.x = group.x; circle.y = group.y; }
        // Grow until touching a neighbour or the group edge.
        var growing = true;
        var guard = 0;
        while (growing && guard < 400) {
          guard++;
          var nextR = circle.r + 0.5;
          if (nextR > maxR) { circle.r = maxR; growing = false; break; }
          var distCentre = Math.sqrt(
            (circle.x - group.x) * (circle.x - group.x) +
            (circle.y - group.y) * (circle.y - group.y));
          if (distCentre + nextR > group.r - 3) { growing = false; break; }
          var hit = false;
          for (var m = 0; m < group.circles.length; m++) {
            var o = group.circles[m];
            var ddx = circle.x - o.x;
            var ddy = circle.y - o.y;
            if (Math.sqrt(ddx * ddx + ddy * ddy) < nextR + o.r + 2) { hit = true; break; }
          }
          if (hit) { growing = false; break; }
          circle.r = nextR;
        }
        group.circles.push(circle);
      });
    });
    packed = true;
  }

  function rebuild() {
    layoutGroups();
    packAll();
    updateCount();
    if (typeof redraw === 'function') redraw();
  }

  function updateCount() {
    var shown = currentFilter === 'all'
      ? guides.length
      : guides.filter(function (g) { return g.type === currentFilter; }).length;
    countLabel.textContent = shown + ' of ' + guides.length + ' guides';
  }

  function isDimmed(circle) {
    if (searchQuery) {
      return circle.guide.name.toLowerCase().indexOf(searchQuery) === -1;
    }
    return false;
  }

  function drawLabel(circle) {
    var name = circle.guide.name;
    var d = circle.r * 2;
    if (d < 42) return;
    textAlign(CENTER, CENTER);
    textSize(10);
    var words = name.split(' ');
    if (textWidth(name) <= d - 8) {
      text(name, circle.x, circle.y);
      return;
    }
    // Try two lines, split roughly in half by words.
    var mid = Math.ceil(words.length / 2);
    var line1 = words.slice(0, mid).join(' ');
    var line2 = words.slice(mid).join(' ');
    if (textWidth(line1) <= d - 6 && textWidth(line2) <= d - 6 && line2) {
      text(line1, circle.x, circle.y - 6);
      text(line2, circle.x, circle.y + 6);
    }
  }

  // ---- p5.js lifecycle (global mode) ----
  window.preload = function () {
    guides = loadJSON('./data/research-guides.json');
  };

  window.setup = function () {
    var w = containerEl.clientWidth || 900;
    var h = containerEl.clientHeight || 600;
    canvas = createCanvas(w, h);
    canvas.parent('packing-container');
    canvas.id('packing-canvas');
    textFont('Inter, sans-serif');
    // loadJSON returns an object in preload; normalise to an array.
    if (!Array.isArray(guides)) guides = Object.values(guides);
    guides.forEach(function (g) { guideByName[g.name] = g; });
    loadingEl.style.display = 'none';
    rebuild();
    noLoop();
  };

  window.draw = function () {
    clear();
    if (!packed) return;
    groups.forEach(function (group) {
      var col = hexToRgb(TYPE_COLOR[group.type]);
      noStroke();
      fill(col.r, col.g, col.b, 16);
      circle(group.x, group.y, group.r * 2);
      noFill();
      stroke(col.r, col.g, col.b, 110);
      strokeWeight(1.5);
      circle(group.x, group.y, group.r * 2);
      // Group label above the group circle.
      noStroke();
      fill(230, 232, 235);
      textAlign(CENTER, CENTER);
      textSize(13);
      textStyle(BOLD);
      // Group label above the group circle (below it if too close to the top).
      var labelY = group.y - group.r - 16;
      if (labelY < 14) labelY = group.y + group.r + 16;
      text(TYPE_LABEL[group.type] + ' · ' + group.members.length, group.x, labelY);
      textStyle(NORMAL);
      group.circles.forEach(function (c) {
        var dimmed = isDimmed(c);
        var isHover = hovered === c;
        var isSel = selected === c;
        var alpha = dimmed ? 55 : (isHover || isSel ? 255 : 205);
        noStroke();
        fill(col.r, col.g, col.b, alpha);
        circle(c.x, c.y, c.r * 2);
        if (isHover || isSel) {
          noFill();
          stroke(255, 255, 255);
          strokeWeight(2);
          circle(c.x, c.y, c.r * 2 + 3);
        }
        if (!dimmed) {
          fill(13, 17, 23);
          drawLabel(c);
        }
      });
    });
  };

  window.windowResized = function () {
    if (!canvas) return;
    var w = containerEl.clientWidth || 900;
    var h = containerEl.clientHeight || 600;
    resizeCanvas(w, h);
    rebuild();
  };

  function circleAt(px, py) {
    for (var i = groups.length - 1; i >= 0; i--) {
      var circles = groups[i].circles;
      for (var j = circles.length - 1; j >= 0; j--) {
        var c = circles[j];
        var dx = px - c.x;
        var dy = py - c.y;
        if (Math.sqrt(dx * dx + dy * dy) <= c.r) return c;
      }
    }
    return null;
  }

  function groupAt(px, py) {
    for (var i = groups.length - 1; i >= 0; i--) {
      var g = groups[i];
      var dx = px - g.x;
      var dy = py - g.y;
      if (Math.sqrt(dx * dx + dy * dy) <= g.r) return g;
    }
    return null;
  }

  window.mouseMoved = function () {
    if (!canvas || mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) {
      if (hovered) { hovered = null; tooltipEl.style.display = 'none'; redraw(); }
      return;
    }
    var c = circleAt(mouseX, mouseY);
    if (c !== hovered) {
      hovered = c;
      redraw();
    }
    if (c) {
      tooltipEl.style.display = 'block';
      tooltipEl.innerHTML = '';
      var nameEl = document.createElement('div');
      nameEl.className = 'packing-tooltip-name';
      nameEl.textContent = c.guide.name;
      var metaEl = document.createElement('div');
      metaEl.className = 'packing-tooltip-meta';
      metaEl.textContent = TYPE_LABEL[c.guide.type] + ' guide · ' + (c.guide.sections || []).length + ' sections';
      tooltipEl.appendChild(nameEl);
      tooltipEl.appendChild(metaEl);
      var rect = containerEl.getBoundingClientRect();
      tooltipEl.style.left = Math.min(rect.width - 220, mouseX + 16) + 'px';
      tooltipEl.style.top = (mouseY + 16) + 'px';
      canvas.elt.style.cursor = 'pointer';
    } else {
      tooltipEl.style.display = 'none';
      canvas.elt.style.cursor = 'default';
    }
  };

  window.mousePressed = function () {
    if (!canvas || mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
    var c = circleAt(mouseX, mouseY);
    if (c) {
      selected = c;
      tooltipEl.style.display = 'none';
      showGuide(c.guide.name);
      redraw();
      return;
    }
    var g = groupAt(mouseX, mouseY);
    if (g) showGroup(g.type);
  };

  // ---- Detail side panel (same markup/classes as index.html) ----
  function showGuide(name) {
    var g = guideByName[name];
    if (!g) return;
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

  function showGroup(type) {
    var list = guides.filter(function (x) { return x.type === type; });
    panelTitle.textContent = TYPE_LABEL[type] + ' Guides';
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
    sidePanel.classList.add('open');
  }

  function closePanel() {
    sidePanel.classList.remove('open');
    selected = null;
    redraw();
  }

  // ---- Search + filters ----
  function runSearch(query) {
    searchQuery = (query || '').trim().toLowerCase();
    searchDropdown.innerHTML = '';
    if (!searchQuery) {
      searchDropdown.classList.remove('show');
      redraw();
      return;
    }
    var matches = guides.filter(function (g) {
      return g.name.toLowerCase().indexOf(searchQuery) !== -1;
    }).slice(0, 10);
    if (!matches.length) {
      searchDropdown.classList.remove('show');
      redraw();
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
        searchQuery = g.name.toLowerCase();
        var found = null;
        groups.forEach(function (gr) {
          gr.circles.forEach(function (c) { if (c.guide.name === g.name) found = c; });
        });
        if (found) { selected = found; redraw(); }
        showGuide(g.name);
      });
      searchDropdown.appendChild(item);
    });
    searchDropdown.classList.add('show');
    redraw();
  }

  document.getElementById('closePanel').addEventListener('click', closePanel);

  document.querySelectorAll('#filterButtons .filter-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#filterButtons .filter-btn').forEach(function (b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-type') || 'all';
      searchQuery = '';
      searchInput.value = '';
      closePanel();
      rebuild();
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
})();
