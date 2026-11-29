#!/usr/bin/env bash
#
# setup-aegis.sh — builds the complete AEGIS project (CLI + web app for Vercel) and optionally commits/pushes it to GitHub.
#
# Recommended use (inside a clone of your GitHub repo):
#     git clone https://github.com/<you>/<repo>.git && cd <repo>
#     bash /path/to/setup-aegis.sh --push
#
# Options:
#     --dir DIR    create the project in DIR instead of the current directory
#     --push       after committing, pull --rebase and push to the "origin" remote
#     --no-git     only write files (no git init / add / commit)
#     --no-test    skip the offline smoke test
#     -h, --help   show this help
#
# Safe to re-run: it overwrites only the files it owns, never your README (it appends a Quick start section once).
# Requires: bash 3.2+, git (unless --no-git). Node.js 18+ is needed to run, not to generate.

set -euo pipefail

DIR="."
DO_PUSH=0
DO_GIT=1
DO_TEST=1

die()  { echo "error: $*" >&2; exit 1; }
warn() { echo "warning: $*" >&2; }
usage() { sed -n '3,17p' "$0" | sed 's/^# \{0,1\}//'; }

while [ $# -gt 0 ]; do
  case "$1" in
    --dir)     [ $# -ge 2 ] || die "--dir needs a value"; DIR="$2"; shift 2 ;;
    --push)    DO_PUSH=1; shift ;;
    --no-git)  DO_GIT=0; shift ;;
    --no-test) DO_TEST=0; shift ;;
    -h|--help) usage; exit 0 ;;
    *)         echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

mkdir -p "$DIR"
cd "$DIR"
echo "Building AEGIS in $(pwd)"

put() {
  mkdir -p "$(dirname "$1")"
  cat > "$1"
  echo "  wrote $1"
}

put 'package.json' <<'AEGIS_FILE_END_7f3a9c'
{
  "name": "aegis",
  "version": "1.0.0",
  "description": "AEGIS — Adaptive Emergent Graph & Intelligence System: an experimental language and cognition research project.",
  "private": true,
  "license": "MIT",
  "engines": { "node": ">=18" },
  "bin": { "aegis": "bin/aegis.js" },
  "scripts": {
    "start": "node scripts/serve.js",
    "cli": "node bin/aegis.js",
    "test": "node test/smoke.test.js"
  }
}
AEGIS_FILE_END_7f3a9c

put 'vercel.json' <<'AEGIS_FILE_END_7f3a9c'
{
  "framework": null,
  "installCommand": null,
  "buildCommand": null,
  "outputDirectory": "public",
  "cleanUrls": true
}
AEGIS_FILE_END_7f3a9c

put 'bin/aegis.js' <<'AEGIS_FILE_END_7f3a9c'
#!/usr/bin/env node
'use strict';
/*
 * AEGIS CLI.
 *   node bin/aegis.js add meaning -d "what a word stands for"
 *   node bin/aegis.js dictionary | net | conversation ["message"] | profile | seed | help
 *   node bin/aegis.js            (interactive shell; accepts ./w$add, ./w$dictionary, ./w/net, ./w/conversation)
 * Data is stored in data/aegis.json (override with AEGIS_DATA=/path/file.json).
 */
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const E = require('../public/engine.js');

const DATA = process.env.AEGIS_DATA || path.join(__dirname, '..', 'data', 'aegis.json');
const SEED = path.join(__dirname, '..', 'public', 'seed.json');

function load() {
  try {
    return E.importState(JSON.parse(fs.readFileSync(DATA, 'utf8'))).state;
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('warning: could not read ' + DATA + ' (' + e.message + '); starting empty.');
    return E.emptyState();
  }
}
function save(state) {
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  const tmp = DATA + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, DATA);
}

