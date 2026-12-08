// sound.js — one job: the matchday sounds, all generated with WebAudio.
// No audio files, no network: a kick thump, the referee's whistle, and the
// crowd's roar. Silent until the first key or click, as browsers require.
'use strict';

const Sound = (() => {
  let ctx = null;
  function audio() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch (e) { return null; }
  }
  function unlock() { const a = audio(); if (a && a.state === 'suspended') a.resume(); }
  function thump(freq, dur, vol) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    o.connect(g); g.connect(a.destination);
    o.start(); o.stop(a.currentTime + dur);
  }
  function whistleBlast(when, dur) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'square'; o.frequency.value = 2350;
    g.gain.setValueAtTime(0.0001, a.currentTime + when);
    g.gain.linearRampToValueAtTime(0.12, a.currentTime + when + 0.03);
    g.gain.setValueAtTime(0.12, a.currentTime + when + dur - 0.03);
    g.gain.linearRampToValueAtTime(0.0001, a.currentTime + when + dur);
    o.connect(g); g.connect(a.destination);
    o.start(a.currentTime + when); o.stop(a.currentTime + when + dur);
  }
  return {
    unlock,
    kick() { thump(140, 0.12, 0.5); },
    save() { thump(90, 0.2, 0.6); },
    cheer() {
      const a = audio(); if (!a) return;
      const len = a.sampleRate * 1.4;
      const buf = a.createBuffer(1, len, a.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.5;
      const src = a.createBufferSource();
      src.buffer = buf;
      const filt = a.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 900; filt.Q.value = 0.6;
      const g = a.createGain();
      g.gain.value = 0.7;
      src.connect(filt); filt.connect(g); g.connect(a.destination);
      src.start();
    },
    whistle(n) {
      if (n === 1) whistleBlast(0, 0.35);
      else { whistleBlast(0, 0.25); whistleBlast(0.35, 0.25); whistleBlast(0.7, 0.6); }
    },
  };
})();
