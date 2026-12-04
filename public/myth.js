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
      answer: 'On YouTube, look for Show transcript and copy the captions. Then enter the command below with your video URL, paste the text, and click Build network. AEGIS does not fetch captions automatically.',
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
  intro.textContent = 'Choose a topic or ask a question about using AEGIS.';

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
  input.placeholder = 'How do I add a word?';
  input.required = true;
  input.maxLength = 200;

  const ask = document.createElement('button');
  ask.type = 'submit';
  ask.textContent = 'Ask';
  form.append(label, document.createElement('br'), input, ask);

  const reply = document.createElement('div');
  reply.setAttribute('role', 'status');
  reply.setAttribute('aria-live', 'polite');

  function show(topic) {
    reply.replaceChildren();
    const text = document.createElement('p');
    text.textContent = topic
      ? topic.answer
      : 'I didn’t recognize that question. Try one of the topics above, or type help in the AEGIS Console for the full command list.';
    reply.append(text);

    if (topic?.command) {
      const code = document.createElement('code');
      code.textContent = topic.command;
      code.style.overflowWrap = 'anywhere';
      reply.append(code);
    }
  }

  for (const topic of topics) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = topic.label;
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
  dialog.addEventListener('close', () => trigger.focus());
  dialog.append(title, close, intro, shortcuts, form, reply);
  document.body.append(trigger, dialog);
})();