async function main() {
  const args = process.argv.slice(2);
  const state = load();
  const ctx = { state, save: () => save(state), fetch: typeof fetch === 'function' ? fetch : null };

  if (args.length) {
    if (args[0] === 'seed') {
      const res = E.importState(JSON.parse(fs.readFileSync(SEED, 'utf8')), state);
      save(state);
      console.log('Loaded ' + res.count + ' starter words into ' + DATA);
      return;
    }
    const line = args.map((a) => (/\s/.test(a) && !/["']/.test(a) ? '"' + a + '"' : a)).join(' ');
    const r = await E.runCommand(line, ctx);
    console.log(r.text);
    process.exitCode = r.ok ? 0 : 1;
    return;
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'aegis> ' });
  console.log('AEGIS — type "help" for commands, "exit" to leave.');
  rl.prompt();
  for await (const line of rl) {
    const t = line.trim();
    if (t === 'exit' || t === 'quit') break;
    if (t) console.log((await E.runCommand(t, ctx)).text);
    rl.prompt();
  }
  rl.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
AEGIS_FILE_END_7f3a9c

put 'scripts/serve.js' <<'AEGIS_FILE_END_7f3a9c'
'use strict';
// Tiny static server for local development: npm start  ->  http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'public');
const port = process.env.PORT || 3000;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch (e) { res.writeHead(400); return res.end('Bad request'); }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}).listen(port, () => console.log('AEGIS running at http://localhost:' + port));
AEGIS_FILE_END_7f3a9c

put 'test/smoke.test.js' <<'AEGIS_FILE_END_7f3a9c'
'use strict';
// Offline smoke test: node test/smoke.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('../public/engine.js');

(async () => {
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'seed.json'), 'utf8'));
  const { state, count } = E.importState(seed);
  assert.strictEqual(count, 13, 'seed imports 13 words');

  const net = E.buildNetwork(state);
  assert.ok(net.stats.connections > 10, 'network has connections');
  assert.ok(net.stats.clusters >= 1, 'network has clusters');
  assert.ok(net.nodes.some((n) => n.kind === 'ghost'), 'bridging words appear');
  assert.ok(net.edges.some((e) => e.kind === 'synonym'), 'synonym edges exist');
  assert.ok(net.edges.some((e) => e.kind === 'antonym'), 'antonym edges exist');
  JSON.stringify(net); // must be serialisable

  const prof = E.personality(state, net);
  assert.strictEqual(prof.size, 13);
  assert.ok(prof.traits.length > 0 && prof.name.length > 0);

  const a = E.speak(state, net, prof, { count: 4, seed: 7 });
  const b = E.speak(state, net, prof, { count: 4, seed: 7 });
  assert.deepStrictEqual(a, b, 'seeded generation is deterministic');
  assert.strictEqual(a.length, 4);

  const r = E.reply(state, net, prof, 'what is pattern and chaos? also blorf');
  assert.ok(/Pattern/.test(r.text) && /blorf/.test(r.text), 'reply mentions known and unknown words');
  assert.ok(E.shortestPath(net, 'meaning', 'memory'), 'a path exists between meaning and memory');

  // commands (offline: fetch is stubbed to fail, as it would be without internet)
  const ctx = { state: E.emptyState(), save() {}, fetch: async () => { throw new Error('offline'); } };
  let out = await E.runCommand('./w$add emerge -d "to come into view" -s arise -a vanish', ctx);
  assert.ok(out.ok && /emerge/.test(out.text));
  out = await E.runCommand('./w$add arise -d "to come into existence" -s emerge', ctx);
  assert.ok(/emerge \(synonym\)/.test(out.text), 'second word links to the first');
  out = await E.runCommand('./w$add mystery', ctx);
  assert.ok(out.ok && /online lookup found nothing/.test(out.text), 'lookup failure is handled');
  out = await E.runCommand('./w$dictionary', ctx);
  assert.ok(/3 words/.test(out.text));
  out = await E.runCommand('./w/net', ctx);
  assert.ok(/Semantic network/.test(out.text));
  out = await E.runCommand('./w/conversation', ctx);
  assert.ok(out.text.length > 10);
  out = await E.runCommand('./w/conversation hello', ctx);
  assert.ok(/Hello/.test(out.text));
  out = await E.runCommand('nonsense-command', ctx);
  assert.ok(!out.ok);
  out = await E.runCommand('remove mystery', ctx);
  assert.ok(out.ok);

  // online lookup parsing with a fake API response
  const fake = async () => ({ ok: true, json: async () => ([{ phonetic: '/x/', meanings: [{ partOfSpeech: 'noun', synonyms: ['alpha', 'two words'], antonyms: ['omega'], definitions: [{ definition: 'a test word', example: 'x', synonyms: [], antonyms: [] }] }] }]) });
  const info = await E.lookup('x', fake);
  assert.deepStrictEqual(info.synonyms, ['alpha']);
  assert.strictEqual(info.definitions[0].text, 'a test word');

  console.log('AEGIS smoke test passed');
})().catch((e) => { console.error('AEGIS smoke test FAILED:', e); process.exit(1); });
AEGIS_FILE_END_7f3a9c

