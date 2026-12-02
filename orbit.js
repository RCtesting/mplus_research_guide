/* orbit.js — M+ Research Guide, 3D Orbit view.
 * Loads data/research-guides.json (98 guides from the M+ Research Centre
 * LibGuides, https://mplus.libguides.com/) and draws them as glowing
 * spheres on three tilted orbit rings around a central "M+ Research
 * Centre" hub, using three.js WebGL. Spheres pass in front of and behind
 * the hub as they orbit. No central figure, no image: the hub is a
 * glowing sphere with a text label drawn on a canvas sprite.
 * Original code written for this site. Link-only: guide names, types and
 * section headings are listed here; the full guide content lives on
 * LibGuides and is reached through the "Open on LibGuides" link.
 */
(function () {
  'use strict';

  var TYPE_COLOR = { artist: '#E6A817', concept: '#4ecdc4', general: '#ff6b6b' };
  var TYPE_LABEL = { artist: 'Artist', concept: 'Concept', general: 'General' };
  var HUB_COLOR = '#a78bfa';

  // One-line descriptions of the standard LibGuides section headings,
  // same factual descriptions as main.js. Not every guide has every section.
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

  // Orbit ring per guide type: radius, tilt (radians) and orbit speed.
  var RINGS = {
    artist:  { radius: 11, tiltX: 1.15, tiltZ: 0.25, speed: 0.10 },
    concept: { radius: 16, tiltX: 1.35, tiltZ: -0.35, speed: -0.08 },
    general: { radius: 21, tiltX: 0.95, tiltZ: 0.55, speed: 0.06 }
  };

  var guides = [];
  var guideByName = {};
  var currentFilter = 'all';
  var currentQuery = '';
  var playing = true;
  var selected = null;

  var container = document.getElementById('orbit-container');
  var canvasWrap = document.getElementById('orbit-canvas-wrap');
  var loadingEl = document.getElementById('loading');
  var countLabel = document.getElementById('countLabel');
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
  var tooltip = document.getElementById('orbitTooltip');
  var playBtn = document.getElementById('playBtn');
  var stopBtn = document.getElementById('stopBtn');
  var transportStatus = document.getElementById('transportStatus');
  var dirToggle = document.getElementById('dirToggle');
  var dirPanel = document.getElementById('orbitDirectory');
  var dirList = document.getElementById('orbitDirList');

  var scene, camera, renderer, clock;
  var cameraGroup;               // rotated by drag
  var ringGroups = {};           // type -> THREE.Group
  var spheres = [];              // { mesh, glow, guide, ring }
  var sphereMeshes = [];
  var raycaster, pointer;
  var camTheta = 0.6, camPhi = 1.15, camDist = 42;
  var hubMesh = null;
  var selectionRing = null;
  var downPos = null, downTime = 0, dragged = false;
  var pinchDist = 0;
  var hovered = null;
  var lastHoverCheck = 0;

  function fail(message) {
    loadingEl.textContent = message;
  }

  /* --- Canvas-generated textures (no image files) --- */

  function glowTexture(color) {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(0.35, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function labelTexture(text) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = '600 44px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#e6e8eb';
    ctx.fillText(text, 256, 64);
    return new THREE.CanvasTexture(c);
  }

  /* --- Scene setup --- */

  function initScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#0d1117');
    scene.fog = new THREE.Fog('#0d1117', 55, 95);

    camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
    cameraGroup = new THREE.Group();
    cameraGroup.add(camera);
    scene.add(cameraGroup);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.id = 'orbit-canvas';
    canvasWrap.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    var key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(20, 30, 25);
    scene.add(key);
    var rim = new THREE.PointLight(0xa78bfa, 1.2, 80);
    rim.position.set(0, 0, 0);
    scene.add(rim);

    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    buildHub();
    buildRings();
    resize();
  }

  function buildHub() {
    var geo = new THREE.SphereGeometry(2.4, 48, 32);
    var mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(HUB_COLOR),
      emissive: new THREE.Color(HUB_COLOR),
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.1
    });
    hubMesh = new THREE.Mesh(geo, mat);
    hubMesh.name = 'hub';
    scene.add(hubMesh);

    var glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(HUB_COLOR),
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    }));
    glow.scale.set(11, 11, 1);
    scene.add(glow);

    var label = new THREE.Sprite(new THREE.SpriteMaterial({
      map: labelTexture('M+ Research Centre'),
      transparent: true,
      depthWrite: false
    }));
    label.scale.set(11, 2.75, 1);
    label.position.set(0, 4.6, 0);
    scene.add(label);
  }

  function buildRings() {
    Object.keys(RINGS).forEach(function (type) {
      var cfg = RINGS[type];
      var group = new THREE.Group();
      group.rotation.x = cfg.tiltX;
      group.rotation.z = cfg.tiltZ;
      scene.add(group);
      ringGroups[type] = group;

      // Orbit ring line.
      var pts = [];
      for (var i = 0; i <= 128; i++) {
        var a = (i / 128) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * cfg.radius, Math.sin(a) * cfg.radius, 0));
      }
      var ringGeo = new THREE.BufferGeometry().setFromPoints(pts);
      var ringLine = new THREE.Line(ringGeo, new THREE.LineBasicMaterial({
        color: new THREE.Color(TYPE_COLOR[type]),
        transparent: true,
        opacity: 0.35
      }));
      group.add(ringLine);
    });

    // Selection ring, shown around the selected sphere.
    selectionRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.06, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    selectionRing.visible = false;
    scene.add(selectionRing);
  }

  function buildSpheres() {
    var sphereGeo = new THREE.SphereGeometry(0.42, 24, 18);
    var counts = { artist: 0, concept: 0, general: 0 };

    guides.forEach(function (g) {
      var cfg = RINGS[g.type] || RINGS.concept;
      var idx = counts[g.type]++;
      var total = guides.filter(function (x) { return x.type === g.type; }).length;
      // Golden-angle spacing so neighbours are spread around the ring.
      var angle = idx * 2.39996 + (g.type === 'concept' ? 0.8 : g.type === 'general' ? 1.6 : 0);
      var wobble = (idx % 3 - 1) * 0.35;
      var mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(TYPE_COLOR[g.type]),
        emissive: new THREE.Color(TYPE_COLOR[g.type]),
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.1,
        transparent: true,
        opacity: 1
      });
      var mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(
        Math.cos(angle) * cfg.radius,
        Math.sin(angle) * cfg.radius,
        wobble
      );
      mesh.userData.guide = g;
      ringGroups[g.type].add(mesh);

      var glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(TYPE_COLOR[g.type]),
        transparent: true,
        opacity: 0.5,
        depthWrite: false
      }));
      glow.scale.set(2.0, 2.0, 1);
      glow.position.copy(mesh.position);
      ringGroups[g.type].add(glow);

      spheres.push({ mesh: mesh, glow: glow, guide: g, ring: g.type });
      sphereMeshes.push(mesh);
    });
  }

  /* --- Camera (drag to rotate, scroll/pinch to zoom) --- */

  function updateCamera() {
    camPhi = Math.max(0.15, Math.min(Math.PI - 0.15, camPhi));
    camDist = Math.max(14, Math.min(70, camDist));
    camera.position.set(
      camDist * Math.sin(camPhi) * Math.sin(camTheta),
      camDist * Math.cos(camPhi),
      camDist * Math.sin(camPhi) * Math.cos(camTheta)
    );
    camera.lookAt(0, 0, 0);
  }

  function bindCameraControls() {
    var el = renderer.domElement;
    var pointers = new Map();

    el.addEventListener('pointerdown', function (e) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (pointers.size === 2) {
        var p = Array.from(pointers.values());
        pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      }
      downPos = { x: e.clientX, y: e.clientY };
      downTime = Date.now();
      dragged = false;
    });

    el.addEventListener('pointermove', function (e) {
      var prev = pointers.get(e.pointerId);
      if (!prev) { hoverMove(e); return; }
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) dragged = true;
      if (pointers.size === 2) {
        var p = Array.from(pointers.values());
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        if (pinchDist > 0) camDist *= pinchDist / d;
        pinchDist = d;
        updateCamera();
        return;
      }
      camTheta -= dx * 0.005;
      camPhi -= dy * 0.005;
      updateCamera();
    });

    function endPointer(e) {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
      if (downPos && !dragged && Date.now() - downTime < 500) pickAt(e.clientX, e.clientY);
      downPos = null;
    }
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);

    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      camDist *= (1 + Math.sign(e.deltaY) * 0.08);
      updateCamera();
    }, { passive: false });
  }

  /* --- Picking, hover, detail panel --- */

  function setPointerFromEvent(clientX, clientY) {
    var rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pickAt(clientX, clientY) {
    setPointerFromEvent(clientX, clientY);
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(sphereMeshes, false);
    if (hits.length) {
      showGuide(hits[0].object.userData.guide);
    } else {
      var hubHits = raycaster.intersectObject(hubMesh, false);
      if (hubHits.length) showHub();
    }
  }

  function hoverMove(e) {
    var now = Date.now();
    if (now - lastHoverCheck < 60) return;
    lastHoverCheck = now;
    setPointerFromEvent(e.clientX, e.clientY);
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(sphereMeshes, false);
    if (hits.length) {
      var g = hits[0].object.userData.guide;
      if (hovered !== g) {
        hovered = g;
        tooltip.innerHTML = '';
        var nameEl = document.createElement('div');
        nameEl.className = 'orbit-tooltip-name';
        nameEl.textContent = g.name;
        var metaEl = document.createElement('div');
        metaEl.className = 'orbit-tooltip-meta';
        metaEl.textContent = (TYPE_LABEL[g.type] || g.type) + ' guide · ' + (g.sections || []).length + ' sections';
        tooltip.appendChild(nameEl);
        tooltip.appendChild(metaEl);
        tooltip.style.display = 'block';
      }
      tooltip.style.left = (e.clientX - canvasWrap.getBoundingClientRect().left + 14) + 'px';
      tooltip.style.top = (e.clientY - canvasWrap.getBoundingClientRect().top + 14) + 'px';
      renderer.domElement.style.cursor = 'pointer';
    } else {
      hovered = null;
      tooltip.style.display = 'none';
      renderer.domElement.style.cursor = 'grab';
    }
  }

  function isVisible(g) {
    if (currentFilter !== 'all' && g.type !== currentFilter) return false;
    if (currentQuery && g.name.toLowerCase().indexOf(currentQuery) === -1) return false;
    return true;
  }

  function applyVisibility() {
    spheres.forEach(function (s) {
      var on = isVisible(s.guide);
      s.mesh.material.opacity = on ? 1 : 0.12;
      s.mesh.material.emissiveIntensity = on ? 0.45 : 0.05;
      s.glow.material.opacity = on ? 0.5 : 0.04;
      s.mesh.scale.setScalar(on ? 1 : 0.7);
    });
    var shown = guides.filter(isVisible).length;
    countLabel.textContent = shown + ' of ' + guides.length + ' guides';
  }

  function showGuide(g) {
    selected = g;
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

    // Move the selection ring onto the chosen sphere (world position).
    var entry = spheres.find(function (s) { return s.guide === g; });
    if (entry) {
      var pos = new THREE.Vector3();
      entry.mesh.getWorldPosition(pos);
      selectionRing.position.copy(pos);
      selectionRing.visible = true;
    }
  }

  function showHub() {
    selected = null;
    selectionRing.visible = false;
    panelTitle.textContent = 'M+ Research Centre';
    panelTypeLabel.textContent = 'Hub';
    panelColorIndicator.style.background = HUB_COLOR;
    panelSummary.textContent = '98 research guides from the M+ Research Centre — 49 artist guides, 48 concept guides and 1 general guide.';
    panelSections.innerHTML = '';
    panelNote.textContent = 'Click any sphere to see its sections and open it on LibGuides.';
    openGuideBtn.href = 'https://mplus.libguides.com/';
    openGuideBtn.textContent = 'Open LibGuides home ↗';
    sidePanel.classList.add('open');
  }

  function closePanel() {
    sidePanel.classList.remove('open');
    selectionRing.visible = false;
    selected = null;
  }

  /* --- Search, filters, directory --- */

  function runSearch(query) {
    var q = (query || '').trim().toLowerCase();
    currentQuery = q;
    searchDropdown.innerHTML = '';
    applyVisibility();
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
        currentQuery = g.name.toLowerCase();
        applyVisibility();
        showGuide(g);
      });
      searchDropdown.appendChild(item);
    });
    searchDropdown.classList.add('show');
  }

  function buildDirectory() {
    dirList.innerHTML = '';
    var sorted = guides.slice().sort(function (a, b) {
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });
    sorted.forEach(function (g) {
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'orbit-dir-item';
      var dot = document.createElement('span');
      dot.className = 'search-item-dot';
      dot.style.background = TYPE_COLOR[g.type] || '#4ecdc4';
      var nameEl = document.createElement('span');
      nameEl.className = 'search-item-name';
      nameEl.textContent = g.name;
      item.appendChild(dot);
      item.appendChild(nameEl);
      item.addEventListener('click', function () {
        showGuide(g);
      });
      dirList.appendChild(item);
    });
  }

  /* --- Play / Stop --- */

  function setPlaying(on) {
    playing = on;
    playBtn.classList.toggle('active', on);
    stopBtn.classList.toggle('active', !on);
    transportStatus.textContent = on ? 'Orbiting' : 'Stopped';
    if (on) renderer.setAnimationLoop(tick);
    else {
      renderer.setAnimationLoop(null);
      renderer.render(scene, camera);
    }
  }

  /* --- Resize, render loop --- */

  function resize() {
    var w = canvasWrap.clientWidth || window.innerWidth;
    var h = canvasWrap.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    updateCamera();
  }

  function tick() {
    var dt = Math.min(clock.getDelta(), 0.05);
    Object.keys(ringGroups).forEach(function (type) {
      ringGroups[type].rotation.z += RINGS[type].speed * dt;
    });
    // Gentle hub pulse.
    var t = clock.elapsedTime;
    hubMesh.scale.setScalar(1 + Math.sin(t * 1.5) * 0.03);
    if (selected) {
      var entry = spheres.find(function (s) { return s.guide === selected; });
      if (entry) {
        var pos = new THREE.Vector3();
        entry.mesh.getWorldPosition(pos);
        selectionRing.position.copy(pos);
        selectionRing.lookAt(camera.position);
      }
    }
    renderer.render(scene, camera);
  }

  /* --- Wire up controls --- */

  document.getElementById('closePanel').addEventListener('click', closePanel);
  document.querySelectorAll('#filterButtons .filter-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#filterButtons .filter-btn').forEach(function (b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-type') || 'all';
      closePanel();
      applyVisibility();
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
        currentQuery = q;
        applyVisibility();
        showGuide(match);
      }
    }
  });
  playBtn.addEventListener('click', function () { setPlaying(true); });
  stopBtn.addEventListener('click', function () { setPlaying(false); });
  dirToggle.addEventListener('click', function () {
    var open = dirPanel.style.display === 'none';
    dirPanel.style.display = open ? '' : 'none';
    dirToggle.textContent = open ? 'A–Z directory ▾' : 'A–Z directory ▸';
  });
  window.addEventListener('resize', resize);

  /* --- Load data and start --- */

  if (typeof THREE === 'undefined') {
    fail('Could not load three.js from the CDN — check your connection and reload the page.');
    return;
  }

  fetch('./data/research-guides.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      guides = data;
      guides.forEach(function (g) { guideByName[g.name] = g; });
      initScene();
      buildSpheres();
      buildDirectory();
      bindCameraControls();
      updateCamera();
      loadingEl.style.display = 'none';
      container.style.display = '';
      resize();
      applyVisibility();
      setPlaying(true);
    })
    .catch(function (err) {
      fail('Could not load the research guide data: ' + err.message);
    });
})();
