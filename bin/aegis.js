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
