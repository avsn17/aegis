'use strict';
// Offline smoke test: node test/smoke.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('../public/engine.js');
const selectBritishMaleVoice = require('../public/voice.js');

const voices = [
  { name: 'Google UK English Female', lang: 'en-GB' },
  { name: 'Google UK English Male', lang: 'en-GB' },
  { name: 'Microsoft Ryan Online (Natural)', lang: 'en-GB' },
  { name: 'Microsoft Guy Online (Natural)', lang: 'en-US' }
];
assert.strictEqual(selectBritishMaleVoice(voices), voices[2], 'prefers a natural British male voice');
assert.strictEqual(selectBritishMaleVoice(voices.slice(0, 2)), voices[1], 'selects a British male voice');
assert.strictEqual(selectBritishMaleVoice([voices[0], voices[3]]), null, 'does not fall back to a female or non-British voice');
assert.strictEqual(selectBritishMaleVoice([{ name: 'English', lang: 'en-GB' }]), null, 'does not guess an unlabeled voice is male');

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

  const thought = E.think(state, net, { from: 'pattern', seed: 7 });
  assert.deepStrictEqual(thought, E.think(state, net, { from: 'pattern', seed: 7 }), 'thoughts are deterministic when seeded');
  assert.ok(thought[0].includes('pattern') && thought[0].includes('means'), 'thought starts from a defined word');
  assert.ok(thought.some((line) => /because|lists it as|association|share/.test(line)), 'thought explains a graph connection');
  assert.ok(thought.some((line) => /Words we could explore next/.test(line)), 'thought suggests related words');
  assert.ok(!state.words.design, 'suggestions do not alter the dictionary');
  const lonely = E.emptyState();
  E.addWord(lonely, 'quiet', { definitions: ['making little noise'] });
  assert.ok(E.think(lonely, E.buildNetwork(lonely), { seed: 1 }).some((line) => /cannot find a connection/.test(line)), 'isolated words are handled honestly');
  assert.ok(/empty/.test(E.think(E.emptyState(), E.buildNetwork(E.emptyState()))[0]), 'empty dictionaries are handled');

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
  assert.ok(out.ok && /mistake dictionary/.test(out.text), 'a word without a definition goes to the mistake dictionary');
  assert.strictEqual(out.view, 'mistake-net');
  out = await E.runCommand('./w$add emerg -s arise', ctx);
  assert.ok(/did you mean: emerge/.test(out.text), 'suggests a close dictionary word');
  out = await E.runCommand('./w$dictionary', ctx);
  assert.ok(/2 words/.test(out.text) && !/mystery/.test(out.text), 'mistakes are not in the main dictionary');
  assert.ok(/2 words without a definition/.test(out.text));
  out = await E.runCommand('./w -dictionary', ctx);
  assert.ok(/mystery/.test(out.text) && /emerg/.test(out.text), 'mistake dictionary lists them');
  out = await E.runCommand('./w -net', ctx);
  assert.ok(/Mistake network/.test(out.text) && out.view === 'mistake-net');
  assert.ok(/emerg → .*arise|arise → emerg|emerg/.test(out.text));
  out = await E.runCommand('./w -bogus', ctx);
  assert.ok(!out.ok);
  out = await E.runCommand('./w$add mystery -d "something unexplained"', ctx);
  assert.ok(/moved out of the mistake dictionary/.test(out.text), 'giving a meaning promotes the word');
  out = await E.runCommand('./w -dictionary', ctx);
  assert.ok(!/mystery/.test(out.text));
  const round = E.importState(JSON.parse(JSON.stringify(ctx.state))).state;
  assert.ok(round.mistakes.emerg, 'mistakes survive export/import');
  out = await E.runCommand('./w/net', ctx);
  assert.ok(/Semantic network/.test(out.text));
  out = await E.runCommand('./w/conversation', ctx);
  assert.ok(out.text.length > 10);
  out = await E.runCommand('./w/conversation hello', ctx);
  assert.ok(/Hello/.test(out.text));
  out = await E.runCommand('nonsense-command', ctx);
  assert.ok(!out.ok);
  out = await E.runCommand('remove emerg', ctx);
  assert.ok(out.ok, 'remove also works on mistakes');

  // online lookup parsing with a fake API response
  const fake = async () => ({ ok: true, json: async () => ([{ phonetic: '/x/', meanings: [{ partOfSpeech: 'noun', synonyms: ['alpha', 'two words'], antonyms: ['omega'], definitions: [{ definition: 'a test word', example: 'x', synonyms: [], antonyms: [] }] }] }]) });
  const info = await E.lookup('x', fake);
  assert.deepStrictEqual(info.synonyms, ['alpha']);
  assert.strictEqual(info.definitions[0].text, 'a test word');

  console.log('AEGIS smoke test passed');
})().catch((e) => { console.error('AEGIS smoke test FAILED:', e); process.exit(1); });
