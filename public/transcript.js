(function () {
  'use strict';

  function videoId(value) {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:') throw new Error('Use an HTTPS YouTube URL.');
    let id;
    if (host === 'youtu.be') {
      id = url.pathname.split('/')[1];
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
      id = url.pathname === '/watch' ? url.searchParams.get('v')
        : url.pathname.match(/^\/(?:shorts|live)\/([^/]+)\/?$/)?.[1];
    }
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) {
      throw new Error('Enter a YouTube watch, Shorts, live, or youtu.be URL.');
    }
    return id;
  }

  function build(text) {
    const words = text.toLowerCase().match(/\p{L}[\p{L}\p{M}]*/gu) || [];
    const stop = new Set('the and that this with for you your was are but not have has they them their from there what when where how were will would can could just into about'.split(' '));
    const keep = w => w.length >= 3 && !stop.has(w);
    const counts = new Map(), pairs = new Map();

    for (let i = 0; i < words.length; i++) {
      const a = words[i];
      if (!keep(a)) continue;
      counts.set(a, (counts.get(a) || 0) + 1);
      for (let j = i + 1; j < words.length && j <= i + 4; j++) {
        const b = words[j];
        if (a === b || !keep(b)) continue;
        const key = [a, b].sort().join(' ');
        pairs.set(key, (pairs.get(key) || 0) + 1);
      }
    }

    const nodes = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 60)
      .map(([id, count]) => ({ id, count }));
    const ids = new Set(nodes.map(n => n.id));
    const links = [...pairs].sort((a, b) => b[1] - a[1]).flatMap(([key, weight]) => {
      const [source, target] = key.split(' ');
      return ids.has(source) && ids.has(target) ? [{ source, target, weight }] : [];
    }).slice(0, 140);
    return { nodes, links };
  }

  function pasteCaptions(id) {
    return new Promise(resolve => {
      const box = document.createElement('dialog');
      const form = document.createElement('form');
      form.method = 'dialog';

      const title = document.createElement('h2');
      title.textContent = 'Paste YouTube captions';
      const link = document.createElement('a');
      link.href = 'https://www.youtube.com/watch?v=' + id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Open video on YouTube';

      const instructions = document.createElement('p');
      instructions.textContent =
        'On YouTube, open Show transcript, copy the text, and paste it here.';
      const input = document.createElement('textarea');
      input.setAttribute('aria-label', 'YouTube transcript');
      input.rows = 12;
      input.maxLength = 100000;
      input.style.cssText = 'display:block;width:min(70vw,36rem);margin-bottom:1rem';

      const build = document.createElement('button');
      build.type = 'submit';
      build.value = 'build';
      build.textContent = 'Build network';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = 'Cancel';
      cancel.onclick = () => box.close();

      form.append(title, link, instructions, input, build, cancel);
      box.append(form);
      document.body.append(box);
      box.addEventListener('close', () => {
        const text = input.value
          .replace(/^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d+)?\s*/gm, '')
          .trim();
        resolve(box.returnValue === 'build' ? text : '');
        box.remove();
      }, { once: true });
      box.showModal();
    });
  }

  let dialog, host, note, graph, library;
  window.AEGISTranscript = async function (value) {
    let id;
    try { id = videoId(value); }
    catch { throw new Error('Usage: ./w$transcript https://youtu.be/VIDEO_ID'); }

    const text = await pasteCaptions(id);
    if (!text) return 'Cancelled.';
    const network = build(text);
    if (!network.links.length) throw new Error('Not enough caption text to build a network.');

    if (!window.ForceGraph3D) {
      library ||= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = '/vendor/3d-force-graph.min.js';
        script.onload = resolve;
        script.onerror = () => reject(new Error('Could not load the 3D graph library.'));
        document.head.append(script);
      }).catch(error => { library = null; throw error; });
      await library;
    }

    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.style.cssText = 'width:min(90vw,900px);max-width:90vw';
      const title = document.createElement('h2');
      title.textContent = 'YouTube transcript network';
      const close = document.createElement('button');
      close.textContent = 'Close';
      close.onclick = () => dialog.close();
      note = document.createElement('p');
      host = document.createElement('div');
      dialog.append(title, close, note, host);
      document.body.append(dialog);
      dialog.addEventListener('close', () => graph?.pauseAnimation());
    }

    note.textContent = 'Click a link to see how often its words appeared within four word positions.';
    if (!dialog.open) dialog.showModal();
    try {
      if (!graph) {
        graph = window.ForceGraph3D()(host)
          .nodeLabel(n => n.id + ' — ' + n.count + ' mentions')
          .nodeVal(n => 1 + Math.log2(n.count))
          .linkWidth(e => Math.min(4, 0.5 + Math.log2(e.weight)))
          .onLinkClick(e => {
            note.textContent = e.source.id + ' ↔ ' + e.target.id + ': ' +
              e.weight + ' nearby occurrences. This measures proximity, not meaning.';
          });
      }
      graph.width(host.clientWidth).height(Math.min(500, innerHeight * 0.6))
        .graphData(network).resumeAnimation();
    } catch (error) {
      dialog.close();
      throw error;
    }
    return network.nodes.length + ' words · ' + network.links.length + ' links';
  };
})();
