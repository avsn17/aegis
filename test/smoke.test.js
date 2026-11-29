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