put 'public/index.html' <<'AEGIS_FILE_END_7f3a9c'
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AEGIS — Adaptive Emergent Graph &amp; Intelligence System</title>
  <meta name="description" content="An experimental framework exploring emergent linguistic identity through semantic networks, pattern recognition and evolving relationships between words.">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%234169e1'/%3E%3Ccircle cx='9' cy='20' r='3' fill='white'/%3E%3Ccircle cx='23' cy='10' r='3' fill='white'/%3E%3Ccircle cx='22' cy='23' r='2.5' fill='white'/%3E%3Cpath d='M9 20L23 10M9 20L22 23M23 10L22 23' stroke='white' stroke-width='1.5'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="top">
    <div class="brand">
      <h1>AEGIS</h1>
      <p class="sub">Adaptive Emergent Graph &amp; Intelligence System</p>
    </div>
    <div class="actions">
      <button id="btn-seed" type="button" title="Add a small set of example words">Starter words</button>
      <button id="btn-export" type="button">Export</button>
      <label class="btn" for="file-import">Import</label>
      <input id="file-import" type="file" accept="application/json,.json" hidden>
      <button id="btn-reset" type="button" class="danger">Reset</button>
    </div>
  </header>

  <main class="layout">
    <section class="panel graph-panel" aria-label="Semantic network">
      <div class="panel-head">
        <h2>Semantic network</h2>
        <span id="net-stats" class="muted"></span>
        <label class="toggle"><input id="toggle-inferred" type="checkbox" checked> inferred links</label>
      </div>
      <div class="canvas-wrap" id="canvas-wrap">
        <canvas id="net" aria-label="Interactive semantic network"></canvas>
        <div id="tooltip" class="tooltip" hidden></div>
        <div id="empty" class="empty" hidden>No words yet. Type <code>./w$add meaning</code> in the console, or press “Starter words”.</div>
      </div>
      <div id="legend" class="legend"></div>
      <div id="node-info" class="node-info muted">Click a word to inspect it. Drag to rearrange, scroll to zoom, double-click to reset the view.</div>
    </section>

    <section class="panel side" aria-label="Controls">
      <nav class="tabs" role="tablist">
        <button type="button" role="tab" data-tab="console" aria-selected="true">Console</button>
        <button type="button" role="tab" data-tab="dictionary" aria-selected="false">Dictionary</button>
        <button type="button" role="tab" data-tab="conversation" aria-selected="false">Conversation</button>
        <button type="button" role="tab" data-tab="profile" aria-selected="false">Profile</button>
      </nav>

      <div class="tabpane" id="tab-console">
        <div id="console-out" class="console-out" aria-live="polite"></div>
        <div class="prompt-row">
          <span class="prompt">&gt;</span>
          <input id="console-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="./w$add word   ·   ./w$dictionary   ·   ./w/net   ·   ./w/conversation   ·   help">
        </div>
      </div>

      <div class="tabpane" id="tab-dictionary" hidden>
        <div class="prompt-row">
          <input id="quick-word" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Add a word…">
          <button id="quick-add" type="button">Add</button>
        </div>
        <ul id="dict-list" class="dict-list"></ul>
      </div>

      <div class="tabpane" id="tab-conversation" hidden>
        <div id="chat-log" class="chat-log" aria-live="polite"></div>
        <div class="prompt-row">
          <input id="chat-in" type="text" autocomplete="off" spellcheck="false" placeholder="Say something…">
          <button id="chat-send" type="button">Send</button>
          <button id="chat-think" type="button" title="Let AEGIS speak on its own">Think aloud</button>
        </div>
      </div>

      <div class="tabpane" id="tab-profile" hidden>
        <div id="profile-body"></div>
      </div>
    </section>
  </main>

  <footer class="foot muted">
    Definitions via the Free Dictionary API, with links to the Cambridge Dictionary as reference. Your words stay in this browser (localStorage); use Export / Import to move them.
  </footer>

  <script src="engine.js"></script>
  <script src="app.js"></script>
</body>
</html>
AEGIS_FILE_END_7f3a9c

put 'public/style.css' <<'AEGIS_FILE_END_7f3a9c'
:root {
  --bg: #fafafa; --panel: #ffffff; --fg: #15171c; --muted: #6a7080; --line: #e3e6ee;
  --accent: #4169e1; --accent-fg: #ffffff; --danger: #c0392b; --code: #f0f2f8;
  --radius: 12px;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0e1015; --panel: #161920; --fg: #e8eaf0; --muted: #8b92a5; --line: #272b36;
    --accent: #6f8ff0; --accent-fg: #0b0d12; --danger: #ef6b5b; --code: #1d212b;
  }
}
* { box-sizing: border-box; }
html, body { margin: 0; }
body { background: var(--bg); color: var(--fg); font: 15px/1.5 var(--sans); -webkit-font-smoothing: antialiased; }
h1, h2 { margin: 0; font-weight: 600; }
h1 { font-size: 1.35rem; letter-spacing: .18em; }
h2 { font-size: .95rem; }
code { font-family: var(--mono); background: var(--code); padding: .1em .35em; border-radius: 4px; font-size: .9em; }
.muted { color: var(--muted); }

.top { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; padding: 18px clamp(14px, 3vw, 32px) 6px; }
.sub { margin: 2px 0 0; color: var(--muted); font-size: .82rem; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }

button, .btn {
  font: inherit; font-size: .85rem; color: var(--fg); background: var(--panel);
  border: 1px solid var(--line); border-radius: 8px; padding: 6px 12px; cursor: pointer;
  display: inline-flex; align-items: center; line-height: 1.3;
}
button:hover, .btn:hover { border-color: var(--accent); color: var(--accent); }
button:focus-visible, .btn:focus-visible, input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
button.danger:hover { border-color: var(--danger); color: var(--danger); }
input[type="text"] {
  font: inherit; color: var(--fg); background: var(--panel); border: 1px solid var(--line);
  border-radius: 8px; padding: 8px 10px; width: 100%; min-width: 0;
}

