(() => {
  'use strict';
  const make = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const button = (text, run) => {
    const node = make('button', text);
    node.type = 'button';
    node.addEventListener('click', run);
    return node;
  };

  const dialog = make('dialog');
  dialog.setAttribute('aria-labelledby', 'myth-trail-title');
  dialog.className = 'trail-dialog';

  const title = make('h2', 'Myth’s Word Trail');
  title.id = 'myth-trail-title';
  const instructions = make('p',
    'Choose a starting word from your dictionary and follow Myth through its connections. Myth never revisits a word or treats suggested links as facts. Select a stop to reread the evidence.');
  const form = make('form');
  form.className = 'trail-form';
  const label = make('label', 'Starting word ');
  const input = make('input');
  input.required = true;
  input.maxLength = 80;
  input.placeholder = 'e.g. meaning';
  input.setAttribute('list', 'trail-words');
  const suggestions = make('datalist');
  suggestions.id = 'trail-words';
  label.append(input, suggestions);
  const lengthLabel = make('label', 'Connections ');
  const length = make('select');
  for (const count of [1, 2, 3, 4, 5, 6]) {
    const option = make('option', String(count));
    option.value = String(count);
    option.selected = count === 3;
    length.append(option);
  }
  lengthLabel.append(length);
  const start = make('button', 'Start trail');
  start.type = 'submit';
  form.append(label, lengthLabel, start);

  const hud = make('div');
  hud.style.cssText = 'display:flex;align-items:center;gap:.65rem;margin-block:.6rem';
  const portrait = make('span', 'Myth');
  portrait.className = 'trail-portrait';
  portrait.setAttribute('aria-hidden', 'true');
  const progress = make('p');
  progress.style.margin = '0';
  const status = make('p');
  status.setAttribute('role', 'status');
  hud.append(portrait, progress);

  const viewport = make('div');
  viewport.style.cssText = 'position:relative;overflow:hidden';
  const host = make('div');
  const sprite = make('span', 'Myth');
  sprite.setAttribute('aria-hidden', 'true');
  sprite.style.cssText =
    'position:absolute;top:0;left:0;pointer-events:none;z-index:2;font-size:26px';
  sprite.hidden = true;
  viewport.append(host, sprite);

  const controls = make('div');
  controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:.4rem;margin-block:.6rem';
  const trail = make('div');
  trail.style.cssText = 'display:flex;flex-wrap:wrap;gap:.4rem;margin-block:.6rem';
  trail.setAttribute('aria-label', 'Trail stops');
  const history = make('ol');
  history.className = 'trail-history';
  history.setAttribute('aria-label', 'Connection evidence');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // AEGIS_MYTH_SLOW_PACING — milliseconds per phase.
  const READ_MS = 1500;
  const TRAVEL_MS = 2000;
  const ARRIVAL_MS = 2500;

  let graph, library, map, word, route = [], steps = [], maxSteps = 3;
  let move = null, lastFrame = 0, raf = 0, request = 0;
  let paused = false, firstPerson = false, stopped = false, busy = false;
  let previewTimer, blockedFirst = new Set();

  function useMascot() {
    const original = document.querySelector('img.myth-sprite');
    if (!original?.src) return;
    for (const [container, size] of [[portrait, 34], [sprite, 44]]) {
      const image = make('img');
      image.src = original.src;
      image.alt = '';
      image.width = image.height = size;
      image.style.cssText = 'object-fit:contain;image-rendering:pixelated';
      image.addEventListener('load', () => container.replaceChildren(image), { once: true });
    }
  }

  function loadGraph() {
    if (typeof window.ForceGraph3D === 'function') return Promise.resolve();
    if (!library) {
      library = new Promise((resolve, reject) => {
        const script = make('script');
        script.src = 'vendor/3d-force-graph.min.js';
        script.onload = () => typeof window.ForceGraph3D === 'function'
          ? resolve() : reject(new Error('The 3D library did not initialize.'));
        script.onerror = () => reject(new Error('Could not load the 3D library.'));
        document.head.append(script);
      }).catch(error => { library = null; throw error; });
    }
    return library;
  }

  const id = value => typeof value === 'object' && value ? value.id : value;
  const edgeKey = (a, b) => JSON.stringify([a, b].sort());
  const coords = n => n && [n.x, n.y, n.z].every(Number.isFinite);
  const nodeAt = name => graph?.graphData().nodes.find(n => n.id === name);
  const spoken = text => { status.textContent = 'Myth: ' + text; };
  const rank = edge => (edge.kinds || [edge.kind]).some(kind =>
    ['synonym', 'antonym', 'association'].includes(kind)) ? 0 : 1;

  function explain(edge, from, to) {
    const kinds = edge.kinds || [edge.kind];
    const stored = kinds.filter(kind => ['synonym', 'antonym', 'association'].includes(kind));
    if (stored.length) return from + ' ↔ ' + to +
      ': your dictionary records ' + stored.join(' and ') + ' evidence.';
    if (kinds.includes('definition')) return from + ' ↔ ' + to +
      ': a definition or example mentions a matching word form' +
      (edge.note ? ' (' + edge.note + ')' : '') + '.';
    if (kinds.includes('meaning')) return from + ' ↔ ' + to +
      ': their definitions or examples share vocabulary' +
      (edge.shared?.length ? ' (' + edge.shared.join(', ') + ')' : '') +
      '. That does not make them synonyms.';
    return from + ' ↔ ' + to + ': the graph records a ' + edge.kind + ' link.';
  }

  function refreshTrail() {
    progress.textContent = route.length
      ? (route.length - 1) + ' of ' + maxSteps + ' connections · Myth is at ' + route.at(-1)
      : 'Your journey starts here.';
    trail.replaceChildren(...route.map((name, index) => {
      const stopButton = button(name, () => {
        if (move && !paused) togglePause();
        spoken(index ? steps[index - 1].reason : name + ' is the starting word.');
      });
      stopButton.setAttribute('aria-label', (index ? 'Read connection to ' : 'Starting word: ') + name);
      return stopButton;
    }));
    history.replaceChildren(...steps.map(step => make('li', step.reason)));
  }

  function updateGraph() {
    if (!graph) return;
    const visited = new Set(route);
    const used = new Set(steps.map(step => edgeKey(step.from, step.to)));
    if (move) used.add(edgeKey(move.from, move.to));
    graph.nodeColor(n => n.id === route.at(-1) ? '#d9ef89'
      : visited.has(n.id) ? '#9ebd58' : '#7695b7');
    graph.linkColor(e => used.has(edgeKey(id(e.source), id(e.target))) ? '#dbf47c' : '#71839b');
    graph.linkWidth(e => used.has(edgeKey(id(e.source), id(e.target))) ? 2 : 0.35);
  }

  function beginHop() {
    if (stopped || route.length > maxSteps) return;
    const from = route.at(-1);
    const options = map.edges.flatMap(edge => {
      const to = edge.source === from ? edge.target : edge.target === from ? edge.source : null;
      if (!to || edge.kind === 'inferred' || route.includes(to) ||
          (route.length === 1 && blockedFirst.has(to))) return [];
      return [{ from, to, edge, reason: explain(edge, from, to), elapsed: 0 }];
    }).sort((a, b) => rank(a.edge) - rank(b.edge) ||
      (b.edge.weight || 0) - (a.edge.weight || 0) || a.to.localeCompare(b.to));

    if (!options.length) {
      stopped = true;
      pause.disabled = true;
      stop.disabled = true;
      spoken('This route ends at ' + from +
        '. I found no unused connection here that fits the trail rules. Suggested links do not count.');
      return;
    }
    move = options[0];
    spoken('Next stop: ' + move.to + '. ' + move.reason);
    updateGraph();
  }

  function finishHop() {
    steps.push(move);
    route.push(move.to);
    move = null;
    refreshTrail();
    updateGraph();
    if (route.length === maxSteps + 1) {
      stopped = true;
      pause.disabled = true;
      stop.disabled = true;
      const stored = steps.filter(step => rank(step.edge) === 0).length;
      spoken('Trail complete: ' + route.join(' → ') + '. I followed ' +
        stored + ' stored and ' + (steps.length - stored) +
        ' text-based links. Pick a stop to reread its evidence.');
    } else {
      beginHop();
    }
  }

  function tick(now) {
    if (!dialog.open) return;
    const delta = lastFrame ? Math.min(50, now - lastFrame) : 0;
    lastFrame = now;

    let location = nodeAt(route.at(-1));
    if (move && !graph) {
      if (!paused) move.elapsed += delta;
      if (move.elapsed >= READ_MS + ARRIVAL_MS) finishHop();
    } else if (move) {
      const a = nodeAt(move.from), b = nodeAt(move.to);
      if (coords(a) && coords(b)) {
        if (!paused) move.elapsed += delta;
        const travelMs = motion.matches ? 0 : TRAVEL_MS;
        const arrivalAt = READ_MS + travelMs;
        const t = travelMs
          ? Math.max(0, Math.min(1, (move.elapsed - READ_MS) / travelMs))
          : Number(move.elapsed >= READ_MS);

        if (!move.arrived && move.elapsed >= arrivalAt) {
          move.arrived = true;
          spoken('Arrived at ' + move.to + '. ' + move.reason);
        }
        const p = {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: a.z + (b.z - a.z) * t
        };
        location = p;
        if (firstPerson && !paused) {
          const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
          graph.cameraPosition({
            x: p.x - 12 * (b.x - a.x) / length,
            y: p.y - 12 * (b.y - a.y) / length + 7,
            z: p.z - 12 * (b.z - a.z) / length
          }, { x: b.x, y: b.y, z: b.z }, 0);
        }
        if (move.elapsed >= arrivalAt + ARRIVAL_MS) finishHop();
      }
    }

    sprite.hidden = !graph || firstPerson || !coords(location);
    if (!sprite.hidden) {
      const p = graph.graph2ScreenCoords(location.x, location.y, location.z);
      const hop = move && !paused && !motion.matches
        ? 5 * Math.abs(Math.sin(move.elapsed / 95)) : 0;
      const visible = Number.isFinite(p.x) && Number.isFinite(p.y) &&
        p.x >= 0 && p.y >= 0 && p.x <= host.clientWidth && p.y <= host.clientHeight;
      sprite.hidden = !visible;
      if (visible) sprite.style.transform =
        'translate(' + (p.x + 10) + 'px,' + (p.y - 35 - hop) + 'px)';
    }
    raf = requestAnimationFrame(tick);
  }

  function togglePause() {
    if (!move || stopped) return;
    paused = !paused;
    pause.textContent = paused ? 'Resume' : 'Pause';
    if (!paused) spoken((move.arrived ? 'Arrived at ' : 'Next stop: ') + move.to + '. ' + move.reason);
  }

  function resize() {
    if (graph && dialog.open) {
      graph.width(Math.max(100, viewport.clientWidth))
        .height(Math.max(230, Math.min(410, innerHeight * 0.44)));
    }
  }

  const pause = button('Pause', togglePause);
  const stop = button('Stop', () => {
    move = null;
    stopped = true;
    pause.disabled = stop.disabled = true;
    updateGraph();
    spoken('Stopped. Your trail so far: ' + route.join(' → ') + '.');
  });
  const view = button('Through Myth’s eyes', () => {
    if (!graph || !route.length) return;
    clearTimeout(previewTimer);
    firstPerson = !firstPerson;
    view.textContent = firstPerson ? 'Overview' : 'Through Myth’s eyes';
    view.setAttribute('aria-pressed', String(firstPerson));
    graph.enableNavigationControls(!firstPerson);
    if (!firstPerson) graph.zoomToFit(0, 40);
    else if (!move || paused) {
      const n = nodeAt(route.at(-1));
      if (coords(n)) graph.cameraPosition(
        { x: n.x, y: n.y + 8, z: n.z + 24 },
        { x: n.x, y: n.y, z: n.z }, 0
      );
    }
  });

  function resetTrail() {
    clearTimeout(previewTimer);
    move = null;
    route = [word];
    steps = [];
    paused = stopped = false;
    pause.textContent = 'Pause';
    pause.disabled = stop.disabled = false;
    refreshTrail();
    updateGraph();
    beginHop();
  }

  const alternate = button('Try another route', () => {
    const first = route[1] || move?.to;
    if (!first) return;
    const nextBlocked = new Set([...blockedFirst, first]);
    const available = map.edges.some(e => e.kind !== 'inferred' &&
      (e.source === word && !nextBlocked.has(e.target) ||
       e.target === word && !nextBlocked.has(e.source)));
    if (!available) { spoken('I don’t have another starting branch for this word.'); return; }
    blockedFirst = nextBlocked;
    resetTrail();
  });

  const restart = button('Restart trail', () => {
    blockedFirst = new Set();
    resetTrail();
  });
  controls.append(pause, stop, restart, view, alternate);
  for (const control of [pause, stop, restart, view, alternate]) control.disabled = true;
  view.setAttribute('aria-pressed', 'false');

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const query = input.value.trim();
    if (!query) return;

    const token = ++request;
    busy = start.disabled = true;
    move = null;
    stopped = true;
    route = [];
    steps = [];
    sprite.hidden = true;
    graph?.graphData({ nodes: [], links: [] });
    refreshTrail();
    for (const control of [pause, stop, restart, view, alternate]) control.disabled = true;
    spoken('Looking up ' + query + '…');

    try {
      const detail = { word: query, maxSteps: Number(length.value) };
      window.dispatchEvent(new CustomEvent('aegis:myth-trail-start', { detail }));
      if (!detail.ready) throw new Error('The trail could not connect to your dictionary.');
      const data = await detail.ready;
      if (token !== request) return;
      if (data.error) throw new Error(data.error);
      let visualAvailable = true;
      try { await loadGraph(); } catch { visualAvailable = false; }
      if (token !== request) return;

      map = data;
      word = data.word;
      maxSteps = Number(length.value);
      blockedFirst = new Set();
      firstPerson = false;
      view.textContent = 'Through Myth’s eyes';
      view.setAttribute('aria-pressed', 'false');
      if (visualAvailable && !graph) {
        host.replaceChildren();
        try {
          graph = window.ForceGraph3D()(host)
            .backgroundColor('#18251c')
            .nodeLabel(n => n.id)
            .enableNodeDrag(false);
        } catch { visualAvailable = false; }
      }
      if (visualAvailable && graph) {
        graph.enableNavigationControls(true).resumeAnimation().graphData({
          nodes: map.nodes.map(id => ({ id })),
          links: map.edges.map(edge => ({ ...edge }))
        });
        resize();
      } else {
        graph = null;
        host.replaceChildren(make('p', '3D view is unavailable in this browser. Follow the trail and its evidence in text below.'));
      }
      resetTrail();
      view.disabled = !graph;
      alternate.disabled = restart.disabled = false;
      lastFrame = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
      previewTimer = setTimeout(() => {
        if (token === request && dialog.open && !firstPerson && graph) graph.zoomToFit(0, 40);
      }, 450);
    } catch (error) {
      if (token === request) spoken(error.message);
    } finally {
      if (token === request) busy = start.disabled = false;
    }
  });

  dialog.addEventListener('close', () => {
    request++;
    busy = start.disabled = false;
    clearTimeout(previewTimer);
    cancelAnimationFrame(raf);
    move = null;
    stopped = true;
    graph?.pauseAnimation();
    for (const control of [pause, stop, restart, view, alternate]) control.disabled = true;
    launch.focus();
  });
  window.addEventListener('resize', resize);

  const launch = button('Myth’s Word Trail', () => {
    const detail = {};
    window.dispatchEvent(new CustomEvent('aegis:trail-words', { detail }));
    suggestions.replaceChildren(...(detail.words || []).map(name => {
      const option = make('option');
      option.value = name;
      return option;
    }));
    if (!dialog.open) dialog.showModal();
    graph?.resumeAnimation();
    resize();
    input.focus();
  });

  const evidenceTitle = make('h3', 'Why these words connect');
  dialog.append(title, instructions, form, hud, status, controls, trail, viewport,
    evidenceTitle, history, button('Close trail', () => dialog.close()));
  document.body.append(dialog);
  const toolbar = document.getElementById('toggle-inferred')?.closest('label');
  if (toolbar) toolbar.after(launch);
  else document.body.prepend(launch);
  useMascot();
  refreshTrail();
})();
