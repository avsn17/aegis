(function (root) {
  'use strict';

  function selectBritishMaleVoice(voices) {
    const maleVoices = voices.filter((voice) => {
      if (!/^en-GB(?:-|$)/i.test(voice.lang)) return false;
      if (/\bfemale\b/i.test(voice.name) || voice.gender === 'female') return false;
      return voice.gender === 'male' || /\bmale\b|\b(?:daniel|oliver|arthur|george|ryan|thomas|brian|alfie|ethan|elliot|elliott|james)(?:\b|neural\b)/i.test(voice.name);
    });
    return maleVoices.find((voice) => /natural|neural|enhanced/i.test(voice.name)) || maleVoices[0] || null;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = selectBritishMaleVoice;
  else root.selectBritishMaleVoice = selectBritishMaleVoice;
})(globalThis);