.layout { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(320px, 1fr); gap: 16px; padding: 12px clamp(14px, 3vw, 32px) 20px; align-items: start; }
@media (max-width: 920px) { .layout { grid-template-columns: minmax(0, 1fr); } }
.panel { background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px; min-width: 0; }
.panel-head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 10px; }
.panel-head .muted { font-size: .8rem; }
.toggle { margin-left: auto; font-size: .8rem; color: var(--muted); display: inline-flex; gap: 6px; align-items: center; cursor: pointer; }

.canvas-wrap { position: relative; height: min(62vh, 560px); min-height: 320px; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--bg); }
#net { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: grab; display: block; }
#net.dragging { cursor: grabbing; }
.tooltip { position: absolute; pointer-events: none; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 5px 9px; font-size: .78rem; max-width: 260px; box-shadow: 0 4px 14px rgba(0,0,0,.12); z-index: 2; }
.empty { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; padding: 20px; color: var(--muted); pointer-events: none; }
.legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 10px 2px 0; font-size: .75rem; color: var(--muted); }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.legend i { display: inline-block; width: 18px; height: 0; border-top: 2px solid; }
.legend i.dash { border-top-style: dashed; }
.node-info { margin-top: 10px; font-size: .88rem; border-top: 1px solid var(--line); padding-top: 10px; overflow-wrap: anywhere; }
.node-info h3 { margin: 0 0 4px; font-size: 1rem; }
.node-info p { margin: 2px 0; }
.node-info a { color: var(--accent); }

.tabs { display: flex; gap: 4px; margin-bottom: 12px; flex-wrap: wrap; }
.tabs button { border-color: transparent; background: transparent; color: var(--muted); }
.tabs button[aria-selected="true"] { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
.tabpane[hidden] { display: none; }

.console-out, .chat-log { height: min(46vh, 420px); min-height: 240px; overflow-y: auto; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--bg); margin-bottom: 10px; }
.console-out pre { margin: 0 0 10px; white-space: pre-wrap; overflow-wrap: anywhere; font: .8rem/1.5 var(--mono); }
.console-out .cmd { color: var(--accent); }
.console-out .err { color: var(--danger); }
.prompt-row { display: flex; gap: 8px; align-items: center; }
.prompt { font-family: var(--mono); color: var(--accent); }

.msg { margin: 0 0 10px; max-width: 92%; padding: 8px 12px; border-radius: 12px; overflow-wrap: anywhere; }
.msg.you { margin-left: auto; background: var(--accent); color: var(--accent-fg); }
.msg.aegis { background: var(--code); }

