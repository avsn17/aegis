(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const layout = document.querySelector('main.layout');
  const side = document.querySelector('.side');
  const word = get('quick-word');
  const add = get('quick-add');
  const seed = get('btn-seed');
  const captionsEnabled = document.currentScript?.dataset.transcripts === 'on';
  if (!layout || !side || !word || !add || !seed || get('aegis-workspace')) return;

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
  const row = () => {
    const node = make('div');
    node.className = 'workspace-actions';
    return node;
  };
  const findButton = (pattern, root = document) =>
    [...root.querySelectorAll('button')]
      .find(node => pattern.test(node.textContent.trim()));

  function openTab(name) {
    const tab = side.querySelector('[data-tab="' + name + '"]');
    if (!tab) return;
    tab.click();
    if (matchMedia('(max-width: 760px)').matches) {
      side.scrollIntoView({ block: 'start' });
    }
    tab.focus({ preventScroll: true });
  }

  const workspace = make('section');
  workspace.id = 'aegis-workspace';
  workspace.setAttribute('aria-labelledby', 'workspace-title');
  const intro = make('div');
  intro.className = 'workspace-intro';
  const eyebrow = make('span', 'A SPACE TO EXPLORE LANGUAGE');
  eyebrow.className = 'eyebrow';
  const title = make('h2', 'See where words take you.');
  title.id = 'workspace-title';
  const description = make('p', 'Add a word and explore the ideas, meanings, and connections around it.');
  intro.append(eyebrow, title, description);
  const entry = make('form');
  entry.className = 'workspace-actions workspace-entry';
  const oldEntry = word.parentElement;
  word.setAttribute('aria-label', 'Word to add');
  word.placeholder = 'Start with a word, like curiosity';
  add.textContent = 'Add word';
  seed.textContent = 'Try starter words';
  add.type = seed.type = 'button';
  entry.append(word, add, seed);
  entry.addEventListener('submit', event => {
    event.preventDefault();
    if (!event.isComposing && event.keyCode !== 229) add.click();
  });
  // The existing app already handles Enter on the word field.
  word.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.keyCode !== 229) event.preventDefault();
  });
  if (oldEntry && !oldEntry.children.length) oldEntry.remove();

  const actions = row();
  actions.append(
    button('Dictionary', () => openTab('dictionary')),
    button('Conversation', () => openTab('conversation'))
  );

  const myth = findButton(/^Myth · Help$/);
  const mythDialog = get('myth-title')?.closest('dialog');
  if (myth) {
    myth.textContent = 'Ask Myth';
    myth.style.position = 'static';
    actions.append(myth);
  }
  const guide = get('myth-guide-launch');
  if (guide) actions.append(guide);

  function mythShortcut(label, pattern) {
    const target = mythDialog && findButton(pattern, mythDialog);
    if (!myth || !target) return null;
    return button(label, () => {
      if (!mythDialog.open) myth.click();
      if (mythDialog.open) target.click();
    });
  }

  const play = make('details');
  const games = row();
  play.append(make('summary', 'Play'), games);

  const trail = findButton(/^(?:Follow )?Myth’s Word Trail$/);
  if (trail) {
    trail.textContent = 'Follow Myth’s Word Trail';
    games.append(trail);
  }

  const grid = mythShortcut('Play Word Grid', /^Play Word Grid$/);
  const personal = mythShortcut('Play with my words', /^Play with my words$/);
  const missing = findButton(/^Solve a missing link$/);
  for (const control of [grid, personal, missing]) {
    if (control) games.append(control);
  }
  if (games.children.length) actions.append(play);

  const more = make('details');
  const extras = row();
  more.append(make('summary', 'More'), extras);
  extras.append(
    button('Vocabulary profile', () => openTab('profile')),
    button('Console', () => openTab('console'))
  );

  const review = mythShortcut('Review Myth’s examples', /^Review Myth’s examples$/);
  if (review) extras.append(review);

  if (captionsEnabled) {
    const captionForm = make('form');
    captionForm.className = 'workspace-actions';
    const url = make('input');
    url.type = 'url';
    url.required = true;
    url.placeholder = 'YouTube video URL';
    url.setAttribute('aria-label', 'YouTube video URL');
    const submit = make('button', 'Paste captions');
    submit.type = 'submit';
    captionForm.append(url, submit);
    captionForm.addEventListener('submit', event => {
      event.preventDefault();
      const consoleInput = get('console-in');
      if (!consoleInput) return;
      openTab('console');
      consoleInput.value = './w$transcript ' + url.value.trim();
      consoleInput.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Enter', bubbles: true
      }));
    });
    more.append(
      make('p', 'Paste YouTube captions to explore them in a separate graph. AEGIS does not fetch captions automatically.'),
      captionForm
    );
  }

  const data = row();
  const importButton = get('btn-import');
  if (importButton) data.append(importButton);
  for (const id of ['btn-export', 'btn-reset']) {
    const control = get(id);
    if (!control) continue;
    if (id === 'btn-reset') control.textContent = 'Clear dictionary…';
    data.append(control);
  }
  more.append(
    make('p', 'Your dictionary stays in this browser. Export a backup before clearing it.'),
    data
  );
  // AEGIS_TASK_MENU
  const menu = make('details');
  menu.append(make('summary', 'Menu'));

  function group(title, ...items) {
    const section = make('section');
    const heading = make('h3', title);
    heading.style.margin = '.7rem 0 .25rem';
    const controls = row();
    controls.append(...items.filter(Boolean));
    section.append(heading, controls);
    menu.append(section);
  }

  const dictionary = findButton(/^Dictionary$/, actions);
  const conversation = findButton(/^Conversation$/, actions);
  const profile = findButton(/^Vocabulary profile$/, extras);
  const consoleButton = findButton(/^Console$/, extras);
  const captionForm = more.querySelector('form');
  const captionNote = captionForm?.previousElementSibling;

  group('Explore', button('Dictionary', () => openTab('dictionary')), button('Conversation', () => openTab('conversation')), profile);
  if (games.children.length) group('Play', ...Array.from(games.children));
  if (captionForm) group('Bring in words', captionNote, captionForm);
  if (review) group('Myth’s examples', review);
  group('Manage data', more.querySelector('p'), data);
  group('Advanced', consoleButton);

  play.remove();
  actions.append(menu);

  const mistakes = get('mode-mistakes');
  if (mistakes) mistakes.textContent = 'Needs a definition';

  const oldStart = get('aegis-start-here');
  if (oldStart) oldStart.hidden = true;

  workspace.append(intro, entry, actions);
  layout.before(workspace);
})();
