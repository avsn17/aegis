(() => {
  'use strict';

  const chapters = [
    ['Welcome', 'Hi, I’m Myth. Welcome to AEGIS, a space for exploring how words connect. Let me show you around.'],
    ['Start a dictionary', 'Start with Try starter words, or type a word and choose Add word. AEGIS looks up a definition when it can.'],
    ['Explore your words', 'The Dictionary lists your words. Select Show to find one on the map. Words without definitions appear under Needs a definition.'],
    ['Read the map', 'In the semantic network, select a word or connection to inspect it. Drag to move, scroll to zoom, or switch to the 3D view.'],
    ['Understand evidence', 'Stored relationships come from your dictionary. Text-based links reflect matching language. Inferred links are suggestions, not proven meanings.'],
    ['Follow a word trail', 'Open Menu and choose Follow Myth’s Word Trail. Pick a starting word and number of connections. Pause, restart, or try another route, and read the evidence at each stop.'],
    ['Conversation and profile', 'Use Conversation to explore responses generated from your network. Profile summarizes patterns in your vocabulary. Neither is a claim of human understanding.'],
    ['Bring in captions', 'Under Menu, enter a YouTube link and paste its transcript to build a separate network. Links there show word proximity, not meaning.'],
    ['Keep your work safe', 'Your words stay in this browser. Use Export to save a backup, Import to restore one, and Ask Myth whenever you need help.'],
    ['More to explore', 'Try Solve a missing link to review suggested connections. Open Console from the Menu and enter help to discover more commands.']
  ];
  const secondsPerChapter = 12;
  const make = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const launch = make('button', 'Watch Myth’s guide');
  launch.id = 'myth-guide-launch';
  launch.type = 'button';
  launch.setAttribute('aria-haspopup', 'dialog');

  const dialog = make('dialog', '', 'guide-dialog');
  dialog.setAttribute('aria-labelledby', 'myth-guide-title');
  const heading = make('div', '', 'guide-heading');
  const headingText = make('div');
  const eyebrow = make('span', 'A LITTLE HELP FROM MYTH', 'eyebrow');
  const title = make('h2', 'Your guide to AEGIS');
  title.id = 'myth-guide-title';
  headingText.append(eyebrow, title);
  const close = make('button', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  heading.append(headingText, close);

  const intro = make('p', 'A chapter-by-chapter video tour with captions and browser narration. Press play to hear Myth.');
  const video = document.createElement('video');
  video.controls = true;
  video.preload = 'metadata';
  video.src = 'myth-guide.mp4';
  video.setAttribute('aria-label', 'Myth’s guide to AEGIS');
  const track = document.createElement('track');
  track.kind = 'captions';
  track.label = 'English';
  track.srclang = 'en';
  track.default = true;
  track.src = 'myth-guide.vtt';
  video.append(track);
  const caption = make('p', 'Myth: ' + chapters[0][1], 'guide-caption');
  caption.setAttribute('aria-live', 'polite');
  const notice = make('p', 'Captions are also shown in the video. Use the transcript below to read the whole guide.', 'guide-note');
  const voice = make('button', 'Turn off Myth’s voice');
  voice.type = 'button';
  voice.setAttribute('aria-pressed', 'true');
  const voiceAvailable = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let voiceOn = true;
  let englishVoice = null;
  let spokenChapter = -1;
  const speak = () => {
    if (!voiceAvailable || !englishVoice) return;
    speechSynthesis.cancel();
    if (!voiceOn || video.paused || video.ended) return;
    const index = Math.min(chapters.length - 1, Math.floor(video.currentTime / secondsPerChapter));
    spokenChapter = index;
    const utterance = new SpeechSynthesisUtterance(chapters[index][1]);
    utterance.lang = 'en-GB';
    utterance.voice = englishVoice;
    utterance.rate = Math.min(10, Math.max(0.1, 1.15 * video.playbackRate));
    speechSynthesis.speak(utterance);
  };
  const updateVoices = () => {
    const voices = voiceAvailable ? speechSynthesis.getVoices().filter((item) => /^en-GB(?:-|$)/i.test(item.lang)) : [];
    const previousVoice = englishVoice;
    englishVoice = voices.find((item) => /natural|neural|enhanced/i.test(item.name)) || voices[0] || null;
    voice.disabled = !englishVoice;
    voice.setAttribute('aria-pressed', String(Boolean(englishVoice && voiceOn)));
    voice.textContent = englishVoice ? (voiceOn ? 'Turn off Myth’s voice' : 'Turn on Myth’s voice') : 'English (UK) voice unavailable';
    intro.textContent = englishVoice
      ? 'A chapter-by-chapter video tour with captions and English (UK) browser narration. Press play to hear Myth.'
      : 'A chapter-by-chapter video tour with captions and a full transcript. An English (UK) voice is unavailable on this device.';
    if (!previousVoice && englishVoice && !video.paused && voiceOn) speak();
  };
  updateVoices();
  if (voiceAvailable) speechSynthesis.addEventListener('voiceschanged', updateVoices);
  voice.addEventListener('click', () => {
    voiceOn = !voiceOn;
    voice.setAttribute('aria-pressed', String(voiceOn));
    voice.textContent = voiceOn ? 'Turn off Myth’s voice' : 'Turn on Myth’s voice';
    speak();
  });
  video.addEventListener('play', speak);
  video.addEventListener('pause', () => { if (voiceAvailable) speechSynthesis.cancel(); });
  video.addEventListener('seeked', speak);
  video.addEventListener('timeupdate', () => {
    const index = Math.min(chapters.length - 1, Math.floor(video.currentTime / secondsPerChapter));
    const text = 'Myth: ' + chapters[index][1];
    if (caption.textContent !== text) caption.textContent = text;
    if (voiceOn && index !== spokenChapter && !video.paused) speak();
  });
  const chapterTitle = make('h3', 'Jump to a chapter');
  const chapterList = make('div', '', 'guide-chapters');
  const transcript = make('details', '', 'guide-transcript');
  transcript.append(make('summary', 'Read the full transcript'));
  chapters.forEach(([name, text], index) => {
    const chapter = make('button', name);
    chapter.type = 'button';
    chapter.addEventListener('click', () => {
      video.currentTime = index * secondsPerChapter;
      video.play().catch(() => {});
    });
    chapterList.append(chapter);
    const section = make('section');
    section.append(make('h4', name), make('p', 'Myth: ' + text));
    transcript.append(section);
  });
  dialog.addEventListener('close', () => {
    video.pause();
    if (voiceAvailable) speechSynthesis.cancel();
    launch.focus();
  });
  launch.addEventListener('click', () => dialog.showModal());
  dialog.append(heading, intro, video, caption, notice, voice, chapterTitle, chapterList, transcript);
  document.body.append(launch, dialog);
})();