.dict-list { list-style: none; margin: 12px 0 0; padding: 0; max-height: min(52vh, 480px); overflow-y: auto; }
.dict-list li { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid var(--line); }
.dict-list .w { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.dict-list .w b { font-weight: 600; }
.dict-list .w small { display: block; color: var(--muted); }
.dict-list button { padding: 2px 8px; }

#profile-body h3 { margin: 0 0 6px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 12px; }
.chip { background: var(--code); border-radius: 999px; padding: 2px 10px; font-size: .8rem; }
.kv { display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; font-size: .88rem; margin: 0; }
.kv dt { color: var(--muted); }
.kv dd { margin: 0; }
.foot { padding: 0 clamp(14px, 3vw, 32px) 28px; font-size: .78rem; }
AEGIS_FILE_END_7f3a9c

put 'public/app.js' <<'AEGIS_FILE_END_7f3a9c'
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
  let prof = null;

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
  }
  const history = [];
  let hIndex = 0;

  async function exec(line) {
    print('> ' + line, 'cmd');
    const res = await E.runCommand(line, { state, save: saveState, fetch: window.fetch.bind(window) });
    print(res.text, res.ok ? '' : 'err');
    refresh();
    if (res.view === 'net') $('canvas-wrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return res;
  }

  $('console-in').addEventListener('keydown', async (ev) => {
    const input = ev.target;
    if (ev.key === 'Enter') {
      const line = input.value.trim();
      if (!line) return;
      history.push(line);
      hIndex = history.length;
      input.value = '';
      await exec(line);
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
    tabButtons.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    ['console', 'dictionary', 'conversation', 'profile'].forEach((t) => { $('tab-' + t).hidden = t !== name; });
  }
  tabButtons.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // ------------------------------------------------------------- dictionary
  function renderDictionary() {
    const ul = $('dict-list');
    ul.textContent = '';
    const ids = Object.keys(state.words).sort();
    if (!ids.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'The dictionary is empty.';
      ul.appendChild(li);
      return;
    }
    ids.forEach((id) => {
      const en = state.words[id];
      const li = document.createElement('li');
      const w = document.createElement('div');
      w.className = 'w';
      const b = document.createElement('b');
      b.textContent = id;
      const small = document.createElement('small');
      const d = en.definitions[0];
      small.textContent = d ? (d.pos ? d.pos + ' · ' : '') + d.text : 'no definition yet';
      w.appendChild(b);
      w.appendChild(small);
      const sel = document.createElement('button');
      sel.type = 'button';
      sel.textContent = 'Show';
      sel.addEventListener('click', () => { graph.select(id); $('canvas-wrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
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
  $('quick-word').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') quickAdd(); });

  // ----------------------------------------------------------- conversation
  const chat = $('chat-log');
  function say(text, who) {
    const div = document.createElement('div');
    div.className = 'msg ' + who;
    div.textContent = text;
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
  }
  function send() {
    const input = $('chat-in');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    say(text, 'you');
    say(E.reply(state, net, prof, text).text, 'aegis');
  }
  $('chat-send').addEventListener('click', send);
  $('chat-in').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') send(); });
  $('chat-think').addEventListener('click', () => say(E.speak(state, net, prof, { count: 4 }).join(' '), 'aegis'));

  // ---------------------------------------------------------------- profile
  function renderProfile() {
    const body = $('profile-body');
    body.textContent = '';
    const h = document.createElement('h3');
    h.textContent = prof.name;
    body.appendChild(h);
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
    const en = state.words[id];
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
      en.definitions.slice(0, 3).forEach((d) => line(d.pos || 'definition', d.text));
      line('Synonyms', en.synonyms.join(', '));
      line('Antonyms', en.antonyms.join(', '));
    }
    const nb = E.neighborsOf(net, id).slice().sort((a, b) => b.edge.weight - a.edge.weight);
    line('Links', nb.map((x) => x.id + ' (' + x.edge.kind + ')').join(', ') || 'none yet');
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
    definition: '#4169e1', shared: '#9b6bd1', inferred: '#8b92a5'
  };
  const EDGE_LABELS = {
    synonym: 'synonym', antonym: 'antonym', association: 'association', meaning: 'shared meaning',
    definition: 'in definition', shared: 'bridging word', inferred: 'inferred (candidate)'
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
        E.neighborsOf(net, focusId).forEach((x) => focus.add(x.id));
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
          const en = state.words[n.id];
          const d = en && en.definitions[0];
          tip.textContent = n.id + (d ? ' — ' + d.text : ' (bridging word)');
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
    prof = E.personality(state, net);
    graph.refreshTheme();
    graph.setData(net);
    $('empty').hidden = net.nodes.length > 0;
    const s = net.stats;
    $('net-stats').textContent = s.words + ' words · ' + s.connections + ' connections · ' + s.clusters + ' clusters';
    renderDictionary();
    renderProfile();
    if (graph.selected) renderNodeInfo(graph.selected);
  }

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
AEGIS_FILE_END_7f3a9c

put 'public/engine.js' <<'AEGIS_FILE_END_7f3a9c'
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
    return { version: 1, created: new Date().toISOString(), words: {} };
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
    if (!state.words[w]) return false;
    delete state.words[w];
    return true;
  }
  function importState(obj, base) {
    if (!obj || typeof obj !== 'object' || !obj.words || typeof obj.words !== 'object') {
      throw new Error('This does not look like an AEGIS export.');
    }
    const s = base || emptyState();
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
      (a, b) => `${a} and ${b} circle the same idea from slightly different sides.`,
      (a, b) => `To say ${a} is, in a quieter voice, to say ${b}.`,
      (a, b) => `${a} leans on ${b} the way an echo leans on a sound.`
    ],
    antonym: [
      (a, b) => `${a} only means something because ${b} stands opposite it.`,
      (a, b) => `Where ${a} ends, ${b} begins to push back.`,
      (a, b) => `${a} and ${b} hold each other in tension.`
    ],
    meaning: [
      (a, b, e) => `${a} and ${b} both lean on ${list((e.shared || []).slice(0, 3))}.`,
      (a, b, e) => `Beneath ${a} and ${b} runs a shared thread of ${list((e.shared || []).slice(0, 2))}.`
    ],
    definition: [
      (a, b) => `${a} and ${b} are tied together inside their own definitions.`,
      (a, b) => `One of these words carries a trace of the other: ${a}, ${b}.`
    ],
    association: [
      (a, b) => `${a} keeps ${b} close.`,
      (a, b) => `Say ${a} and ${b} is already waiting in the next breath.`
    ],
    shared: [
      (a, b) => `${a} reaches toward ${b}, a word I have not claimed yet.`,
      (a, b) => `Somewhere past my dictionary, ${a} meets ${b}.`
    ],
    inferred: [
      (a, b, e) => `I suspect ${a} and ${b} are connected through ${list((e.via || []).slice(0, 3))}.`,
      (a, b, e) => `Nothing links ${a} to ${b} directly, yet ${list((e.via || []).slice(0, 2))} sit between them.`
    ]
  };
  const QUESTIONS = [
    (a, b) => `Could ${a} exist without ${b}?`,
    (a, b) => `What would ${a} become if ${b} disappeared?`,
    (a, b) => `Is ${b} hiding somewhere inside ${a}?`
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

  function reply(state, net, prof, input, opts) {
    opts = opts || {};
    const raw = String(input || '').trim();
    const toks = tokens(raw).map(norm).filter(Boolean);
    const n = Object.keys(state.words).length;
    if (!n) return { text: 'My dictionary is empty. Teach me a word with ./w$add <word>.', lines: [] };
    if (/^(hi|hello|hey|hallo|moin)\b/i.test(raw) && toks.length <= 3) {
      return { text: 'Hello. I hold ' + n + ' word' + (n === 1 ? '' : 's') + ' right now. Ask me about one, or say nothing and I will think aloud.', lines: [] };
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
    'AEGIS — Adaptive Emergent Graph & Intelligence System',
    '',
    '  ./w$add <word> [more words] [-d "definition"] [-s syn,syn] [-a ant,ant] [-r related,related] [--offline]',
    '        add words to the personal dictionary (definitions are looked up online unless you give -d)',
    '  ./w$dictionary [filter]     show all stored words',
    '  ./w/net                     explore the semantic network, clusters and inferred patterns',
    '  ./w/conversation [message]  let AEGIS speak, or answer your message',
    '',
    'extras:  profile   remove <word>   export   help',
    'short forms also work: add, dictionary, net, conversation'
  ].join('\n');

  const ALIASES = {
    'w$add': 'add', add: 'add',
    'w$dictionary': 'dictionary', dictionary: 'dictionary', dict: 'dictionary',
    'w/net': 'net', net: 'net', network: 'net',
    'w/conversation': 'conversation', conversation: 'conversation', talk: 'conversation', chat: 'conversation',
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
    const report = [];
    const added = [];
    for (let wi = 0; wi < words.length; wi++) {
      const w = norm(words[wi]);
      if (!w) { report.push({ skipped: words[wi] }); continue; }
      const manual = wi === 0
        ? { definitions: opt.def ? [{ text: opt.def }] : [], synonyms: opt.syn, antonyms: opt.ant, associations: opt.rel, source: 'user' }
        : { source: 'user' };
      const res = addWord(state, w, manual);
      let looked = false, found = false;
      if (!opt.offline && !(wi === 0 && opt.def) && (res.isNew || res.entry.definitions.length === 0)) {
        looked = true;
        const online = await lookup(w, ctx.fetch);
        if (online) { found = true; addWord(state, w, Object.assign({}, online, { source: 'user' })); }
      }
      added.push(w);
      report.push({ w, isNew: res.isNew, looked, found });
    }
    if (ctx.save) ctx.save();
    const net = buildNetwork(state);
    const lines = [];
    for (const r of report) {
      if (r.skipped !== undefined) { lines.push('! skipped "' + r.skipped + '" (not a valid word)'); continue; }
      const en = state.words[r.w];
      lines.push((r.isNew ? '+ ' : '~ ') + r.w + (en.phonetic ? '  ' + en.phonetic : '') + (r.isNew ? '  (new)' : '  (updated)'));
      en.definitions.slice(0, 2).forEach((d) => lines.push('    ' + (d.pos ? d.pos + ': ' : '') + trunc(d.text, 110)));
      if (!en.definitions.length) {
        lines.push('    no definition yet — add one with: ./w$add ' + r.w + ' -d "…"' + (r.looked && !r.found ? '  (online lookup found nothing)' : ''));
      }
      if (en.synonyms.length) lines.push('    synonyms: ' + en.synonyms.slice(0, 8).join(', '));
      if (en.antonyms.length) lines.push('    antonyms: ' + en.antonyms.slice(0, 6).join(', '));
      const nb = neighborsOf(net, r.w).slice().sort((x, y) => y.edge.weight - x.edge.weight).slice(0, 6);
      lines.push('    links: ' + (nb.length ? nb.map((x) => x.id + ' (' + x.edge.kind + ')').join(', ') : 'none yet — the network grows as related words arrive'));
      lines.push('    reference: ' + cambridgeUrl(r.w));
    }
    return { ok: added.length > 0, text: lines.join('\n'), view: 'net', added };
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
    return { ok: true, view: 'dictionary', text: lines.join('\n') };
  }

  function cmdNet(state) {
    const net = buildNetwork(state);
    const s = net.stats;
    if (!s.words) return { ok: true, view: 'net', text: 'The network is empty. Add words with: ./w$add <word>' };
    const L = [];
    L.push('Semantic network — ' + s.words + ' words, ' + s.ghosts + ' bridging words, ' + s.connections + ' connections (density ' + s.density + ')');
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
    return { ok: true, view: 'net', text: L.join('\n') };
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
        case 'net': return cmdNet(state);
        case 'profile': return cmdProfile(state);
        case 'conversation': {
          const net = buildNetwork(state);
          const prof = personality(state, net);
          if (!rest) return { ok: true, view: 'conversation', text: speak(state, net, prof, { count: 4 }).join(' ') };
          return { ok: true, view: 'conversation', text: reply(state, net, prof, rest).text };
        }
        case 'remove': {
          if (!rest) return { ok: false, text: 'Usage: remove <word>', view: null };
          const ok = removeWord(state, rest);
          if (ok && ctx.save) ctx.save();
          return { ok, view: 'net', text: ok ? '− removed ' + norm(rest) : '"' + rest + '" is not in the dictionary.' };
        }
        case 'export': return { ok: true, view: null, text: JSON.stringify(state, null, 2) };
        default: return { ok: true, text: HELP, view: null };
      }
    } catch (err) {
      return { ok: false, text: 'Error: ' + (err && err.message ? err.message : err), view: null };
    }
  }

  return {
    version: '1.0.0', HELP,
    norm, tokens, stem, cambridgeUrl,
    emptyState, addWord, removeWord, importState, lookup,
    buildNetwork, neighborsOf, shortestPath, personality, speak, reply, runCommand
  };
});
AEGIS_FILE_END_7f3a9c

put 'public/seed.json' <<'AEGIS_FILE_END_7f3a9c'
{
  "version": 1,
  "words": {
    "meaning": {"definitions": [{"pos": "noun", "text": "the idea that a word, sign or action expresses or stands for"}], "synonyms": ["sense", "significance"], "antonyms": ["nonsense"], "associations": ["language", "relation"]},
    "pattern": {"definitions": [{"pos": "noun", "text": "a regular arrangement of things that repeats or can be recognized"}], "synonyms": ["design", "regularity"], "antonyms": ["chaos"], "associations": ["structure", "mind"]},
    "language": {"definitions": [{"pos": "noun", "text": "a system of words and signs that people use to express ideas and to communicate"}], "synonyms": ["speech", "tongue", "sign"], "associations": ["meaning", "signal"]},
    "network": {"definitions": [{"pos": "noun", "text": "a group of connected things that are linked and work together as a system"}], "synonyms": ["web", "system"], "associations": ["relation"]},
    "emerge": {"definitions": [{"pos": "verb", "text": "to appear or become clear from a hidden or unclear state"}], "synonyms": ["arise", "surface"], "antonyms": ["vanish", "disappear"], "associations": ["pattern"]},
    "relation": {"definitions": [{"pos": "noun", "text": "a connection or link between two or more things"}], "synonyms": ["link", "connection"], "antonyms": ["separation"], "associations": ["network"]},
    "structure": {"definitions": [{"pos": "noun", "text": "the way the parts of a system are arranged and connected to form a whole"}], "synonyms": ["form", "system"], "antonyms": ["chaos"], "associations": ["pattern"]},
    "cognition": {"definitions": [{"pos": "noun", "text": "the mental process of knowing, understanding and learning"}], "synonyms": ["thought", "thinking"], "associations": ["mind", "memory"]},
    "memory": {"definitions": [{"pos": "noun", "text": "the ability of the mind to keep and recall what has been learned or experienced"}], "synonyms": ["recall"], "antonyms": ["oblivion"], "associations": ["cognition"]},
    "signal": {"definitions": [{"pos": "noun", "text": "a sign or movement that carries information from one place or mind to another"}], "synonyms": ["sign", "cue"], "associations": ["language"]},
    "chaos": {"definitions": [{"pos": "noun", "text": "a state of complete disorder in which no pattern can be seen"}], "synonyms": ["disorder"], "antonyms": ["order", "pattern"]},
    "order": {"definitions": [{"pos": "noun", "text": "a clear arrangement in which things follow a pattern or rule"}], "antonyms": ["chaos"], "associations": ["structure"]},
    "system": {"definitions": [{"pos": "noun", "text": "a set of connected parts that work together as a whole"}], "synonyms": ["network", "structure"], "associations": ["order"]}
  }
}
AEGIS_FILE_END_7f3a9c

mkdir -p data
: > data/.gitkeep
chmod +x bin/aegis.js

# ---- .gitignore (append missing lines only) --------------------------------
touch .gitignore
if [ -s .gitignore ] && [ -n "$(tail -c1 .gitignore)" ]; then echo >> .gitignore; fi
for line in "node_modules/" ".vercel/" ".DS_Store" "data/aegis.json" "data/*.tmp" "*.log"; do
  if ! grep -qxF "$line" .gitignore; then echo "$line" >> .gitignore; fi
done

# ---- README (never overwritten; Quick start appended once) -------------------
quickstart() {
cat <<'QS_EOF'
<!-- aegis-quickstart -->
## Quick start

```bash
npm start                      # web app at http://localhost:3000
node bin/aegis.js seed         # load 13 starter words into data/aegis.json
node bin/aegis.js net          # semantic network, clusters and inferred patterns
node bin/aegis.js              # interactive shell
npm test                       # offline smoke test
```

| Command | CLI short form | Function |
|---|---|---|
| `./w$add <word> [-d "definition"] [-s syn,syn] [-a ant,ant] [-r related,related]` | `add` | Add a word (definitions are looked up online unless `-d` is given). |
| `./w$dictionary [filter]` | `dictionary` | Display all stored words. |
| `./w/net` | `net` | Display and explore the semantic network. |
| `./w/conversation [message]` | `conversation` | Generate sentences or answer a message. |

In a shell, quote the literal forms (`'./w$add'`) or use the short forms, because `$add` would be expanded by bash.
The web console accepts both forms as typed.

### How it works

- **Network**: words connect through synonyms, antonyms, associations, shared definition vocabulary and words mentioned in each other's definitions. Words that several entries point to, but that are not yet in the dictionary, appear as hollow bridging nodes.
- **Pattern exploration**: clusters come from weighted label propagation. A Sudoku-style constraint pass proposes dashed *inferred* links between unconnected words that share at least two neighbours.
- **Linguistic personality**: derived from vocabulary size, word length, recurring definition themes, contrast between synonyms and antonyms, and network density. It sets how often AEGIS asks questions and which relations it prefers.
- **Conversation**: a walk through the network turns relations into original sentences; replies start from the words found in your message.
- **Dictionary reference**: definitions come from the Free Dictionary API; every entry links to the Cambridge Dictionary, which has no open API.

### Deploy on Vercel

1. Push this repo to GitHub.
2. In Vercel choose **Add New → Project**, import the repo, keep the framework preset **Other**, leave the build settings empty (`vercel.json` already serves `public/`).
3. Deploy. Words live in each visitor's browser (localStorage); use Export / Import to move them or to share them with the CLI.
<!-- /aegis-quickstart -->
QS_EOF
}

if [ ! -f README.md ]; then
  { printf '# AEGIS\n\nAdaptive Emergent Graph & Intelligence System — an experimental framework exploring emergent linguistic identity through semantic networks, pattern recognition and evolving relationships between words.\n\n'; quickstart; } > README.md
  echo "  wrote README.md"
elif ! grep -q 'aegis-quickstart' README.md; then
  { echo; quickstart; } >> README.md
  echo "  appended Quick start to README.md"
else
  echo "  README.md already has the Quick start section"
fi

# ---- verify -------------------------------------------------------------------
if [ "$DO_TEST" -eq 1 ]; then
  if command -v node >/dev/null 2>&1; then
    NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
    if [ "$NODE_MAJOR" -lt 18 ]; then
      warn "Node $NODE_MAJOR found, AEGIS needs Node 18+ to run; skipping the smoke test."
    else
      echo "Running smoke test..."
      node test/smoke.test.js || die "smoke test failed; nothing was committed."
    fi
  else
    warn "Node.js not found; skipping the smoke test (install Node 18+ to run AEGIS locally)."
  fi
fi

# ---- git ----------------------------------------------------------------------
BRANCH=""
if [ "$DO_GIT" -eq 1 ]; then
  command -v git >/dev/null 2>&1 || die "git not found (use --no-git to only write files)."
  if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    git init -q -b main 2>/dev/null || { git init -q && git symbolic-ref HEAD refs/heads/main; }
    echo "Initialised a new git repository on branch main."
  fi
  BRANCH="$(git symbolic-ref --short -q HEAD || echo main)"
  git add -A .
  if git diff --cached --quiet; then
    echo "Nothing new to commit."
  else
    IDENT=()
    git config user.name  >/dev/null 2>&1 || IDENT+=(-c "user.name=AEGIS Setup")
    git config user.email >/dev/null 2>&1 || IDENT+=(-c "user.email=aegis-setup@users.noreply.github.com")
    git ${IDENT[@]+"${IDENT[@]}"} commit -q -m "Add AEGIS: semantic network engine, CLI and Vercel web interface"
    echo "Committed on branch $BRANCH."
  fi

  if [ "$DO_PUSH" -eq 1 ]; then
    if ! git remote get-url origin >/dev/null 2>&1; then
      echo "No 'origin' remote is configured, so nothing was pushed. Add one, then push:"
      echo "    git remote add origin https://github.com/<you>/<repo>.git"
      echo "    git pull --rebase origin $BRANCH   # only if the remote already has commits"
      echo "    git push -u origin $BRANCH"
    else
      git fetch origin -q 2>/dev/null || warn "could not reach origin (check your network and credentials)."
      if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
        git pull --rebase --autostash -q origin "$BRANCH" \
          || die "pull --rebase hit a conflict. Resolve it (git status), run 'git rebase --continue', then 'git push -u origin $BRANCH'."
      fi
      git push -u origin "$BRANCH" \
        || die "push failed. Check your GitHub login (gh auth login, or a personal access token) and the branch protection rules."
      echo "Pushed to origin/$BRANCH."
    fi
  fi
fi

cat <<'DONE_EOF'

AEGIS is ready.

  npm start                       web app on http://localhost:3000
  node bin/aegis.js seed          load starter words for the CLI
  node bin/aegis.js               interactive shell (try: help)

Deploy: push to GitHub, then in Vercel import the repo (framework "Other", no build command).
Or from the terminal: npx vercel
DONE_EOF