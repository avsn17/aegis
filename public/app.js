/* AEGIS web interface — console, dictionary, conversation, profile and the interactive semantic network. */
(function () {
  'use strict';
  const E = window.AEGIS;
  const KEY = 'aegis.state.v1';
  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------ state
  let storageWarned = false;
  let state = loadState();
  let net = null;
  let mnet = null;
  let prof = null;
  let netMode = 'main';
  const active = () => (netMode === 'main' ? net : mnet);
  const store = () => (netMode === 'main' ? state.words : (state.mistakes || {}));

  function loadState() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) return E.importState(JSON.parse(raw)).state;
    } catch (_) { /* blocked storage or corrupt data: start fresh */ }
    return null;
  }
  function saveState() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (_) {
      if (!storageWarned) {
        storageWarned = true;
        print('Note: this browser blocks local storage, so your words will not persist. Use Export to keep them.', 'err');
      }
    }
  }
  async function loadSeed(merge) {
    try {
      const res = await fetch('seed.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      return E.importState(data, merge || E.emptyState());
    } catch (e) {
      return null;
    }
  }

  // ---------------------------------------------------------------- console
  const out = $('console-out');
  function print(text, cls) {
    const pre = document.createElement('pre');
    if (cls) pre.className = cls;
    pre.textContent = text;
    out.appendChild(pre);
    out.scrollTop = out.scrollHeight;
    // AEGIS_MYTH_ERROR_EVENT — no command or error text is shared.
    if (cls === 'err') window.dispatchEvent(new Event('aegis:console-error'));

  }
  const history = [];
  let hIndex = 0;

  async function exec(line) {
    print('> ' + line, 'cmd');
    // AEGIS_TRANSCRIPT_COMMAND
    const transcript = line.match(/^\.\/w\$transcript(?:\s+(.*))?$/i);
    if (transcript) {
      print('Opening the transcript paste box…');
      try {
        if (!window.AEGISTranscript) {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '/transcript.js';
            script.onload = resolve;
            script.onerror = () => reject(new Error('Could not load transcript support.'));
            document.head.append(script);
          });
        }
        const summary = await window.AEGISTranscript((transcript[1] || '').trim());
        print('Transcript network: ' + summary);
      } catch (error) {
        print(error.message, 'err');
      }
      return;
    }

    const res = await E.runCommand(line, { state, save: saveState, fetch: window.fetch.bind(window) });
    print(res.text, res.ok ? '' : 'err');
    if (res.view === 'mistake-net') setMode('mistakes', true);
    else if (res.view === 'net') setMode('main', true);
    refresh();
    if (res.view === 'net' || res.view === 'mistake-net') $('canvas-wrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return res;
  }

  async function runConsoleInput() {
    const input = $('console-in');
    const line = input.value.trim();
    if (!line) return;
    history.push(line);
    hIndex = history.length;
    input.value = '';
    await exec(line);
  }
  $('console-run').addEventListener('click', runConsoleInput);
  document.querySelectorAll('[data-command]').forEach(button => button.addEventListener('click', () => {
    $('console-in').value = button.dataset.command;
    runConsoleInput();
  }));
  $('console-in').addEventListener('keydown', async (ev) => {
    const input = ev.target;
    if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) {
      await runConsoleInput();
    } else if (ev.key === 'ArrowUp') {
      if (hIndex > 0) { hIndex--; input.value = history[hIndex]; ev.preventDefault(); }
    } else if (ev.key === 'ArrowDown') {
      if (hIndex < history.length - 1) { hIndex++; input.value = history[hIndex]; }
      else { hIndex = history.length; input.value = ''; }
      ev.preventDefault();
    }
  });

  // ------------------------------------------------------------------- tabs
  const tabButtons = Array.prototype.slice.call(document.querySelectorAll('.tabs button'));
  function showTab(name) {
    tabButtons.forEach((b) => {
      const selected = b.dataset.tab === name;
      b.setAttribute('aria-selected', String(selected));
      b.tabIndex = selected ? 0 : -1;
    });
    ['console', 'dictionary', 'conversation', 'profile'].forEach((t) => { $('tab-' + t).hidden = t !== name; });
  }
  tabButtons.forEach((b, index) => {
    b.addEventListener('click', () => showTab(b.dataset.tab));
    b.addEventListener('keydown', (event) => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabButtons.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabButtons.length) % tabButtons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabButtons.length - 1;
      else return;
      event.preventDefault();
      showTab(tabButtons[next].dataset.tab);
      tabButtons[next].focus();
    });
  });
  $('btn-import').addEventListener('click', () => $('file-import').click());

  // ------------------------------------------------------------- dictionary
  function renderDictionary() {
    const query = $('dict-search').value.trim().toLowerCase();
    const words = Object.fromEntries(Object.entries(state.words).filter(([id, entry]) =>
      !query || id.toLowerCase().includes(query) || entry.definitions.some(definition => definition.text.toLowerCase().includes(query))));
    const total = Object.keys(state.words).length;
    $('dict-count').textContent = query ? Object.keys(words).length + ' of ' + total + ' words' : total + (total === 1 ? ' word' : ' words');
    fillList($('dict-list'), words, 'main', query ? 'No words match your search.' : 'The dictionary is empty.');
    const mk = state.mistakes || {};
    $('mistake-count').textContent = '(' + Object.keys(mk).length + ')';
    fillList($('mistake-list'), mk, 'mistakes', 'No words need a definition.');
  }
  $('dict-search').addEventListener('input', renderDictionary);
  function fillList(ul, words, mode, emptyText) {
    ul.textContent = '';
    const ids = Object.keys(words).sort();
    if (!ids.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = emptyText;
      ul.appendChild(li);
      return;
    }
    ids.forEach((id) => {
      const en = words[id];
      const li = document.createElement('li');
      const w = document.createElement('div');
      w.className = 'w';
      const b = document.createElement('b');
      b.textContent = id;
      const small = document.createElement('small');
      const d = en.definitions[0];
      const rel = en.synonyms.concat(en.antonyms, en.associations).slice(0, 4).join(', ');
      small.textContent = d ? (d.pos ? d.pos + ' · ' : '') + d.text : (rel ? 'related: ' + rel : 'no definition yet');
      w.appendChild(b);
      w.appendChild(small);
      const sel = document.createElement('button');
      sel.type = 'button';
      sel.textContent = 'Show';
      sel.setAttribute('aria-label', 'Show ' + id + ' in the network');
      sel.addEventListener('click', () => {
        setMode(mode, true);
        refresh();
        graph.select(id);
        const replacement = Array.from(ul.querySelectorAll('button')).find((button) => button.getAttribute('aria-label') === 'Show ' + id + ' in the network');
        if (replacement) replacement.focus({ preventScroll: true });
        $('canvas-wrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = '×';
      del.title = 'Remove ' + id;
      del.setAttribute('aria-label', 'Remove ' + id);
      del.addEventListener('click', () => { E.removeWord(state, id); saveState(); if (graph.selected === id) graph.select(null); refresh(); });
      li.appendChild(w);
      li.appendChild(sel);
      li.appendChild(del);
      ul.appendChild(li);
    });
  }
  async function quickAdd() {
    const input = $('quick-word');
    const word = input.value.trim();
    if (!word) return;
    input.value = '';
    showTab('console');
    await exec('./w$add ' + word);
  }
  $('quick-add').addEventListener('click', quickAdd);
  $('quick-word').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) quickAdd(); });

  // ----------------------------------------------------------- conversation
  const chat = $('chat-log');
  const voiceButton = $('chat-voice');
  const voiceStatus = $('chat-voice-status');
  const speechAvailable = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let voiceOn = false;
  let englishVoice = null;
  function updateVoices() {
    const voices = speechAvailable ? window.speechSynthesis.getVoices().filter((voice) => /^en-GB(?:-|$)/i.test(voice.lang)) : [];
    englishVoice = voices.find((voice) => /natural|neural|enhanced/i.test(voice.name)) || voices[0] || null;
    voiceButton.disabled = !englishVoice;
    if (!englishVoice) {
      voiceOn = false;
      voiceButton.setAttribute('aria-pressed', 'false');
      voiceButton.textContent = 'Turn on English voice';
      voiceStatus.textContent = 'An English (UK) voice is not available on this device. Text responses are still available.';
    } else {
      voiceStatus.textContent = voiceOn ? 'English (UK) voice is on.' : 'English (UK) voice is available. Turn it on to hear AEGIS.';
    }
  }
  updateVoices();
  if (speechAvailable) window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
  voiceButton.addEventListener('click', () => {
    voiceOn = !voiceOn;
    if (!voiceOn) window.speechSynthesis.cancel();
    voiceButton.setAttribute('aria-pressed', String(voiceOn));
    voiceButton.textContent = voiceOn ? 'Turn off English voice' : 'Turn on English voice';
    voiceStatus.textContent = voiceOn ? 'English (UK) voice is on.' : 'English (UK) voice is available. Turn it on to hear AEGIS.';
  });
  function say(text, who) {
    chat.querySelector('.chat-empty')?.remove();
    const div = document.createElement('div');
    div.className = 'msg ' + who;
    div.textContent = text;
    div.setAttribute('aria-label', who === 'you' ? 'You said' : 'AEGIS replied');
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
    if (who === 'aegis' && voiceOn && englishVoice) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-GB';
      utterance.voice = englishVoice;
      utterance.rate = 0.94;
      window.speechSynthesis.speak(utterance);
    }
  }
  $('chat-clear').addEventListener('click', () => {
    if (speechAvailable) window.speechSynthesis.cancel();
    chat.replaceChildren();
    const empty = document.createElement('p');
    empty.className = 'chat-empty';
    empty.textContent = 'Conversation cleared. Start with a word from your dictionary, or choose Think aloud.';
    chat.appendChild(empty);
    $('chat-in').focus();
  });
  function send() {
    const input = $('chat-in');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    say(text, 'you');
    say(E.reply(state, net, prof, text).text, 'aegis');
  }
  $('chat-send').addEventListener('click', send);
  $('chat-in').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) send(); });
  $('chat-think').addEventListener('click', () => say(E.think(state, net).join(' '), 'aegis'));

  // ---------------------------------------------------------------- profile
  function renderProfile() {
    const body = $('profile-body');
    body.textContent = '';
    const h = document.createElement('h3');
    h.textContent = prof.name;
    body.appendChild(h);
    const intro = document.createElement('p');
    intro.className = 'profile-explainer';
    intro.textContent = 'A descriptive snapshot of your dictionary and its connections—not a personality assessment.';
    body.appendChild(intro);
    const chips = document.createElement('div');
    chips.className = 'chips';
    prof.traits.forEach((t) => {
      const c = document.createElement('span');
      c.className = 'chip';
      c.textContent = t;
      chips.appendChild(c);
    });
    body.appendChild(chips);
    const dl = document.createElement('dl');
    dl.className = 'kv';
    const rows = [
      ['Vocabulary', prof.size + ' words'],
      ['Average length', String(prof.avgLength)],
      ['Clusters', String(prof.clusters)],
      ['Density', String(prof.density)],
      ['Contrast', String(prof.contrast)],
      ['Question rate', String(prof.questionRate)],
      ['Themes', prof.themes.join(', ') || '—'],
      ['Parts of speech', Object.keys(prof.partsOfSpeech).map((k) => k + ' ' + prof.partsOfSpeech[k]).join(', ') || '—']
    ];
    rows.forEach((r) => {
      const dt = document.createElement('dt'); dt.textContent = r[0];
      const dd = document.createElement('dd'); dd.textContent = r[1];
      dl.appendChild(dt); dl.appendChild(dd);
    });
    body.appendChild(dl);
    const note = document.createElement('p');
    note.className = 'profile-explainer';
    note.textContent = 'Density describes how connected the network is; contrast reflects recorded antonyms relative to synonyms. Question rate controls how often generated responses pose questions.';
    body.appendChild(note);
  }

  // ------------------------------------------------------------- node info
  function renderNodeInfo(id) {
    const box = $('node-info');
    box.textContent = '';
    if (!id) {
      box.className = 'node-info muted';
      box.textContent = 'Click a word to inspect it. Drag to rearrange, scroll to zoom, double-click to reset the view.';
      return;
    }
    box.className = 'node-info';
    const en = store()[id];
    const h = document.createElement('h3');
    h.textContent = id + (en && en.phonetic ? '  ' + en.phonetic : '') + (en ? '' : '  (bridging word)');
    box.appendChild(h);
    const line = (label, text) => {
      if (!text) return;
      const p = document.createElement('p');
      const b = document.createElement('b'); b.textContent = label + ' ';
      p.appendChild(b); p.appendChild(document.createTextNode(text));
      box.appendChild(p);
    };
    if (en) {
      if (netMode === 'mistakes') line('Mistake', 'no definition yet. Give it one with ./w$add ' + id + ' -d "…"');
      en.definitions.slice(0, 3).forEach((d) => line(d.pos || 'definition', d.text));
      line('Synonyms', en.synonyms.join(', '));
      line('Antonyms', en.antonyms.join(', '));
    }
    const nb = E.neighborsOf(active(), id).slice().sort((a, b) => b.edge.weight - a.edge.weight);
    line('Links', nb.map((x) => x.id + ' (' + x.edge.kind + ')').join(', ') || 'none yet');
    if (netMode === 'mistakes') {
      const sug = E.suggest(state, id);
      if (sug.length) line('Did you mean', sug.join(', ') + '?');
    }
    const p = document.createElement('p');
    const a = document.createElement('a');
    a.href = E.cambridgeUrl(id);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'Cambridge Dictionary ↗';
    p.appendChild(a);
    box.appendChild(p);
  }

  // ------------------------------------------------------------------ graph
  const EDGE_COLORS = {
    synonym: '#2a9d8f', antonym: '#e76f51', association: '#e9a820', meaning: '#7a88a8',
    definition: '#4169e1', shared: '#9b6bd1', inferred: '#8b92a5', similar: '#d6879b'
  };
  const EDGE_LABELS = {
    synonym: 'synonym', antonym: 'antonym', association: 'association', meaning: 'shared meaning',
    definition: 'in definition', shared: 'bridging word', inferred: 'inferred (candidate)', similar: 'similar spelling'
  };

  class Graph {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.nodes = [];
      this.edges = [];
      this.pos = new Map();
      this.view = { k: 1, x: 0, y: 0 };
      this.hover = null;
      this.selected = null;
      this.alpha = 1;
      this.showInferred = true;
      this.w = 300; this.h = 300; this.dpr = 1;
      this.theme = {};
      this.drag = null;
      this.refreshTheme();
      this.bind();
      this.resize();
      const loop = () => { this.frame(); window.requestAnimationFrame(loop); };
      window.requestAnimationFrame(loop);
    }

    refreshTheme() {
      const cs = getComputedStyle(document.documentElement);
      const v = (n, d) => (cs.getPropertyValue(n).trim() || d);
      this.theme = { fg: v('--fg', '#15171c'), muted: v('--muted', '#6a7080'), line: v('--line', '#e3e6ee'), bg: v('--bg', '#fafafa') };
    }

    setData(netData) {
      this.nodes = netData.nodes;
      this.edges = netData.edges;
      const ids = new Set(this.nodes.map((n) => n.id));
      Array.from(this.pos.keys()).forEach((k) => { if (!ids.has(k)) this.pos.delete(k); });
      this.nodes.forEach((n) => {
        if (!this.pos.has(n.id)) {
          const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 90;
          this.pos.set(n.id, { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, fixed: false });
        }
      });
      if (this.selected && !ids.has(this.selected)) this.selected = null;
      this.alpha = 1;
    }

    visibleEdges() {
      return this.showInferred ? this.edges : this.edges.filter((e) => e.kind !== 'inferred');
    }

    step() {
      const ns = this.nodes;
      const n = ns.length;
      if (!n) return;
      const P = ns.map((nd) => this.pos.get(nd.id));
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          let dx = P[i].x - P[j].x, dy = P[i].y - P[j].y;
          let d2 = dx * dx + dy * dy;
          if (d2 > 160000) continue;
          if (d2 < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = dx * dx + dy * dy + 0.01; }
          const d = Math.sqrt(d2);
          const f = 2600 / d2;
          const fx = (dx / d) * f, fy = (dy / d) * f;
          P[i].vx += fx; P[i].vy += fy; P[j].vx -= fx; P[j].vy -= fy;
        }
      }
      for (const e of this.visibleEdges()) {
        const a = this.pos.get(e.source), b = this.pos.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const target = 70 + (3 - Math.min(3, e.weight)) * 22;
        const f = (d - target) * 0.02 * (0.5 + Math.min(3, e.weight) / 3);
        const fx = (dx / d) * f, fy = (dy / d) * f;
        a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
      }
      for (const p of P) {
        p.vx -= p.x * 0.004; p.vy -= p.y * 0.004;
        p.vx *= 0.8; p.vy *= 0.8;
        const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (sp > 20) { p.vx = (p.vx / sp) * 20; p.vy = (p.vy / sp) * 20; }
        if (!p.fixed) { p.x += p.vx; p.y += p.vy; }
      }
      this.alpha *= 0.994;
      if (this.alpha < 0.005) this.alpha = 0;
    }

    toScreen(p) {
      return { x: p.x * this.view.k + this.w / 2 + this.view.x, y: p.y * this.view.k + this.h / 2 + this.view.y };
    }
    toWorld(sx, sy) {
      return { x: (sx - this.w / 2 - this.view.x) / this.view.k, y: (sy - this.h / 2 - this.view.y) / this.view.k };
    }
    radius(n) {
      return n.kind === 'ghost' ? 4 : 5 + Math.min(8, n.strength * 0.7);
    }
    color(n) {
      return 'hsl(' + ((215 + n.cluster * 47) % 360) + ' 62% 58%)';
    }

    frame() {
      if (this.alpha > 0) this.step();
      this.draw();
    }

    draw() {
      const ctx = this.ctx, T = this.theme;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      const focusId = this.hover || this.selected;
      let focus = null;
      if (focusId) {
        focus = new Set([focusId]);
        E.neighborsOf(active(), focusId).forEach((x) => focus.add(x.id));
      }
      for (const e of this.visibleEdges()) {
        const a = this.pos.get(e.source), b = this.pos.get(e.target);
        if (!a || !b) continue;
        const pa = this.toScreen(a), pb = this.toScreen(b);
        const dim = focus && !(e.source === focusId || e.target === focusId);
        ctx.globalAlpha = dim ? 0.1 : e.kind === 'inferred' ? 0.55 : 0.85;
        ctx.strokeStyle = EDGE_COLORS[e.kind] || T.muted;
        ctx.lineWidth = 1 + Math.min(3, e.weight) * 0.55;
        ctx.setLineDash(e.kind === 'inferred' ? [5, 5] : []);
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = '12px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const n of this.nodes) {
        const p = this.toScreen(this.pos.get(n.id));
        const r = this.radius(n) * Math.min(1.4, Math.max(0.7, this.view.k));
        const dim = focus && !focus.has(n.id);
        ctx.globalAlpha = dim ? 0.25 : 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        if (n.kind === 'ghost') {
          ctx.strokeStyle = T.muted; ctx.lineWidth = 1.5; ctx.stroke();
        } else {
          ctx.fillStyle = this.color(n); ctx.fill();
          if (n.id === this.selected || n.id === this.hover) { ctx.strokeStyle = T.fg; ctx.lineWidth = 2; ctx.stroke(); }
        }
        ctx.fillStyle = n.kind === 'ghost' ? T.muted : T.fg;
        ctx.fillText(n.id, p.x, p.y + r + 3);
      }
      ctx.globalAlpha = 1;
    }

    hit(sx, sy) {
      for (let i = this.nodes.length - 1; i >= 0; i--) {
        const n = this.nodes[i];
        const p = this.toScreen(this.pos.get(n.id));
        const r = this.radius(n) + 5;
        if ((p.x - sx) * (p.x - sx) + (p.y - sy) * (p.y - sy) <= r * r) return n;
      }
      return null;
    }

    select(id) {
      this.selected = id;
      renderNodeInfo(id);
    }

    resize() {
      const wrap = this.canvas.parentElement;
      const rect = wrap.getBoundingClientRect();
      this.dpr = window.devicePixelRatio || 1;
      this.w = Math.max(100, rect.width);
      this.h = Math.max(100, rect.height);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
    }

    local(ev) {
      const r = this.canvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    }

    bind() {
      const c = this.canvas;
      const tip = $('tooltip');
      c.addEventListener('pointerdown', (ev) => {
        const m = this.local(ev);
        const n = this.hit(m.x, m.y);
        c.setPointerCapture(ev.pointerId);
        c.classList.add('dragging');
        this.drag = { id: n ? n.id : null, sx: m.x, sy: m.y, lx: m.x, ly: m.y, moved: false };
        if (n) this.pos.get(n.id).fixed = true;
      });
      c.addEventListener('pointermove', (ev) => {
        const m = this.local(ev);
        if (this.drag) {
          const d = this.drag;
          if (Math.abs(m.x - d.sx) + Math.abs(m.y - d.sy) > 4) d.moved = true;
          if (d.id) {
            const w = this.toWorld(m.x, m.y);
            const p = this.pos.get(d.id);
            p.x = w.x; p.y = w.y; p.vx = 0; p.vy = 0;
            this.alpha = Math.max(this.alpha, 0.3);
          } else {
            this.view.x += m.x - d.lx; this.view.y += m.y - d.ly;
          }
          d.lx = m.x; d.ly = m.y;
          tip.hidden = true;
          return;
        }
        const n = this.hit(m.x, m.y);
        this.hover = n ? n.id : null;
        c.style.cursor = n ? 'pointer' : 'grab';
        if (n) {
          const en = store()[n.id];
          const d = en && en.definitions[0];
          tip.textContent = n.id + (d ? ' — ' + d.text : en ? ' (no definition yet)' : ' (bridging word)');
          tip.hidden = false;
          tip.style.left = Math.min(m.x + 14, this.w - 200) + 'px';
          tip.style.top = Math.min(m.y + 14, this.h - 50) + 'px';
        } else {
          tip.hidden = true;
        }
      });
      const end = (ev) => {
        const d = this.drag;
        if (!d) return;
        c.classList.remove('dragging');
        if (d.id) {
          const p = this.pos.get(d.id);
          if (p) p.fixed = false;
          if (!d.moved) this.select(d.id === this.selected ? null : d.id);
        } else if (!d.moved) {
          this.select(null);
        }
        this.drag = null;
        try { c.releasePointerCapture(ev.pointerId); } catch (_) { /* already released */ }
      };
      c.addEventListener('pointerup', end);
      c.addEventListener('pointercancel', end);
      c.addEventListener('pointerleave', () => { if (!this.drag) { this.hover = null; tip.hidden = true; } });
      c.addEventListener('dblclick', () => { this.view = { k: 1, x: 0, y: 0 }; this.alpha = Math.max(this.alpha, 0.5); });
      c.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        const m = this.local(ev);
        const before = this.toWorld(m.x, m.y);
        const k = Math.min(3, Math.max(0.3, this.view.k * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
        this.view.k = k;
        this.view.x = m.x - this.w / 2 - before.x * k;
        this.view.y = m.y - this.h / 2 - before.y * k;
      }, { passive: false });

      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.resize()).observe(c.parentElement);
      else window.addEventListener('resize', () => this.resize());
      if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = () => this.refreshTheme();
        if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
      }
    }
  }

  const graph = new Graph($('net'));

  // AEGIS_MYTH_TRAIL_BRIDGE
  window.addEventListener('aegis:trail-words', event => {
    event.detail.words = Object.keys(state?.words || {}).sort();
  });
  window.addEventListener('aegis:myth-trail-start', event => {
    const detail = event.detail;
    if (!detail || typeof detail.word !== 'string') return;

    detail.ready = (async () => {
      if (!state || !net) return { error: 'AEGIS is still loading. Try again in a moment.' };
      const raw = detail.word.trim();
      const word = E.norm(raw);
      if (!word || raw.length > 80 || /["'\r\n]/.test(raw)) {
        return { error: 'Enter one word or phrase without quotation marks.' };
      }

      if (!Object.hasOwn(state.words, word) &&
          !Object.hasOwn(state.mistakes || {}, word)) {
        const result = await exec('./w$add "' + raw + '"');
        if (result && !result.ok && !Object.hasOwn(state.words, word)) {
          return { error: result.text || 'I couldn’t add that word.' };
        }
      }

      if (!Object.hasOwn(state.words, word)) {
        return { error: 'No definition is available for “' + word +
          '” in your Main map. Add a definition or start with another word.' };
      }

      // Include only defined words and existing, non-inferred links.
      const ids = new Set(net.nodes.filter(node => node.kind === 'word').map(node => node.id));
      const edges = net.edges.filter(edge => edge.kind !== 'inferred' &&
        ids.has(edge.source) && ids.has(edge.target));
      const neighbors = new Map([...ids].map(id => [id, []]));
      for (const edge of edges) {
        neighbors.get(edge.source).push(edge.target);
        neighbors.get(edge.target).push(edge.source);
      }

      // Take a local neighborhood rather than rendering the entire dictionary.
      const nearby = new Set([word]);
      const queue = [[word, 0]];
      for (let i = 0; i < queue.length && nearby.size < 120; i++) {
        const [from, depth] = queue[i];
        if (depth >= Math.min(6, Math.max(1, Number(detail.maxSteps) || 3))) continue;
        for (const to of neighbors.get(from) || []) {
          if (nearby.has(to)) continue;
          nearby.add(to);
          queue.push([to, depth + 1]);
          if (nearby.size >= 120) break;
        }
      }

      return {
        word,
        nodes: [...nearby],
        edges: edges.filter(edge => nearby.has(edge.source) && nearby.has(edge.target))
      };
    })();
  });


  // AEGIS_EDGE_EXPLANATIONS
  async function explainConnection(edge) {
    const id = value =>
      typeof value === 'object' && value !== null ? value.id : value;
    const a = id(edge.source), b = id(edge.target);
    // Pass the currently displayed dictionary, including Mistakes mode.
    const result = await E.runCommand(
      './w$definition "' + a + '" "' + b + '"',
      { state: { words: store() } }
    );
    $('node-info').textContent = result.text;
    $('node-info').style.whiteSpace = 'pre-wrap';
    showTab('console');
    print(result.text, result.ok ? '' : 'err');
  }

  (function enable2DEdgeClicks() {
    const canvas = $('net');
    let start = null;
    canvas.addEventListener('pointerdown', event => {
      const p = graph.local(event);
      start = {
        x: p.x, y: p.y,
        pointerId: event.pointerId,
        onNode: !!graph.hit(p.x, p.y)
      };
    }, true);

    canvas.addEventListener('pointercancel', () => { start = null; });
    canvas.addEventListener('pointerup', event => {
      const down = start;
      start = null;
      if (!down || down.pointerId !== event.pointerId || down.onNode) return;
      const p = graph.local(event);
      if (Math.hypot(p.x - down.x, p.y - down.y) > 4) return;
      if (graph.hit(p.x, p.y)) return;

      let nearest = null, distance = 6;
      for (const edge of graph.visibleEdges()) {
        const source = graph.pos.get(edge.source);
        const target = graph.pos.get(edge.target);
        if (!source || !target) continue;
        const a = graph.toScreen(source), b = graph.toScreen(target);
        const dx = b.x - a.x, dy = b.y - a.y;
        const length2 = dx * dx + dy * dy;
        const t = length2
          ? Math.max(0, Math.min(1,
              ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2))
          : 0;
        const d = Math.hypot(
          p.x - a.x - t * dx, p.y - a.y - t * dy
        );
        if (d < distance) { nearest = edge; distance = d; }
      }
      if (nearest) explainConnection(nearest);
    });
  })();


  // AEGIS_3D_VIEW — optional renderer; original network data stays untouched.
  (function install3DView() {
    const canvas = $('net');
    const wrap = $('canvas-wrap');
    let enabled = false;
    let renderer = null;
    let loading = null;
    let revision = 0;

    if (getComputedStyle(wrap).position === 'static') {
      wrap.style.position = 'relative';
    }

    const host = document.createElement('div');
    host.id = 'net-3d';
    host.style.cssText =
      'position:absolute;inset:0;display:none;overflow:hidden;z-index:1';
    wrap.insertBefore(host, canvas);

    // Keep existing empty-state and tooltip overlays above the 3D canvas.
    [$('empty'), $('tooltip')].forEach(el => {
      el.style.zIndex = '2';
    });

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '3D view';
    button.setAttribute('aria-pressed', 'false');
    button.title = 'Switch between the original 2D network and a 3D network';
    $('toggle-inferred').closest('label').before(button);

    const help = document.createElement('p');
    help.className = 'muted small';
    help.textContent =
      '3D: drag background to orbit, scroll to zoom, right-drag to pan, ' +
      'drag a word to move it, click to inspect, double-click background to fit.';
    help.hidden = true;
    $('legend').after(help);

    function loadLibrary() {
      if (window.ForceGraph3D) return Promise.resolve();
      if (!loading) {
        loading = new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'vendor/3d-force-graph.min.js';
          script.onload = () => {
            if (window.ForceGraph3D) resolve();
            else reject(new Error('3D library did not initialize.'));
          };
          script.onerror = () => reject(new Error('Could not load the 3D library.'));
          document.head.appendChild(script);
        }).catch(error => {
          loading = null;
          throw error;
        });
      }
      return loading;
    }

    function size() {
      if (!renderer || !enabled) return;
      renderer.width(Math.max(100, wrap.clientWidth));
      renderer.height(Math.max(100, wrap.clientHeight));
    }

    function sync() {
      if (!renderer || !enabled) return;
      // The 3D library mutates its data, so always supply copies.
      renderer.graphData({
        nodes: graph.nodes.map(node => ({ ...node })),
        links: graph.visibleEdges().map(edge => ({ ...edge }))
      });
      renderer.backgroundColor(graph.theme.bg);
      size();
    }

    function createRenderer() {
      renderer = window.ForceGraph3D()(host)
        .numDimensions(3)
        .nodeId('id')
        .nodeLabel(node => {
          const label = document.createElement('span');
          label.textContent = node.id;
          label.style.cssText =
            'background:#15171c;color:white;padding:5px 8px;border-radius:4px';
          return label;
        })
        .nodeColor(node => {
          if (node.id === graph.selected) return '#f4c542';
          if (node.kind === 'ghost') return '#8b92a5';
          return 'hsl(' + ((215 + node.cluster * 47) % 360) + ',62%,58%)';
        })
        .nodeVal(node => node.kind === 'ghost'
          ? 1 : 2 + Math.min(8, Number(node.strength) || 0))
        .linkColor(edge => EDGE_COLORS[edge.kind] || '#8b92a5')
        .linkWidth(edge => edge.kind === 'inferred'
          ? 0.4 : 0.6 + Math.min(3, Number(edge.weight) || 1) * 0.4)
        .linkOpacity(0.65)
        .onNodeClick(node => {
          graph.select(graph.selected === node.id ? null : node.id);
        })
        .onLinkClick(edge => explainConnection(edge))
        .onBackgroundClick(() => graph.select(null));

      host.addEventListener('dblclick', event => {
        if (event.target.tagName === 'CANVAS') renderer.zoomToFit(500, 35);
      });
    }

    const originalSetData = graph.setData.bind(graph);
    graph.setData = data => {
      originalSetData(data);
      sync();
    };

    const originalTheme = graph.refreshTheme.bind(graph);
    graph.refreshTheme = () => {
      originalTheme();
      if (renderer) renderer.backgroundColor(graph.theme.bg);
    };

    const originalSelect = graph.select.bind(graph);
    graph.select = id => {
      originalSelect(id);
      if (renderer) renderer.nodeColor(renderer.nodeColor());
    };

    // Stop the original simulation/render work while viewing 3D.
    const originalFrame = graph.frame.bind(graph);
    graph.frame = () => {
      if (!enabled) originalFrame();
    };

    $('toggle-inferred').addEventListener('change', sync);

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(size).observe(wrap);
    } else {
      window.addEventListener('resize', size);
    }

    button.addEventListener('click', async () => {
      button.disabled = true;
      const request = ++revision;
      try {
        if (!enabled) {
          await loadLibrary();
          enabled = true;
          host.style.display = 'block';
          canvas.style.visibility = 'hidden';
          $('tooltip').hidden = true;
          if (!renderer) createRenderer();
          renderer.resumeAnimation();
          sync();
          setTimeout(() => {
            if (enabled && revision === request) {
              renderer.zoomToFit(600, 35);
            }
          }, 700);
        } else {
          enabled = false;
          renderer.pauseAnimation();
          host.style.display = 'none';
          canvas.style.visibility = '';
          graph.resize();
        }
      } catch (error) {
        enabled = false;
        if (renderer) renderer.pauseAnimation();
        host.style.display = 'none';
        canvas.style.visibility = '';
        print('3D view unavailable: ' + error.message, 'err');
      } finally {
        button.textContent = enabled ? '2D view' : '3D view';
        button.setAttribute('aria-pressed', String(enabled));
        help.hidden = !enabled;
        button.disabled = false;
      }
    });
  })();


  // legend
  (function buildLegend() {
    const box = $('legend');
    Object.keys(EDGE_LABELS).forEach((k) => {
      const s = document.createElement('span');
      const i = document.createElement('i');
      i.style.borderTopColor = EDGE_COLORS[k];
      if (k === 'inferred') i.className = 'dash';
      s.appendChild(i);
      s.appendChild(document.createTextNode(EDGE_LABELS[k]));
      box.appendChild(s);
    });
  })();

  $('toggle-inferred').addEventListener('change', (ev) => { graph.showInferred = ev.target.checked; graph.alpha = Math.max(graph.alpha, 0.5); });

  // ---------------------------------------------------------------- refresh
  function refresh() {
    net = E.buildNetwork(state);
    mnet = E.buildNetwork({ words: state.mistakes || {} }, { similar: true });
    prof = E.personality(state, net);
    graph.refreshTheme();
    graph.setData(active());
    const empty = $('empty');
    empty.hidden = active().nodes.length > 0;
    empty.textContent = netMode === 'main'
      ? 'No words yet. Type ./w$add meaning in the console, or press “Starter words”.'
      : 'No mistakes yet. Words added without a definition end up here.';
    const s = active().stats;
    $('net-stats').textContent = s.words + ' words · ' + s.connections + ' connections · ' + s.clusters + ' clusters';
    renderDictionary();
    renderProfile();
    if (graph.selected) renderNodeInfo(graph.selected);
  }

  function setMode(mode, quiet) {
    if (netMode !== mode) { netMode = mode; graph.select(null); }
    $('mode-main').setAttribute('aria-pressed', String(netMode === 'main'));
    $('mode-mistakes').setAttribute('aria-pressed', String(netMode === 'mistakes'));
    if (!quiet) refresh();
  }
  $('mode-main').addEventListener('click', () => setMode('main'));
  $('mode-mistakes').addEventListener('click', () => setMode('mistakes'));


  // AEGIS_MISSING_LINK_PUZZLE
  (() => {
    const rejected = new Set();
    const keyOf = edge => JSON.stringify([edge.source, edge.target].sort());
    let current = null;

    const make = (tag, text) => {
      const element = document.createElement(tag);
      if (text) element.textContent = text;
      return element;
    };

    const button = (label, action) => {
      const element = make('button', label);
      element.type = 'button';
      element.addEventListener('click', action);
      return element;
    };

    const dialog = make('dialog');
    dialog.setAttribute('aria-labelledby', 'missing-link-title');
    dialog.style.cssText =
      'box-sizing:border-box;width:min(38rem,calc(100% - 2rem));max-height:85vh;padding:1.25rem';

    const title = make('h2', 'Solve a missing link');
    title.id = 'missing-link-title';
    dialog.className = 'puzzle-dialog';
    const intro = make('p', 'Investigate a suggested connection. Shared neighbors are clues, not proof of a direct relationship.');
    const problem = make('p');
    problem.className = 'puzzle-question';
    problem.setAttribute('aria-live', 'polite');
    const feedback = make('p');
    feedback.setAttribute('role', 'status');
    const clues = make('div');
    clues.className = 'puzzle-clues';
    const decisions = make('div');
    decisions.style.cssText = 'display:flex;flex-wrap:wrap;gap:.5rem;margin-block:1rem';

    function describe(edge) {
      if (!edge) return 'No supporting edge found.';
      const kinds = edge.kinds || [edge.kind];
      const details = kinds.map(kind => {
        if (kind === 'synonym' || kind === 'antonym' || kind === 'association') {
          return 'Stored ' + kind;
        }
        if (kind === 'definition') {
          return 'Definition or example match' + (edge.note ? ': ' + edge.note : '');
        }
        if (kind === 'meaning') {
          return 'Shared definition vocabulary' +
            (edge.shared?.length ? ': ' + edge.shared.join(', ') : '');
        }
        if (kind === 'shared') {
          return 'Reference to a bridging word' + (edge.via ? ' (' + edge.via + ')' : '');
        }
        return EDGE_LABELS[kind] || kind;
      });
      return details.join('; ') + '.';
    }

    function clueFor(word, neighbor) {
      const edge = E.neighborsOf(net, word).find(item => item.id === neighbor)?.edge;
      return make('li', word + ' ↔ ' + neighbor + ': ' + describe(edge));
    }

    function showNext() {
      clues.replaceChildren();
      current = net && net.edges.find(edge =>
        edge.kind === 'inferred' &&
        Array.isArray(edge.via) &&
        edge.via.length >= 2 &&
        Object.hasOwn(state.words, edge.source) &&
        Object.hasOwn(state.words, edge.target) &&
        !rejected.has(keyOf(edge))
      );

      decisions.hidden = !current;
      decisions.style.display = current ? 'flex' : 'none';

      if (!current) {
        problem.textContent =
          'No unresolved candidates right now. Try loading starter words or adding more connected words.';
        return;
      }

      const { source: a, target: b, via } = current;
      problem.textContent = a + ' and ' + b +
        ' have no direct link backed by dictionary or text evidence. What do their shared neighbors suggest?';

      for (const neighbor of via) {
        const detail = make('details');
        const list = make('ul');
        list.append(clueFor(a, neighbor), clueFor(b, neighbor));
        detail.append(make('summary', 'Shared neighbor: ' + neighbor), list);
        clues.append(detail);
      }

      clues.append(make('p',
        'Do the clues suggest a synonym, an opposite, a broader association, or no clear relationship? ' +
        'Unlike Sudoku, there may be more than one plausible answer. Save an association only if it fits.'
      ));
    }

    decisions.append(
      button('Add association', () => {
        if (!current) return;
        const { source: a, target: b } = current;
        const stillSuggested = net?.edges.some(edge =>
          edge.kind === 'inferred' && keyOf(edge) === keyOf(current)
        );
        if (!stillSuggested) {
          showNext();
          return;
        }
        E.addWord(state, a, { associations: [b], source: 'user' });
        saveState();
        refresh();
        print('Added association: ' + a + ' ↔ ' + b);
        feedback.textContent = 'Added an association between ' + a + ' and ' + b + '. Here is the next suggestion.';
        showNext();
      }),
      button('Set aside suggestion', () => {
        if (!current) return;
        rejected.add(keyOf(current));
        feedback.textContent = 'Suggestion set aside for this session. No dictionary changes were made.';
        showNext();
      }),
      button('Leave unresolved', () => dialog.close())
    );

    const review = button('Review set-aside suggestions', () => {
      rejected.clear();
      feedback.textContent = 'Set-aside suggestions are available again.';
      showNext();
    });
    const launch = button('Solve a missing link', () => {
      feedback.textContent = '';
      showNext();
      if (!dialog.open) dialog.showModal();
    });

    dialog.append(title, intro, problem, feedback, clues, decisions, review, button('Close', () => dialog.close()));
    dialog.addEventListener('close', () => launch.focus());
    document.body.append(dialog);
    $('toggle-inferred').closest('label').after(launch);
  })();

  // ---------------------------------------------------------------- toolbar
  $('btn-seed').addEventListener('click', async () => {
    const res = await loadSeed(state);
    if (!res) { print('Could not load seed.json (open the site through a web server, not from a file).', 'err'); return; }
    saveState(); refresh();
    print('Loaded ' + res.count + ' starter words.');
  });
  $('btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'aegis-dictionary.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('file-import').addEventListener('change', (ev) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = E.importState(JSON.parse(String(reader.result)), state);
        saveState(); refresh();
        print('Imported ' + res.count + ' words from ' + file.name + '.');
      } catch (e) {
        print('Import failed: ' + e.message, 'err');
      }
    };
    reader.onerror = () => print('Import failed: the file could not be read.', 'err');
    reader.readAsText(file);
  });
  $('btn-reset').addEventListener('click', () => {
    if (!window.confirm('Remove every word from this browser? Export first if you want a backup.')) return;
    state = E.emptyState();
    saveState(); graph.select(null); refresh();
    print('Dictionary cleared.');
  });

  // ------------------------------------------------------------------ start
  (async function start() {
    print('AEGIS ready. Type "help" for commands.');
    if (!state) {
      const res = await loadSeed();
      if (res) {
        state = res.state;
        saveState();
        print('Loaded ' + res.count + ' starter words so the network has something to show. Use Reset to start empty.');
      } else {
        state = E.emptyState();
      }
    }
    refresh();
  })();
})();
