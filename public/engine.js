/*
 * AEGIS engine — shared by the web app (window.AEGIS) and the CLI (require).
 * Dependency-free. Dictionary -> semantic network -> personality -> conversation.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AEGIS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- helpers
  const STOP = new Set(('a an and are as at be been being but by can could do does for from had has have he her his how i if in ' +
    'into is it its may me more most my no not of on one or our she should so some such than that the their them then there ' +
    'these they this those to was we were what when where which while who whom whose why will with would you your also very ' +
    'any each other about over under between often usually used use using out up down').split(' '));

  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const uniq = (arr) => Array.from(new Set(arr));

  function norm(raw) {
    return String(raw == null ? '' : raw).trim().toLowerCase()
      .replace(/[^\p{L}'-]/gu, '').replace(/^[-']+|[-']+$/g, '');
  }
  function tokens(text) {
    return String(text || '').toLowerCase().match(/\p{L}+(?:['-]\p{L}+)*/gu) || [];
  }
  function stem(w) {
    if (w.length > 5 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    for (const suf of ['ingly', 'ing', 'edly', 'ed', 'ly', 'es', 's']) {
      if (suf === 's' && w.endsWith('ss')) continue;
      if (w.length - suf.length >= 4 && w.endsWith(suf)) return w.slice(0, -suf.length);
    }
    return w;
  }
  function contentMap(text) {
    const m = new Map();
    for (const t of tokens(text)) {
      if (t.length < 3 || STOP.has(t)) continue;
      const s = stem(t);
      if (!m.has(s)) m.set(s, t);
    }
    return m;
  }
  function makeRng(seed) {
    if (seed == null) return Math.random;
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
  function weightedPick(rng, items, weightFn) {
    let total = 0;
    const ws = items.map((i) => { const w = Math.max(0.0001, weightFn(i)); total += w; return w; });
    let r = rng() * total;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function list(arr) {
    arr = arr.filter(Boolean);
    if (arr.length <= 1) return arr.join('');
    return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function trunc(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
  }
  function cambridgeUrl(w) {
    return 'https://dictionary.cambridge.org/dictionary/english/' + encodeURIComponent(w);
  }

  // ------------------------------------------------------------- dictionary
  function emptyState() {
    return { version: 1, created: new Date().toISOString(), words: {}, mistakes: {} };
  }
  function mergeList(target, incoming, self) {
    for (const x of incoming || []) {
      const w = norm(x);
      if (w && w !== self && !target.includes(w)) target.push(w);
    }
  }
  function addWord(state, raw, info) {
    info = info || {};
    const w = norm(raw);
    if (!w) throw new Error('"' + raw + '" is not a valid word.');
    let entry = state.words[w];
    const isNew = !entry;
    if (isNew) {
      entry = state.words[w] = {
        word: w, added: new Date().toISOString(), phonetic: '',
        definitions: [], synonyms: [], antonyms: [], associations: [], source: info.source || 'user'
      };
    }
    if (info.phonetic && !entry.phonetic) entry.phonetic = String(info.phonetic);
    for (const d of info.definitions || []) {
      const o = typeof d === 'string' ? { text: d } : (d || {});
      const text = String(o.text || '').trim();
      if (!text || entry.definitions.length >= 8) continue;
      if (!entry.definitions.some((x) => x.text === text)) {
        entry.definitions.push({ pos: String(o.pos || ''), text, example: String(o.example || '') });
      }
    }
    mergeList(entry.synonyms, info.synonyms, w);
    mergeList(entry.antonyms, info.antonyms, w);
    mergeList(entry.associations, info.associations, w);
    return { entry, isNew };
  }
  function removeWord(state, raw) {
    const w = norm(raw);
    let removed = false;
    if (state.words[w]) { delete state.words[w]; removed = true; }
    if (state.mistakes && state.mistakes[w]) { delete state.mistakes[w]; removed = true; }
    return removed;
  }

  // The mistake dictionary holds words that have no definition. It reuses the word-entry format.
  function mistakeStore(state) {
    if (!state.mistakes) state.mistakes = {};
    return { words: state.mistakes };
  }
  function lev(a, b) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > 2) return 3;
    let prev = [];
    for (let j = 0; j <= b.length; j++) prev.push(j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  function suggest(state, w) {
    const lim = w.length >= 6 ? 2 : 1;
    const out = [];
    for (const id of Object.keys(state.words)) {
      const d = lev(w, id);
      if (d > 0 && d <= lim) out.push([d, id]);
    }
    return out.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).slice(0, 3).map((x) => x[1]);
  }
  function importState(obj, base) {
    if (!obj || typeof obj !== 'object' || !obj.words || typeof obj.words !== 'object') {
      throw new Error('This does not look like an AEGIS export.');
    }
    const s = base || emptyState();
    if (!s.mistakes) s.mistakes = {};
    let count = 0;
    for (const k of Object.keys(obj.words)) {
      const e = obj.words[k] || {};
      try {
        addWord(s, e.word || k, {
          phonetic: e.phonetic, definitions: e.definitions, synonyms: e.synonyms,
          antonyms: e.antonyms, associations: e.associations, source: e.source
        });
        count++;
      } catch (_) { /* skip invalid entries */ }
    }
    if (obj.mistakes && typeof obj.mistakes === 'object') {
      const mk = { words: s.mistakes };
      for (const k of Object.keys(obj.mistakes)) {
        const e = obj.mistakes[k] || {};
        try {
          addWord(mk, e.word || k, { phonetic: e.phonetic, synonyms: e.synonyms, antonyms: e.antonyms, associations: e.associations, source: e.source });
          count++;
        } catch (_) { /* skip invalid entries */ }
      }
    }
    return { state: s, count };
  }

  // Online reference lookup (Free Dictionary API; Cambridge offers no open API, so it is linked instead).
  async function lookup(word, fetchImpl) {
    const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!f) return null;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
    try {
      const res = await f('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word),
        ctrl ? { signal: ctrl.signal } : undefined);
      if (!res || !res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) return null;
      const out = { phonetic: '', definitions: [], synonyms: [], antonyms: [] };
      const single = (x) => typeof x === 'string' && x.indexOf(' ') < 0;
      for (const e of data) {
        if (!out.phonetic) out.phonetic = e.phonetic || ((e.phonetics || []).map((p) => p.text).find(Boolean)) || '';
        for (const m of e.meanings || []) {
          out.synonyms.push(...(m.synonyms || []).filter(single));
          out.antonyms.push(...(m.antonyms || []).filter(single));
          for (const d of m.definitions || []) {
            if (out.definitions.length < 6 && d.definition) {
              out.definitions.push({ pos: m.partOfSpeech || '', text: d.definition, example: d.example || '' });
            }
            out.synonyms.push(...(d.synonyms || []).filter(single));
            out.antonyms.push(...(d.antonyms || []).filter(single));
          }
        }
      }
      out.synonyms = uniq(out.synonyms).slice(0, 12);
      out.antonyms = uniq(out.antonyms).slice(0, 8);
      return out.definitions.length ? out : null;
    } catch (_) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // ---------------------------------------------------------------- network
  function neighborsOf(net, id) {
    if (!net._adj) {
      const adj = new Map();
      for (const n of net.nodes) adj.set(n.id, []);
      for (const e of net.edges) {
        adj.get(e.source).push({ id: e.target, edge: e });
        adj.get(e.target).push({ id: e.source, edge: e });
      }
      Object.defineProperty(net, '_adj', { value: adj, enumerable: false });
    }
    return net._adj.get(id) || [];
  }

  function buildNetwork(state, opts) {
    opts = opts || {};
    const ids = Object.keys(state.words).sort();
    const nodes = new Map();
    const edges = new Map();
    const addNode = (id, kind) => {
      let n = nodes.get(id);
      if (!n) { n = { id, kind, degree: 0, strength: 0, cluster: 0 }; nodes.set(id, n); }
      return n;
    };
    const addEdge = (a, b, kind, weight, extra) => {
      if (a === b) return;
      const s = a < b ? a : b, t = a < b ? b : a, key = s + '|' + t;
      const e = edges.get(key);
      if (!e) {
        edges.set(key, Object.assign({ source: s, target: t, kind, weight, kinds: [kind] }, extra || {}));
      } else {
        if (!e.kinds.includes(kind)) e.kinds.push(kind);
        if (weight > e.weight) { e.weight = weight; e.kind = kind; }
        if (extra) Object.assign(e, extra);
      }
    };

    const info = {};
    for (const id of ids) {
      addNode(id, 'word');
      const en = state.words[id];
      const text = en.definitions.map((d) => d.text + ' ' + (d.example || '')).join(' ');
      info[id] = { stems: contentMap(text), self: stem(id) };
    }

    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i], b = ids[j], A = state.words[a], B = state.words[b];
        if (A.synonyms.includes(b) || B.synonyms.includes(a)) addEdge(a, b, 'synonym', 3);
        if (A.antonyms.includes(b) || B.antonyms.includes(a)) addEdge(a, b, 'antonym', 3);
        if (A.associations.includes(b) || B.associations.includes(a)) addEdge(a, b, 'association', 2.5);
        const aB = info[a].stems.has(info[b].self), bA = info[b].stems.has(info[a].self);
        if (aB || bA) addEdge(a, b, 'definition', 2, { note: aB ? a + ' mentions ' + b : b + ' mentions ' + a });
        const shared = [];
        for (const [s, surface] of info[a].stems) if (info[b].stems.has(s)) shared.push(surface);
        const union = info[a].stems.size + info[b].stems.size - shared.length;
        const jac = union ? shared.length / union : 0;
        if (shared.length >= 2 || jac >= 0.2) addEdge(a, b, 'meaning', clamp(0.6 + jac * 4, 0.6, 2), { shared });
      }
    }

    // Spelling-similar words (used by the mistake network, where there are no definitions to compare).
    if (opts.similar) {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          if (ids[i].length >= 4 && ids[j].length >= 4 && lev(ids[i], ids[j]) <= 2) addEdge(ids[i], ids[j], 'similar', 1.5);
        }
      }
    }

    // Ghost nodes: words several entries point at that the dictionary does not contain yet.
    const refs = new Map();
    for (const id of ids) {
      const en = state.words[id];
      for (const [arr, kind] of [[en.synonyms, 'synonym'], [en.antonyms, 'antonym'], [en.associations, 'association']]) {
        for (const r of arr) {
          if (state.words[r]) continue;
          let m = refs.get(r);
          if (!m) { m = new Map(); refs.set(r, m); }
          m.set(id, kind);
        }
      }
    }
    for (const [r, m] of refs) {
      if (m.size < 2) continue;
      addNode(r, 'ghost');
      for (const [id, kind] of m) addEdge(id, r, 'shared', 1.5, { via: kind });
    }

    // Constraint pass (Sudoku-style elimination): unconnected pairs with >= 2 common neighbours become candidates.
    const adj = new Map();
    for (const id of nodes.keys()) adj.set(id, new Set());
    for (const e of edges.values()) { adj.get(e.source).add(e.target); adj.get(e.target).add(e.source); }
    const candidates = [];
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i], b = ids[j];
        if (edges.has(a + '|' + b)) continue;
        const via = [];
        for (const x of adj.get(a)) if (adj.get(b).has(x)) via.push(x);
        if (via.length >= 2) candidates.push({ a, b, via: via.sort(), score: via.length });
      }
    }
    candidates.sort((x, y) => y.score - x.score || (x.a + x.b < y.a + y.b ? -1 : 1));
    for (const c of candidates.slice(0, opts.maxInferred || 12)) {
      addEdge(c.a, c.b, 'inferred', clamp(0.3 + 0.15 * c.score, 0.4, 1), { via: c.via });
    }

    const edgeList = Array.from(edges.values());
    for (const e of edgeList) {
      const s = nodes.get(e.source), t = nodes.get(e.target);
      s.degree++; t.degree++; s.strength += e.weight; t.strength += e.weight;
    }

    // Clusters by weighted label propagation (deterministic).
    const nodeIds = Array.from(nodes.keys()).sort();
    const label = new Map(nodeIds.map((id, i) => [id, i]));
    const nb = new Map(nodeIds.map((id) => [id, []]));
    for (const e of edgeList) {
      if (e.kind === 'inferred') continue;
      nb.get(e.source).push([e.target, e.weight]);
      nb.get(e.target).push([e.source, e.weight]);
    }
    for (let it = 0; it < 25; it++) {
      let changed = false;
      for (const id of nodeIds) {
        const tally = new Map();
        for (const [o, w] of nb.get(id)) { const l = label.get(o); tally.set(l, (tally.get(l) || 0) + w); }
        if (!tally.size) continue;
        let best = label.get(id), bw = tally.get(best) || 0;
        for (const [l, w] of tally) {
          if (w > bw + 1e-9 || (Math.abs(w - bw) < 1e-9 && l < best)) { best = l; bw = w; }
        }
        if (best !== label.get(id)) { label.set(id, best); changed = true; }
      }
      if (!changed) break;
    }
    const groups = new Map();
    for (const id of nodeIds) {
      const l = label.get(id);
      if (!groups.has(l)) groups.set(l, []);
      groups.get(l).push(id);
    }
    const clusters = Array.from(groups.values())
      .sort((a, b) => b.length - a.length || (a[0] < b[0] ? -1 : 1))
      .map((members, idx) => {
        const rank = members.slice().sort((x, y) => nodes.get(y).strength - nodes.get(x).strength || (x < y ? -1 : 1));
        const lead = rank.find((m) => nodes.get(m).kind === 'word') || rank[0];
        members.forEach((m) => { nodes.get(m).cluster = idx; });
        return { id: idx, label: lead, members: rank };
      });

    const nodeArr = Array.from(nodes.values());
    const wordCount = ids.length;
    const realEdges = edgeList.filter((e) => e.kind !== 'inferred').length;
    const n = nodeArr.length;
    return {
      nodes: nodeArr,
      edges: edgeList,
      clusters,
      stats: {
        words: wordCount,
        ghosts: n - wordCount,
        connections: realEdges,
        inferred: edgeList.length - realEdges,
        density: n > 1 ? +((2 * realEdges) / (n * (n - 1))).toFixed(3) : 0,
        clusters: clusters.filter((c) => c.members.length > 1).length
      }
    };
  }

  function shortestPath(net, a, b) {
    if (a === b) return [a];
    const prev = new Map([[a, null]]);
    const queue = [a];
    while (queue.length) {
      const cur = queue.shift();
      for (const { id } of neighborsOf(net, cur)) {
        if (prev.has(id)) continue;
        prev.set(id, cur);
        if (id === b) {
          const path = [b];
          let p = prev.get(b);
          while (p != null) { path.unshift(p); p = prev.get(p); }
          return path;
        }
        queue.push(id);
      }
    }
    return null;
  }

  // ------------------------------------------------------------ personality
  function personality(state, net) {
    const entries = Object.values(state.words);
    const n = entries.length;
    const base = {
      size: n, avgLength: 0, partsOfSpeech: {}, themes: [], contrast: 0, density: 0, clusters: 0,
      traits: ['unformed'], questionRate: 0.2, hub: null, name: 'Unformed voice'
    };
    if (!n) return base;

    base.avgLength = +(entries.reduce((s, e) => s + e.word.length, 0) / n).toFixed(1);
    for (const e of entries) {
      const pos = (e.definitions[0] && e.definitions[0].pos) || 'unknown';
      base.partsOfSpeech[pos] = (base.partsOfSpeech[pos] || 0) + 1;
    }
    const freq = new Map();
    for (const e of entries) {
      const seen = new Set();
      for (const d of e.definitions) {
        for (const [s, surface] of contentMap(d.text)) {
          if (seen.has(s) || s === stem(e.word)) continue;
          seen.add(s);
          const f = freq.get(s) || { surface, count: 0 };
          f.count++;
          freq.set(s, f);
        }
      }
    }
    const ranked = Array.from(freq.values()).sort((a, b) => b.count - a.count || (a.surface < b.surface ? -1 : 1));
    const repeated = ranked.filter((f) => f.count >= 2);
    base.themes = (repeated.length ? repeated : ranked).slice(0, 5).map((f) => f.surface);

    const syn = entries.reduce((s, e) => s + e.synonyms.length, 0);
    const ant = entries.reduce((s, e) => s + e.antonyms.length, 0);
    base.contrast = +(ant / (syn + ant + 1)).toFixed(2);
    base.density = net.stats.density;
    base.clusters = net.stats.clusters;
    const words = net.nodes.filter((x) => x.kind === 'word').sort((a, b) => b.strength - a.strength || (a.id < b.id ? -1 : 1));
    base.hub = words.length ? words[0].id : null;

    const traits = [];
    if (n < 5) traits.push('nascent');
    else if (n < 20) traits.push('growing');
    else traits.push('established');
    if (base.density >= 0.25) traits.push('associative');
    if (base.clusters >= 3) traits.push('multifaceted');
    if (base.contrast >= 0.2) traits.push('dialectical');
    traits.push(base.avgLength >= 7 ? 'ornate' : base.avgLength <= 5 ? 'plain-spoken' : 'measured');
    base.traits = traits;
    base.questionRate = +clamp(0.12 + base.contrast * 0.6 + (1 - Math.min(1, base.density * 2)) * 0.15, 0.1, 0.55).toFixed(2);
    base.name = base.hub ? 'The ' + base.hub + ' voice' : 'Unformed voice';
    return base;
  }

  // ------------------------------------------------------------ conversation
  const TEMPLATES = {
    synonym: [
      (a, b) => `I find ${a} and ${b} listed as synonyms. They may be useful ways to explore a similar idea.`,
      (a, b) => `${a} brings ${b} to mind; my dictionary lists them as synonyms.`
    ],
    antonym: [
      (a, b) => `My dictionary puts ${a} and ${b} in contrast. Looking at both might help us see the difference.`,
      (a, b) => `I find ${b} listed as an opposite of ${a}.`
    ],
    meaning: [
      (a, b, e) => `I notice ${a} and ${b} share words in their definitions, including ${list((e.shared || []).slice(0, 3))}.`,
      (a, b, e) => `${a} leads me to ${b}; their definitions share ${list((e.shared || []).slice(0, 2))}.`
    ],
    definition: [
      (a, b) => `I can connect ${a} and ${b} because one appears in the other's definition or example.`,
      (a, b) => `There is a link between ${a} and ${b} in my definitions or examples.`
    ],
    association: [
      (a, b) => `I also think of ${b}, because my dictionary records an association with ${a}.`,
      (a, b) => `${a} brings me to ${b}; they have a recorded association.`
    ],
    shared: [
      (a, b) => `${a} brings me to ${b}, a related word I do not have a definition for yet.`,
      (a, b) => `I found a reference to ${b} near ${a}, though ${b} is not in my dictionary yet.`
    ],
    inferred: [
      (a, b, e) => `I wonder if ${a} and ${b} are related: they share ${list((e.via || []).slice(0, 3))} as neighbours. That is a possibility, not a confirmed link.`,
      (a, b, e) => `${a} and ${b} share ${list((e.via || []).slice(0, 2))} as neighbours, so there may be a connection worth exploring.`
    ]
  };
  const QUESTIONS = [
    (a, b) => `What do you think connects ${a} and ${b}?`,
    (a, b) => `How might ${a} change the way we think about ${b}?`,
    (a, b) => `Would you like to explore how ${a} relates to ${b}?`
  ];

  function sentenceFor(a, b, e, prof, rng) {
    if (e.kind !== 'shared' && rng() < prof.questionRate) return pick(rng, QUESTIONS)(a, b);
    return cap(pick(rng, TEMPLATES[e.kind] || TEMPLATES.association)(a, b, e));
  }
  function firstDefinition(state, id) {
    const en = state.words[id];
    if (!en || !en.definitions.length) return '';
    return en.definitions[0].text.replace(/[.\s]+$/, '');
  }

  function speak(state, net, prof, opts) {
    opts = opts || {};
    const rng = makeRng(opts.seed);
    const count = opts.count || 4;
    const wordNodes = net.nodes.filter((n) => n.kind === 'word');
    if (!wordNodes.length) return ['My dictionary is empty. Teach me a word with ./w$add <word>.'];
    const nodeMap = new Map(net.nodes.map((n) => [n.id, n]));
    const out = [];
    if (wordNodes.length < 3) {
      out.push('I only know ' + wordNodes.length + ' word' + (wordNodes.length === 1 ? '' : 's') + ' so far, so I speak carefully.');
    }
    let cur = opts.from && state.words[opts.from] ? opts.from : weightedPick(rng, wordNodes, (n) => 1 + n.strength).id;
    const visited = new Set([cur]);
    let guard = 0;
    while (out.length < count && guard++ < count * 8) {
      const all = neighborsOf(net, cur).filter((x) => x.id !== cur);
      let cands = all.filter((x) => !visited.has(x.id));
      if (!cands.length) cands = all;
      const node = nodeMap.get(cur);
      const cl = net.clusters[node.cluster];
      if (out.length > 0 && cl && cl.members.length >= 3 && rng() < 0.2) {
        const others = cl.members.filter((m) => m !== cl.label && state.words[m]).slice(0, 3);
        if (others.length >= 2) {
          out.push(cap('around ' + cl.label + ', ' + list(others) + ' gather into one pattern.'));
          cur = cl.label; visited.add(cur);
          continue;
        }
      }
      if (!cands.length) {
        const def = firstDefinition(state, cur);
        out.push(def ? cap(cur + ' means ' + def.charAt(0).toLowerCase() + def.slice(1) + '.') : cap(cur + ' waits for a connection.'));
        const fresh = wordNodes.filter((n) => !visited.has(n.id));
        if (!fresh.length) break;
        cur = pick(rng, fresh).id; visited.add(cur);
        continue;
      }
      const next = weightedPick(rng, cands, (x) =>
        x.edge.weight * (x.edge.kind === 'antonym' ? 1 + prof.contrast * 2 : 1) * (x.edge.kind === 'inferred' ? 0.7 : 1));
      out.push(sentenceFor(cur, next.id, next.edge, prof, rng));
      visited.add(next.id);
      if (nodeMap.get(next.id).kind === 'word') cur = next.id;
    }
    if (out.length >= 3 && prof.themes.length && rng() < 0.4) {
      out[out.length - 1] = 'Underneath it all I keep returning to ' + pick(rng, prof.themes) + '.';
    }
    return out;
  }

  function think(state, net, opts) {
    opts = opts || {};
    const rng = makeRng(opts.seed);
    const words = net.nodes.filter((node) => node.kind === 'word');
    if (!words.length) return ['My dictionary is empty. Add a word and I can start exploring its connections.'];

    let current = opts.from && state.words[opts.from] ? opts.from : weightedPick(rng, words, (node) => 1 + node.strength).id;
    const visited = [current];
    const definition = firstDefinition(state, current);
    const lines = [definition
      ? 'I will start with ' + current + '. In my dictionary, it means ' + definition + '.'
      : 'I will start with ' + current + ', though I do not have a definition for it yet.'];
    const limit = Math.max(1, Math.min(4, opts.count || 3));
    while (visited.length <= limit) {
      const candidates = neighborsOf(net, current).filter(({ id }) => state.words[id] && !visited.includes(id));
      if (!candidates.length) break;
      const next = weightedPick(rng, candidates, ({ edge }) => edge.weight * (edge.kind === 'inferred' ? 0.7 : 1));
      const edge = next.edge;
      const a = current, b = next.id;
      if (edge.kind === 'synonym') lines.push('That brings me to ' + b + ': my dictionary lists it as a synonym of ' + a + '.');
      else if (edge.kind === 'antonym') lines.push('I can also consider ' + b + ', because my dictionary records it as an opposite of ' + a + '.');
      else if (edge.kind === 'association') lines.push('From there I find ' + b + ': someone recorded an association between it and ' + a + '.');
      else if (edge.kind === 'definition') lines.push('I notice a connection to ' + b + ' because the definition or example for ' + (edge.note || (a + ' mentions ' + b)) + '.');
      else if (edge.kind === 'meaning') lines.push('I am drawn to ' + b + ' because its definition and ' + a + '\'s share ' + list((edge.shared || []).slice(0, 3)) + '.');
      else if (edge.kind === 'inferred') lines.push('I wonder if ' + a + ' and ' + b + ' might be related: they share ' + list((edge.via || []).slice(0, 3)) + ' as neighbours. That is a possibility, not a confirmed meaning.');
      else lines.push('I can follow a ' + edge.kind + ' link from ' + a + ' to ' + b + '.');
      current = b;
      visited.push(current);
    }
    if (visited.length === 1) lines.push('I cannot find a connection to another defined word yet. A related word could give me somewhere to go.');

    const suggestions = [];
    for (const id of visited) {
      const entry = state.words[id];
      for (const [items, relation] of [[entry.synonyms, 'synonym'], [entry.antonyms, 'opposite'], [entry.associations, 'association']]) {
        for (const word of items) {
          if (!state.words[word] && !suggestions.some((item) => item.word === word)) suggestions.push({ word, id, relation });
        }
      }
    }
    if (suggestions.length) {
      const examples = suggestions.slice(0, 3).map(({ word, id, relation }) => word + ' (' + relation + ' of ' + id + ')');
      lines.push('Words we could explore next: ' + list(examples) + '. They are recorded references, not yet defined in my dictionary.');
    } else {
      lines.push('I have no new related words to suggest from these entries yet.');
    }
    return lines;
  }

  function reply(state, net, prof, input, opts) {
    opts = opts || {};
    const raw = String(input || '').trim();
    const toks = tokens(raw).map(norm).filter(Boolean);
    const n = Object.keys(state.words).length;
    if (!n) return { text: 'My dictionary is empty. Teach me a word with ./w$add <word>.', lines: [] };
    if (/^(hi|hello|hey|hallo|moin)\b/i.test(raw) && toks.length <= 3) {
      return { text: 'Hello. I know ' + n + ' word' + (n === 1 ? '' : 's') + ' so far. Ask me about one, or choose Think aloud and we can explore together.', lines: [] };
    }
    let known = uniq(toks.filter((t) => state.words[t]));
    if (!known.length) {
      const stems = new Set(toks.map(stem));
      known = Object.keys(state.words).filter((id) => stems.has(stem(id)));
    }
    const unknown = uniq(toks.filter((t) => !STOP.has(t) && t.length > 2 && !state.words[t] && !known.includes(t))).slice(0, 3);
    const lines = [];
    if (known.length && /\b(what|define|definition|meaning|mean)\b/i.test(raw)) {
      const d = firstDefinition(state, known[0]);
      if (d) lines.push(cap(known[0] + ' — ' + d + '.'));
    }
    lines.push(...speak(state, net, prof, { from: known[0], count: known.length ? 3 : 2, seed: opts.seed }));
    if (known.length >= 2) {
      const path = shortestPath(net, known[0], known[1]);
      lines.push(path ? 'From ' + known[0] + ' to ' + known[1] + ': ' + path.join(' → ') + '.'
        : 'I cannot yet find a path from ' + known[0] + ' to ' + known[1] + '. Another word might bridge them.');
    }
    if (unknown.length) {
      lines.push('I do not know ' + unknown.map((u) => '"' + u + '"').join(', ') + ' yet. ./w$add ' + unknown[0] + ' would teach me.');
    }
    return { text: lines.join(' '), lines };
  }

  // ---------------------------------------------------------------- commands

  const HELP = [
    'AEGIS — Command guide',
    '',
    ...[
      ['Command', 'Purpose'],
      ['-------', '-------'],
      ['./w$add <word>', 'Add a word; look up its definition.'],
      ['./w$add <word> -d "meaning"', 'Supply your own definition.'],
      ['./w$dictionary [filter]', 'List or filter stored words.'],
      ['./w/net', 'Explore the semantic network.'],
      ['./w$definition <word1> <word2>', 'Explain a connection and its evidence.'],
      ['./w$transcript <YouTube URL>', 'Build a 3D word graph from captions.'],
      ['./w -dictionary', 'List words without definitions.'],
      ['./w -net', 'Explore their separate network.'],
      ['./w/conversation [message]', 'Generate a message or chat.'],
      ['profile', 'View the linguistic profile.'],
      ['remove <word>', 'Delete a word.'],
      ['export', 'Print dictionary JSON.'],
      ['help or ?', 'Show this guide.']
    ].map(([command, purpose]) => command.padEnd(34) + '| ' + purpose),
    '',
    'Add options:',
    '  -s synonyms  ·  -a antonyms  ·  -r related words',
    '  --offline skips the online lookup.',
    '  Separate list items with commas, without spaces.',
    '  Definition and relationship options apply to the first word added.',
    '',
    '<word> = required; [filter/message] = optional.',
    'Quote multi-word entries and definitions.',
    'Use the Export button to download a backup before Reset.',
    "",
    "MYTH — WEB HELP",
    "  Click Myth · Help in the bottom-right corner.",
    "  Pick a topic or ask a question about using AEGIS.",
    "  After two console errors within 45 seconds, Myth may offer help.",
    "  The help window opens only if you click. Myth does not read or save command text.",
  ].join('\n');

  const ALIASES = {
    'w$definition': 'definition', definition: 'definition',
    'w$add': 'add', add: 'add',
    'w$dictionary': 'dictionary', dictionary: 'dictionary', dict: 'dictionary',
    'w/net': 'net', net: 'net', network: 'net',
    'w/conversation': 'conversation', conversation: 'conversation', talk: 'conversation', chat: 'conversation',
    w: 'mistakes', mistakes: 'mistakes',
    'w-net': 'mistakes-net', 'w-dictionary': 'mistakes-dictionary',
    profile: 'profile', personality: 'profile',
    remove: 'remove', rm: 'remove', delete: 'remove',
    export: 'export', help: 'help', '?': 'help'
  };

  function splitArgs(s) {
    const out = [];
    const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let m;
    while ((m = re.exec(s))) out.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
    return out;
  }
  const csv = (s) => String(s || '').split(/[,;]/).map(norm).filter(Boolean);

  async function cmdAdd(state, rest, ctx) {
    const args = splitArgs(rest);
    const words = [];
    const opt = { def: null, syn: [], ant: [], rel: [], offline: false };
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-d' || a === '--def') opt.def = args[++i] || '';
      else if (a === '-s' || a === '--syn') opt.syn = csv(args[++i]);
      else if (a === '-a' || a === '--ant') opt.ant = csv(args[++i]);
      else if (a === '-r' || a === '--rel') opt.rel = csv(args[++i]);
      else if (a === '--offline') opt.offline = true;
      else if (/^--?[a-z]/i.test(a)) return { ok: false, text: 'Unknown option ' + a + '. Type "help" for usage.', view: null };
      else words.push(a);
    }
    if (!words.length) {
      return { ok: false, text: 'Usage: ./w$add <word> [-d "definition"] [-s syn,syn] [-a ant,ant] [-r related,related] [--offline]', view: null };
    }
    const mk = mistakeStore(state);
    const report = [];
    const added = [];
    for (let wi = 0; wi < words.length; wi++) {
      const w = norm(words[wi]);
      if (!w) { report.push({ skipped: words[wi] }); continue; }
      const manual = wi === 0
        ? { definitions: opt.def ? [{ text: opt.def }] : [], synonyms: opt.syn, antonyms: opt.ant, associations: opt.rel, source: 'user' }
        : { source: 'user' };
      const prior = mk.words[w];
      const res = addWord(state, w, manual);
      const wasMistake = !!prior;
      if (prior) {
        addWord(state, w, { phonetic: prior.phonetic, synonyms: prior.synonyms, antonyms: prior.antonyms, associations: prior.associations });
        delete mk.words[w];
      }
      let looked = false, found = false;
      if (!opt.offline && state.words[w].definitions.length === 0) {
        looked = true;
        const online = await lookup(w, ctx.fetch);
        if (online) { found = true; addWord(state, w, Object.assign({}, online, { source: 'user' })); }
      }
      let mistake = false;
      if (!state.words[w].definitions.length) {
        const en = state.words[w];
        delete state.words[w];
        addWord(mk, w, { phonetic: en.phonetic, synonyms: en.synonyms, antonyms: en.antonyms, associations: en.associations, source: 'user' });
        mistake = true;
      }
      added.push(w);
      report.push({ w, isNew: res.isNew && !wasMistake, wasMistake, looked, found, mistake });
    }
    if (ctx.save) ctx.save();
    const net = buildNetwork(state);
    const mnet = buildNetwork(mk, { similar: true });
    const lines = [];
    for (const r of report) {
      if (r.skipped !== undefined) { lines.push('! skipped "' + r.skipped + '" (not a valid word)'); continue; }
      if (r.mistake) {
        const en = mk.words[r.w];
        lines.push('? ' + r.w + '  → mistake dictionary (no definition' + (r.looked ? ' found' : ' given') + ')');
        if (en.synonyms.length) lines.push('    synonyms: ' + en.synonyms.slice(0, 8).join(', '));
        if (en.antonyms.length) lines.push('    antonyms: ' + en.antonyms.slice(0, 6).join(', '));
        const nb = neighborsOf(mnet, r.w).slice().sort((x, y) => y.edge.weight - x.edge.weight).slice(0, 6);
        if (nb.length) lines.push('    links: ' + nb.map((x) => x.id + ' (' + x.edge.kind + ')').join(', '));
        const sug = suggest(state, r.w);
        if (sug.length) lines.push('    did you mean: ' + sug.join(', ') + '?');
        lines.push('    give it a meaning: ./w$add ' + r.w + ' -d "…"   ·   see them: ./w -dictionary, ./w -net');
        continue;
      }
      const en = state.words[r.w];
      lines.push((r.isNew ? '+ ' : '~ ') + r.w + (en.phonetic ? '  ' + en.phonetic : '') +
        (r.wasMistake ? '  (moved out of the mistake dictionary)' : r.isNew ? '  (new)' : '  (updated)'));
      en.definitions.slice(0, 2).forEach((d) => lines.push('    ' + (d.pos ? d.pos + ': ' : '') + trunc(d.text, 110)));
      if (en.synonyms.length) lines.push('    synonyms: ' + en.synonyms.slice(0, 8).join(', '));
      if (en.antonyms.length) lines.push('    antonyms: ' + en.antonyms.slice(0, 6).join(', '));
      const nb = neighborsOf(net, r.w).slice().sort((x, y) => y.edge.weight - x.edge.weight).slice(0, 6);
      lines.push('    links: ' + (nb.length ? nb.map((x) => x.id + ' (' + x.edge.kind + ')').join(', ') : 'none yet — the network grows as related words arrive'));
      lines.push('    reference: ' + cambridgeUrl(r.w));
    }
    const anyMain = report.some((r) => r.w && !r.mistake);
    return { ok: added.length > 0, text: lines.join('\n'), view: anyMain ? 'net' : 'mistake-net', added };
  }

  function cmdDictionary(state, rest) {
    const total = Object.keys(state.words).length;
    const filter = norm(rest);
    const ids = Object.keys(state.words).sort().filter((id) => !filter || id.includes(filter));
    if (!ids.length) {
      return { ok: true, view: 'dictionary', text: total ? 'No words match "' + rest + '".' : 'The dictionary is empty. Add a word with: ./w$add <word>' };
    }
    const lines = ['Dictionary — ' + ids.length + (filter ? ' matching' : '') + ' word' + (ids.length === 1 ? '' : 's')];
    for (const id of ids) {
      const d = state.words[id].definitions[0];
      lines.push('  ' + id.padEnd(16) + (d ? (d.pos ? '[' + d.pos + '] ' : '') + trunc(d.text, 70) : '(no definition yet)'));
    }
    const nm = Object.keys(state.mistakes || {}).length;
    if (nm) lines.push('', nm + ' word' + (nm === 1 ? '' : 's') + ' without a definition: ./w -dictionary');
    return { ok: true, view: 'dictionary', text: lines.join('\n') };
  }

  function cmdNet(state, o) {
    o = o || {};
    const net = buildNetwork(state, o.similar ? { similar: true } : {});
    const s = net.stats;
    if (!s.words) return { ok: true, view: o.view || 'net', text: o.empty || 'The network is empty. Add words with: ./w$add <word>' };
    const L = [];
    L.push((o.title || 'Semantic network') + ' — ' + s.words + ' words, ' + s.ghosts + ' bridging words, ' + s.connections + ' connections (density ' + s.density + ')');
    L.push('');
    L.push('Clusters:');
    net.clusters.filter((c) => c.members.length > 1).forEach((c, i) => {
      L.push('  ' + (i + 1) + '. [' + c.label + '] ' + c.members.join(', '));
    });
    const lone = net.clusters.filter((c) => c.members.length === 1).map((c) => c.members[0]);
    if (lone.length) L.push('  unconnected: ' + lone.join(', '));
    const hubs = net.nodes.filter((n) => n.kind === 'word').sort((a, b) => b.strength - a.strength || (a.id < b.id ? -1 : 1)).slice(0, 5).filter((n) => n.strength > 0);
    if (hubs.length) { L.push(''); L.push('Hubs: ' + hubs.map((h) => h.id + ' (' + h.strength.toFixed(1) + ')').join(', ')); }
    const strong = net.edges.filter((e) => e.kind !== 'inferred').sort((a, b) => b.weight - a.weight).slice(0, 6);
    if (strong.length) {
      L.push(''); L.push('Strongest connections:');
      strong.forEach((e) => L.push('  ' + e.source + ' ── ' + e.kind + ' ── ' + e.target));
    }
    const inf = net.edges.filter((e) => e.kind === 'inferred');
    if (inf.length) {
      L.push(''); L.push('Inferred patterns (constraint pass):');
      inf.slice(0, 6).forEach((e) => L.push('  ' + e.source + ' ~ ' + e.target + '   via ' + e.via.join(', ')));
    }
    L.push(''); L.push('Adjacency:');
    for (const n of net.nodes.filter((x) => x.kind === 'word')) {
      const nb = neighborsOf(net, n.id).filter((x) => x.edge.kind !== 'inferred');
      L.push('  ' + n.id + ' → ' + (nb.length ? nb.map((x) => x.id + ' (' + x.edge.kind + ')').join(', ') : '—'));
    }
    return { ok: true, view: o.view || 'net', text: L.join('\n') };
  }

  function cmdMistakes(state, rest) {
    const parts = String(rest || '').trim().split(/\s+/);
    const mode = (parts[0] || '').toLowerCase().replace(/^-+/, '');
    const mk = mistakeStore(state);
    if (mode === 'net' || mode === 'network') {
      return cmdNet(mk, { title: 'Mistake network', view: 'mistake-net', similar: true, empty: 'The mistake dictionary is empty. Words added without a definition end up here.' });
    }
    if (mode === 'dictionary' || mode === 'dict') {
      const filter = norm(parts.slice(1).join(' '));
      const ids = Object.keys(mk.words).sort().filter((id) => !filter || id.includes(filter));
      if (!ids.length) return { ok: true, view: 'mistake-dictionary', text: Object.keys(mk.words).length ? 'No mistakes match "' + parts.slice(1).join(' ') + '".' : 'The mistake dictionary is empty. Words added without a definition end up here.' };
      const lines = ['Mistake dictionary — ' + ids.length + (filter ? ' matching' : '') + ' word' + (ids.length === 1 ? '' : 's') + ' without a definition'];
      for (const id of ids) {
        const en = mk.words[id];
        const rel = en.synonyms.concat(en.antonyms, en.associations).slice(0, 4).join(', ');
        const sug = suggest(state, id);
        lines.push('  ' + id.padEnd(16) + (rel ? 'related: ' + rel : 'no relations yet') + (sug.length ? '   · did you mean: ' + sug.join(', ') + '?' : ''));
      }
      lines.push('', 'Give one a meaning with: ./w$add <word> -d "…"');
      return { ok: true, view: 'mistake-dictionary', text: lines.join('\n') };
    }
    return { ok: false, view: null, text: 'Usage: ./w -dictionary   (words without a definition)\n       ./w -net          (their own network)' };
  }

  function cmdProfile(state) {
    const net = buildNetwork(state);
    const p = personality(state, net);
    const L = ['Linguistic profile — ' + p.name];
    L.push('  vocabulary: ' + p.size + ' words · average length ' + p.avgLength + ' · clusters ' + p.clusters + ' · density ' + p.density);
    L.push('  traits: ' + p.traits.join(', '));
    if (p.themes.length) L.push('  recurring themes: ' + p.themes.join(', '));
    const pos = Object.keys(p.partsOfSpeech).map((k) => k + ' ' + p.partsOfSpeech[k]).join(', ');
    if (pos) L.push('  parts of speech: ' + pos);
    L.push('  contrast: ' + p.contrast + ' · question rate: ' + p.questionRate);
    return { ok: true, view: 'profile', text: L.join('\n') };
  }




  function cmdDefinition(state, rest) {
    const respond = (text, ok = true) => ({ ok, text, view: null });
    const args = splitArgs(rest).map(norm);

    if (args.length !== 2 || args.some(word => !word)) {
      return respond([
        'Explain a connection',
        '',
        'Enter two words:',
        './w$definition "first word" "second word"',
        '',
        'You can also click a line between two words.'
      ].join('\n'), false);
    }

    const [a, b] = args;
    if (a === b) {
      return respond('Choose two different words to compare.', false);
    }

    const network = buildNetwork(state, { similar: true });
    const ids = new Set(network.nodes.map(node => node.id));
    const missing = args.filter(word => !ids.has(word));

    if (missing.length) {
      return respond([
        'Cannot explain this connection yet',
        '',
        'Not in this network: ' + missing.join(', '),
        'Check the spelling or add the missing words first.'
      ].join('\n'), false);
    }

    const edge = network.edges.find(edge =>
      (edge.source === a && edge.target === b) ||
      (edge.source === b && edge.target === a)
    );

    const heading = a + ' ↔ ' + b;
    if (!edge) {
      return respond([
        heading,
        '',
        'CONNECTION',
        'No direct link appears in the current network.',
        '',
        'WHAT THIS MEANS',
        'The graph has not connected these words directly.',
        'They may still be related; no direct link does not mean no relationship.'
      ].join('\n'));
    }

    const kinds = new Set(edge.kinds || [edge.kind]);
    const inferred = kinds.has('inferred');
    const stored = ['synonym', 'antonym', 'association', 'shared']
      .some(kind => kinds.has(kind));
    const automatic = ['definition', 'meaning', 'similar']
      .some(kind => kinds.has(kind));
    const reasons = [];

    for (const [from, to] of [[a, b], [b, a]]) {
      const entry = state.words[from];
      if (!entry) continue;

      for (const [field, explanation] of [
        ['synonyms', 'a synonym — a word with a similar meaning'],
        ['antonyms', 'an antonym — a word with an opposite meaning'],
        ['associations', 'a related word — the type of relationship is not specified']
      ]) {
        if ((entry[field] || []).includes(to)) {
          reasons.push('The entry for "' + from + '" lists "' +
            to + '" as ' + explanation + '.');
        }
      }
    }

    if (kinds.has('definition')) {
      reasons.push(
        'One word is mentioned in the other’s definition or example.' +
        (edge.note ? ' Recorded match: ' + edge.note + '.' : '') +
        ' The matcher uses word stems, so word endings may differ.'
      );
    }

    if (kinds.has('meaning')) {
      const shared = Array.isArray(edge.shared) ? edge.shared : [];
      reasons.push(
        'Their definitions or examples use some of the same vocabulary.' +
        (shared.length ? ' Matching words: ' + shared.join(', ') + '.' : '') +
        ' This may indicate a shared topic, not the same meaning.'
      );
    }

    if (kinds.has('shared')) {
      reasons.push(
        'One word has no dictionary entry of its own, but at least two ' +
        'stored words reference it. The graph includes it as a bridge.'
      );
    }

    if (kinds.has('similar')) {
      reasons.push(
        'Their spellings are similar: both words have at least four ' +
        'characters, and at most two character edits separate them.' +
        ' Similar spelling alone does not establish a shared meaning.'
      );
    }

    if (inferred) {
      const via = Array.isArray(edge.via) ? edge.via : [];
      reasons.push(
        'The words have at least two neighbors in common.' +
        (via.length ? ' Shared neighbors: ' + via.join(', ') + '.' : '')
      );
      reasons.push(
        'The graph used those shared neighbors to suggest this link. ' +
        'It has not identified a confirmed semantic relationship.'
      );
    }

    const status = inferred
      ? 'Suggested link — not confirmed.'
      : stored && automatic
        ? 'Dictionary references and automatic matches connect these words.'
        : stored
          ? 'Dictionary references connect these words.'
          : 'An automatic text or spelling match connects these words.';

    const interpretation = inferred
      ? 'Treat this as a possible connection to investigate, not an established fact.'
      : stored && automatic
        ? 'The dictionary records a relationship, and the graph also found a pattern. ' +
          'Neither independently verifies that the relationship is correct.'
        : stored
          ? 'This shows what the dictionary records. The relationship has not been independently verified.'
          : 'This is a pattern detected by the graph, not proof that the words have similar meanings.';

    const lines = [
      heading,
      '',
      '1. CONNECTION',
      status,
      '',
      '2. WHY THEY ARE LINKED'
    ];

    if (!reasons.length) {
      reasons.push('The network records this link, but no detailed evidence is available.');
    }
    reasons.forEach(reason => lines.push('• ' + reason));

    lines.push(
      '',
      '3. WHAT THIS MEANS',
      interpretation,
      '',
      '4. WORD DEFINITIONS'
    );

    for (const word of [a, b]) {
      const entry = state.words[word];
      const definitions = entry && entry.definitions || [];
      lines.push('', word);

      if (!definitions.length) {
        lines.push('  No definition is stored.');
        continue;
      }

      definitions.forEach((definition, index) => {
        lines.push('  ' + (index + 1) + '. ' + definition.text);
        if (definition.example) {
          lines.push('     Example: ' + definition.example);
        }
      });
    }

    return respond(lines.join('\n'));
  }

  async function runCommand(line, ctx) {
    const state = ctx.state;
    const m = String(line || '').trim().match(/^(\S+)\s*([\s\S]*)$/);
    if (!m) return { ok: true, text: HELP, view: null };
    const key = m[1].replace(/^\.\//, '').toLowerCase();
    const rest = m[2].trim();
    const cmd = ALIASES[key];
    if (!cmd) return { ok: false, text: 'Unknown command: ' + m[1] + '\nType "help" to see what AEGIS understands.', view: null };
    try {
      switch (cmd) {
        case 'add': return await cmdAdd(state, rest, ctx);
        case 'dictionary': return cmdDictionary(state, rest);
        case 'definition': return cmdDefinition(state, rest);
        case 'net': return cmdNet(state);
        case 'mistakes': return cmdMistakes(state, rest);
        case 'mistakes-net': return cmdMistakes(state, 'net');
        case 'mistakes-dictionary': return cmdMistakes(state, 'dictionary ' + rest);
        case 'profile': return cmdProfile(state);
        case 'conversation': {
          const net = buildNetwork(state);
          const prof = personality(state, net);
          if (!rest) return { ok: true, view: 'conversation', text: think(state, net).join(' ') };
          return { ok: true, view: 'conversation', text: reply(state, net, prof, rest).text };
        }
        case 'remove': {
          if (!rest) return { ok: false, text: 'Usage: remove <word>', view: null };
          const ok = removeWord(state, rest);
          if (ok && ctx.save) ctx.save();
          return { ok, view: 'net', text: ok ? '− removed ' + norm(rest) : '"' + rest + '" is not in either dictionary.' };
        }
        case 'export': return { ok: true, view: null, text: JSON.stringify(state, null, 2) };
        default: return { ok: true, text: HELP, view: null };
      }
    } catch (err) {
      return { ok: false, text: 'Error: ' + (err && err.message ? err.message : err), view: null };
    }
  }

  return {
    version: '1.1.0', HELP,
    norm, tokens, stem, cambridgeUrl,
    emptyState, addWord, removeWord, importState, lookup, suggest,
    buildNetwork, neighborsOf, shortestPath, personality, speak, think, reply, runCommand
  };
});
