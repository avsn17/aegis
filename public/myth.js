(() => {
  'use strict';

  const topics = [
    {
      label: 'Get started',
      match: /\b(start|starter|begin|demo|example|empty)\b/i,
      answer: 'Click Starter words to load a sample network. Then click a word to inspect it, or click a connection line to see why two words are linked.'
    },
    {
      label: 'Add a word',
      match: /\b(add|save|create|define)\b/i,
      answer: 'Open the Dictionary tab, type a word, and click Add. To supply your own definition, enter this in the Console:',
      command: './w$add bright -d "Giving off much light"'
    },
    {
      label: 'Explore the graph',
      match: /\b(graph|network|3d|2d|zoom|orbit|rotate|view)\b/i,
      answer: 'Use the view button above the network to switch between 2D and 3D. In 3D, drag the background to rotate and scroll to zoom.'
    },
    {
      label: 'Explain a link',
      match: /\b(link|links|connection|compare|evidence|inferred|definition)\b/i,
      answer: 'Click a connection line, or use the Console command below with two words from your graph. An inferred link is a suggestion based on shared neighbors, not a confirmed relationship.',
      command: './w$definition <word1> <word2>'
    },
    {
      label: 'Import a transcript',
      match: /\b(youtube|transcript|captions|video)\b/i,
      answer: 'Open Menu, enter a YouTube URL under Bring in words, and choose Paste captions. Copy the transcript from YouTube, paste it into AEGIS, and click Build network. AEGIS does not fetch captions automatically.',
      command: './w$transcript <YouTube URL>'
    },
    {
      label: 'Back up my words',
      match: /\b(backup|export|reset|restore|backup)\b/i,
      answer: 'Click Export to download a backup, or Import to restore one. Words are stored in this browser, so export a backup before using Reset or switching devices.'
    }
  ];

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.textContent = 'Myth · Help';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.style.cssText = 'position:fixed;right:1rem;bottom:1rem;z-index:20';

  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'myth-title');
  dialog.style.cssText =
    'box-sizing:border-box;width:min(34rem,calc(100% - 2rem));max-height:85vh;padding:1.25rem';

  const title = document.createElement('h2');
  title.id = 'myth-title';
  title.textContent = 'Myth — AEGIS Help';

  const intro = document.createElement('p');
  // AEGIS_TASK_MENU
  intro.textContent = 'What do you want to do? Pick an option or ask me below.';

  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());

  const shortcuts = document.createElement('div');
  shortcuts.style.cssText = 'display:flex;flex-wrap:wrap;gap:.5rem;margin-block:1rem';

  const form = document.createElement('form');
  const label = document.createElement('label');
  label.htmlFor = 'myth-question';
  label.textContent = 'Ask Myth';
  const input = document.createElement('input');
  input.id = 'myth-question';
  input.placeholder = 'e.g. How do I explain a link?';
  input.required = true;
  input.maxLength = 200;

  const ask = document.createElement('button');
  ask.type = 'submit';
  ask.textContent = 'Ask';
  form.append(label, document.createElement('br'), input, ask);

  const reply = document.createElement('div');
  reply.setAttribute('role', 'status');
  reply.setAttribute('aria-live', 'polite');

  const voiceAvailable = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let voiceOn = false;
  let englishVoice = null;
  const voice = document.createElement('button');
  voice.type = 'button';
  voice.setAttribute('aria-pressed', 'false');
  function updateVoices() {
    englishVoice = window.selectBritishMaleVoice(voiceAvailable ? window.speechSynthesis.getVoices() : []);
    voice.disabled = !englishVoice;
    if (!englishVoice) voiceOn = false;
    voice.setAttribute('aria-pressed', String(voiceOn));
    voice.textContent = englishVoice ? (voiceOn ? 'Turn off spoken help' : 'Turn on spoken help') : 'British male voice unavailable';
  }
  updateVoices();
  if (voiceAvailable) window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
  function speakReply() {
    if (!voiceAvailable) return;
    window.speechSynthesis.cancel();
    const text = reply.querySelector('p')?.textContent;
    if (voiceOn && text && englishVoice) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-GB';
      utterance.voice = englishVoice;
      window.speechSynthesis.speak(utterance);
    }
  }
  voice.addEventListener('click', () => {
    voiceOn = !voiceOn;
    voice.setAttribute('aria-pressed', String(voiceOn));
    voice.textContent = voiceOn ? 'Turn off spoken help' : 'Turn on spoken help';
    speakReply();
  });

  function show(topic) {
    reply.replaceChildren();
    const text = document.createElement('p');
    text.textContent = topic
      ? topic.answer
      : 'I didn’t recognize that question. Try one of the topics above, or type help in the AEGIS Console for the full command list.';
    reply.append(text);

    // AEGIS_MYTH_ACTIONS
    function addAction(label, run) {
      const row = document.createElement('p');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', run);
      row.append(button);
      reply.append(row);
    }

    function closeThen(run) {
      // Let the dialog's existing focus restoration finish first.
      dialog.addEventListener('close', run, { once: true });
      dialog.close();
    }

    if (topic?.label === 'Add a word') {
      addAction('Open Dictionary', () => closeThen(() => {
        document.querySelector('[data-tab="dictionary"]').click();
        document.getElementById('quick-word').focus();
      }));
    }

    if (topic?.label === 'Get started') {
      addAction('Try starter words', () => closeThen(() => {
        document.getElementById('btn-seed').click();
      }));
    }

    if (topic?.label === 'Import a transcript') {
      text.textContent = 'Enter a YouTube link, then paste its captions in the next window. AEGIS does not fetch captions automatically.';
      const form = document.createElement('form');
      const label = document.createElement('label');
      label.textContent = 'YouTube video URL ';
      const url = document.createElement('input');
      url.type = 'url';
      url.required = true;
      url.placeholder = 'https://youtu.be/…';
      label.append(url);
      const submit = document.createElement('button');
      submit.type = 'submit';
      submit.textContent = 'Continue to captions';
      form.append(label, submit);
      reply.append(form);

      form.addEventListener('submit', event => {
        event.preventDefault();
        const value = url.value.trim();
        closeThen(() => {
          document.querySelector('[data-tab="console"]').click();
          const consoleInput = document.getElementById('console-in');
          consoleInput.value = './w$transcript ' + value;
          consoleInput.focus();
          consoleInput.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Enter', bubbles: true
          }));
        });
      });
    }


    if (topic?.command) {
      const code = document.createElement('code');
      code.textContent = topic.command;
      code.style.overflowWrap = 'anywhere';
      reply.append(code);
    }
    speakReply();
  }

  for (const topic of topics) {
    const button = document.createElement('button');
    button.type = 'button';
    const taskLabels = {
      'Get started': 'Try a sample map',
      'Add a word': 'Add a word',
      'Explore the graph': 'Explore the map',
      'Explain a link': 'Understand a connection',
      'Import a transcript': 'Paste YouTube captions',
      'Back up my words': 'Back up my dictionary'
    };
    button.textContent = taskLabels[topic.label] || topic.label;
    button.addEventListener('click', () => show(topic));
    shortcuts.append(button);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const question = input.value.trim();
    const match = [topics[4], topics[5], topics[3], topics[1], topics[2], topics[0]]
      .find(topic => topic.match.test(question));
    show(match);
  });

  trigger.addEventListener('click', () => dialog.showModal());
  dialog.addEventListener('close', () => {
    if (voiceAvailable) window.speechSynthesis.cancel();
    trigger.focus();
  });
  dialog.append(title, close, intro, voice, shortcuts, form, reply);
  // AEGIS_MYTH_MOTION
  const spriteURL = 'https://codaio.imgix.net/agent-images/45121/bl-bxBu-5JSeZ/cbe4e0ae4137881a6d7e2de36875e9a1e97eba17a16b943034b95060e13bb15bd3ea2c519b649e6d096f2eab91bd77277a3461a84266ccc4e04dfbcc1e33b71ae6f5da7972945ba572e935f416aa742255943c459581a064f7addacabe62eeb2fa3d153e';

  function mythSprite(size) {
    const image = document.createElement('img');
    image.className = 'myth-sprite';
    image.src = spriteURL;
    image.alt = '';
    image.width = size;
    image.height = size;
    image.addEventListener('error', () => { image.hidden = true; });
    return image;
  }

  trigger.classList.add('myth-trigger');
  trigger.prepend(mythSprite(32));
  dialog.classList.add('myth-dialog');

  const portrait = mythSprite(80);
  portrait.classList.add('myth-portrait');
  dialog.insertBefore(portrait, title);

  const motion = document.createElement('style');
  motion.textContent = [
    '.myth-trigger { display: inline-flex; align-items: center; gap: .45rem; }',
    '.myth-sprite { object-fit: contain; image-rendering: pixelated; }',
    '.myth-sprite[hidden] { display: none; }',
    '.myth-dialog .myth-portrait { float: left; margin: 0 .75rem .4rem 0; }',
    '@media (prefers-reduced-motion: no-preference) {',
    '  .myth-trigger:is(:hover, :focus-visible) .myth-sprite,',
    '  .myth-dialog[open] .myth-portrait { animation: myth-hop 420ms ease-out; }',
    '  @keyframes myth-hop {',
    '    0%, 100% { transform: translateY(0); }',
    '    38% { transform: translateY(-7px) rotate(-8deg); }',
    '    68% { transform: translateY(0) rotate(4deg); }',
    '  }',
    '}'
  ].join('\n');
  document.head.append(motion);

  document.body.append(trigger, dialog);

  // AEGIS_MYTH_CAMBRIDGE_EXAMPLES
  (() => {
    const key = 'aegis.myth.cambridge.v1';
    const conversation = document.getElementById('tab-conversation');
    const chatInput = document.getElementById('chat-in');
    if (!conversation || !chatInput) return;

    const make = (tag, text) => {
      const node = document.createElement(tag);
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const button = (text, action) => {
      const node = make('button', text);
      node.type = 'button';
      node.addEventListener('click', action);
      return node;
    };
    const normalize = text => text.trim().toLowerCase()
      .replace(/\s+/g, ' ').replace(/[?!.,]+$/, '');
    const cambridge = word =>
      'https://dictionary.cambridge.org/dictionary/english/' +
      encodeURIComponent(word.trim().toLowerCase().replace(/\s+/g, '-'));

    function read() {
      const data = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(data) ? data : [];
    }
    function write(examples) {
      localStorage.setItem(key, JSON.stringify(examples));
    }

    const editor = make('dialog');
    editor.setAttribute('aria-labelledby', 'myth-cambridge-title');
    const heading = make('h2', 'Save a Cambridge-backed example');
    heading.id = 'myth-cambridge-title';
    const status = make('p');
    status.setAttribute('role', 'status');
    const form = make('form');

    function field(label, kind, maxLength) {
      const wrapper = make('label', label);
      wrapper.style.display = 'block';
      const input = make(kind);
      input.required = true;
      input.maxLength = maxLength;
      input.style.display = 'block';
      wrapper.append(input);
      form.append(wrapper);
      return input;
    }

    const word = field('Word or phrase to check', 'input', 80);
    const question = field('Question Myth should recognize', 'input', 250);
    const answer = field('Answer and reason, in your own words', 'textarea', 1000);

    const check = make('label', ' I checked the relevant Cambridge entry and it supports what I wrote.');
    const approved = make('input');
    approved.type = 'checkbox';
    approved.required = true;
    check.prepend(approved);

    const review = button('Open Cambridge entry', () => {
      if (!word.value.trim()) {
        status.textContent = 'Enter a word or phrase first.';
        word.focus();
        return;
      }
      window.open(cambridge(word.value), '_blank', 'noopener,noreferrer');
      status.textContent = 'Check the relevant meaning before saving.';
    });

    for (const input of [word, question, answer]) {
      input.addEventListener('input', () => { approved.checked = false; });
    }

    const save = make('button', 'Save checked example');
    save.type = 'submit';
    form.append(review, make('br'), check, make('br'), save);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const entry = {
        word: word.value.trim(),
        question: question.value.trim(),
        answer: answer.value.trim()
      };
      if (!entry.word || !normalize(entry.question) || !entry.answer || !approved.checked) {
        status.textContent = 'Complete all fields and confirm you checked the entry.';
        return;
      }
      try {
        const examples = read().filter(item =>
          normalize(item.question) !== normalize(entry.question));
        examples.push(entry);
        write(examples);
        form.reset();
        status.textContent = 'Example saved. Ask the same question in Conversation to try it.';
      } catch {
        status.textContent = 'Could not save this example in browser storage.';
      }
    });

    editor.append(
      heading,
      make('p', 'Only save claims that the relevant dictionary entry supports. A link by itself is not verification.'),
      form, status, button('Close', () => editor.close())
    );
    document.body.append(editor);
    shortcuts.append(button('Save a Cambridge-backed example', () => {
      dialog.addEventListener('close', () => {
        status.textContent = '';
        editor.showModal();
        word.focus();
      }, { once: true });
      dialog.close();
    }));

    const result = make('div');
    result.setAttribute('aria-live', 'polite');
    const askMyth = button('Ask Myth', () => {
      result.replaceChildren();
      const query = normalize(chatInput.value);
      if (!query) {
        result.textContent = 'Type a question first.';
        chatInput.focus();
        return;
      }

      let entry;
      try {
        entry = read().find(item => normalize(item.question) === query);
      } catch {
        result.textContent = 'Myth could not read saved examples from this browser.';
        return;
      }
      if (!entry) {
        result.textContent = 'Myth has no checked example for that question. Use Send for a regular AEGIS response.';
        return;
      }

      const citation = make('a', 'Cambridge Dictionary: ' + entry.word);
      citation.href = cambridge(entry.word);
      citation.target = '_blank';
      citation.rel = 'noopener noreferrer';
      result.append(
        make('p', 'Myth: ' + entry.answer),
        make('span', 'Source checked by you: '),
        citation,
        make('br'),
        button('Forget this example', () => {
          try {
            write(read().filter(item => normalize(item.question) !== query));
            result.textContent = 'Example removed.';
          } catch {
            result.textContent = 'Could not remove the example.';
          }
        })
      );
    });

    const send = document.getElementById('chat-send');
    if (send) send.after(askMyth);
    else conversation.append(askMyth);
    conversation.append(result);
  })();


  // AEGIS_MYTH_PROACTIVE — offer help without stealing focus.
  const offer = document.createElement('button');
  offer.type = 'button';
  offer.textContent = 'Myth: Need a hand?';
  offer.style.cssText = 'position:fixed;right:1rem;bottom:4.5rem;z-index:20';
  offer.hidden = true;
  document.body.append(offer);

  let lastError = null;
  let lastOffer = 0;
  let hideTimer;

  function hideOffer() {
    clearTimeout(hideTimer);
    offer.hidden = true;
  }

  window.addEventListener('aegis:console-error', () => {
    const now = Date.now();
    const repeated = lastError !== null && now - lastError <= 45000;
    lastError = now;
    if (!repeated || dialog.open || now - lastOffer < 180000) return;

    lastOffer = now;
    offer.hidden = false;
    hideTimer = setTimeout(hideOffer, 12000);

    const sprite = trigger.querySelector('.myth-sprite');
    if (sprite?.animate && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      sprite.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(-7px)' },
         { transform: 'translateY(0)' }],
        { duration: 420, easing: 'ease-out' }
      );
    }
  });

  offer.addEventListener('click', () => {
    hideOffer();
    show({
      answer: 'Not sure what to type? Choose a topic above, or type help in the Console to see the command list. Leave out the > prompt when pasting a command.'
    });
    if (!dialog.open) dialog.showModal();
  });
  trigger.addEventListener('click', hideOffer);

})();
