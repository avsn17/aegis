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

  const intro = make('p', 'A chapter-by-chapter video tour with captions and recorded British English narration. Press play to hear Myth.');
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
  // AEGIS_MYTH_GUIDE_RECORDED_VOICE
  const narration = new Audio();
  narration.preload = 'none';
  let voiceOn = true;
  let chapterIndex = -1;
  let blocked = false;

  function updateVoiceButton() {
    voice.textContent = blocked ? 'Enable narration'
      : voiceOn ? 'Turn off Myth’s voice' : 'Turn on Myth’s voice';
    voice.setAttribute('aria-pressed', String(voiceOn && !blocked));
  }

  function sync(force = false) {
    const index = Math.min(chapters.length - 1,
      Math.floor(video.currentTime / secondsPerChapter));
    const text = 'Myth: ' + chapters[index][1];
    if (caption.textContent !== text) caption.textContent = text;

    narration.volume = video.volume;
    narration.muted = video.muted;

    if (!voiceOn || video.paused || video.ended || video.seeking || video.readyState < 3) {
      narration.pause();
      return;
    }
    if (blocked) return;

    if (chapterIndex !== index) {
      chapterIndex = index;
      narration.src = 'myth-guide-audio/chapter-' + (index + 1) + '.wav';
      force = true;
    }

    // Fit long recordings within their chapter; leave shorter ones at normal speed.
    const fit = Number.isFinite(narration.duration)
      ? Math.max(1, narration.duration / (secondsPerChapter - 0.2)) : 1;
    const position = (video.currentTime - index * secondsPerChapter) * fit;
    narration.playbackRate = Math.min(4, Math.max(0.25, video.playbackRate * fit));

    if (Number.isFinite(narration.duration)) {
      if (position >= narration.duration) {
        narration.pause();
        return;
      }
      if (force || Math.abs(narration.currentTime - position) > 0.35) {
        narration.currentTime = position;
      }
    }

    if (narration.paused) {
      narration.play().catch(error => {
        if (error.name === 'AbortError') return;
        blocked = true;
        updateVoiceButton();
        intro.textContent = 'Narration could not start. Try Enable narration or read the captions.';
      });
    }
  }

  narration.addEventListener('loadedmetadata', () => sync(true));
  for (const event of ['play', 'playing', 'seeked', 'ratechange', 'volumechange']) {
    video.addEventListener(event, () => sync(true));
  }
  for (const event of ['pause', 'waiting', 'seeking', 'ended']) {
    video.addEventListener(event, () => narration.pause());
  }
  video.addEventListener('timeupdate', () => sync());

  voice.addEventListener('click', () => {
    if (blocked) blocked = false;
    else voiceOn = !voiceOn;
    updateVoiceButton();
    if (voiceOn && video.paused && !video.ended) {
      video.play().catch(() => {});
    }
    sync(true);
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
    narration.pause();
    launch.focus();
  });
  launch.addEventListener('click', () => dialog.showModal());
  dialog.append(heading, intro, video, caption, notice, voice, chapterTitle, chapterList, transcript);
  document.body.append(launch, dialog);
})();
