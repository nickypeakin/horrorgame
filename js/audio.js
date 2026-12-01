'use strict';
// All sound is synthesised with the Web Audio API: no sound files.
const Sfx = (() => {
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  const vol = { sfx: 0.8, music: 0.5 };

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { ctx = null; return; }
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp);
    comp.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.connect(master);
    const len = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    setVolume(vol.sfx, vol.music);
  }

  function setVolume(sfx, music) {
    vol.sfx = sfx; vol.music = music;
    if (!ctx) return;
    sfxBus.gain.value = sfx * sfx;
    musicBus.gain.value = music * music * 0.6;
  }

  function tone(o) {
    const t = ctx.currentTime + (o.at || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + (o.slide || o.dur));
    const g = ctx.createGain();
    const v = Math.max(0.0002, (o.vol || 0.2) * (o.g == null ? 1 : o.g));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g);
    g.connect(o.dest || sfxBus);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  function noise(o) {
    const t = ctx.currentTime + (o.at || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.f0 || 1000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    f.Q.value = o.q || 0.8;
    const g = ctx.createGain();
    const v = Math.max(0.0002, (o.vol || 0.2) * (o.g == null ? 1 : o.g));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(o.dest || sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + o.dur + 0.05);
  }

  const S = {
    jump: (g) => tone({ type: 'square', f0: 260, f1: 560, dur: 0.13, vol: 0.06, g }),
    land: (g) => noise({ f0: 380, dur: 0.09, vol: 0.18, g }),
    dive: (g) => noise({ filter: 'bandpass', f0: 600, f1: 2400, dur: 0.22, vol: 0.12, q: 1.2, g }),
    bounce: (g) => { tone({ type: 'sine', f0: 140, f1: 620, dur: 0.32, vol: 0.28, g }); tone({ type: 'triangle', f0: 280, f1: 900, dur: 0.25, vol: 0.08, g }); },
    hit: (g) => { noise({ f0: 900, f1: 200, dur: 0.18, vol: 0.3, g }); tone({ type: 'sine', f0: 180, f1: 60, dur: 0.2, vol: 0.3, g }); },
    bump: (g) => tone({ type: 'sine', f0: 220, f1: 120, dur: 0.1, vol: 0.12, g }),
    splash: (g) => noise({ f0: 2000, f1: 300, dur: 0.6, vol: 0.2, g }),
    crack: (g) => { noise({ filter: 'highpass', f0: 2500, dur: 0.05, vol: 0.12, g }); },
    crumble: (g) => noise({ f0: 500, f1: 120, dur: 0.5, vol: 0.12, g }),
    respawn: (g) => { tone({ type: 'sine', f0: 500, f1: 1000, dur: 0.25, vol: 0.12, g }); },
    beep: () => tone({ type: 'square', f0: 660, dur: 0.18, vol: 0.12 }),
    go: () => { tone({ type: 'square', f0: 990, dur: 0.4, vol: 0.12 }); tone({ type: 'square', f0: 1320, dur: 0.4, vol: 0.06, at: 0.02 }); },
    qualify: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.22, vol: 0.09, at: i * 0.09 })),
    eliminated: () => [392, 330, 262, 196].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.35, vol: 0.16, at: i * 0.16 })),
    crown: () => {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.3, vol: 0.08, at: i * 0.11 }));
      noise({ filter: 'bandpass', f0: 3000, dur: 1.4, vol: 0.12, attack: 0.2, at: 0.1 });
    },
    cheer: () => noise({ filter: 'bandpass', f0: 2200, q: 0.6, dur: 1.2, vol: 0.12, attack: 0.15 }),
    click: () => tone({ type: 'triangle', f0: 900, f1: 600, dur: 0.06, vol: 0.12 }),
    hover: () => tone({ type: 'sine', f0: 1200, dur: 0.04, vol: 0.03 }),
    tick: () => tone({ type: 'square', f0: 1400, dur: 0.03, vol: 0.03 }),
    promote: () => {
      [392, 523, 659, 784, 1047].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.35, vol: 0.08, at: i * 0.1 }));
      [523, 659, 784].forEach((f) => tone({ type: 'triangle', f0: f, dur: 1.4, vol: 0.06, at: 0.55, attack: 0.05 }));
    },
    demote: () => [523, 466, 392].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.4, vol: 0.12, at: i * 0.18 })),
    whoosh: () => noise({ filter: 'bandpass', f0: 300, f1: 1800, dur: 0.5, vol: 0.1, q: 0.7 }),
  };

  function play(name, g) {
    if (!ctx || ctx.state !== 'running' || !S[name]) return;
    if (g != null && g < 0.03) return;
    S[name](g == null ? 1 : g);
  }

  // ---- Music: a tiny step sequencer ----
  const STYLES = {
    menu: { bpm: 100, drums: 0.5, lead: false, key: 0 },
    race: { bpm: 132, drums: 1, lead: true, key: 2 },
    survival: { bpm: 138, drums: 1, lead: true, key: -3, minor: true },
    final: { bpm: 146, drums: 1, lead: true, key: 0, minor: true },
  };
  const PROG = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]];
  const PROG_MINOR = [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]];
  let mTimer = null, mStyle = null, mName = null, mStep = 0, mNext = 0;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function musicStart(name) {
    if (!ctx) return;
    if (mName === name) return;
    musicStop();
    mName = name;
    mStyle = STYLES[name];
    mStep = 0;
    mNext = ctx.currentTime + 0.12;
    mTimer = setInterval(musicTick, 25);
  }
  function musicStop() {
    if (mTimer) clearInterval(mTimer);
    mTimer = null; mName = null;
  }
  function musicTick() {
    if (!ctx || !mStyle) return;
    const stepDur = 60 / mStyle.bpm / 4;
    if (mNext < ctx.currentTime - 0.25) mNext = ctx.currentTime + 0.05; // tab was asleep
    while (mNext < ctx.currentTime + 0.15) {
      schedule(mStep, mNext - ctx.currentTime, stepDur);
      mNext += stepDur;
      mStep++;
    }
  }
  function schedule(step, at, sd) {
    const st = mStyle;
    const bar = Math.floor(step / 16) % 4;
    const b = step % 16;
    const chord = (st.minor ? PROG_MINOR : PROG)[bar];
    const root = 45 + st.key;
    const D = musicBus;
    if (st.drums) {
      const dv = st.drums;
      if (b % 4 === 0) tone({ type: 'sine', f0: 150, f1: 45, slide: 0.12, dur: 0.18, vol: 0.5 * dv, at, dest: D });
      if (b === 4 || b === 12) noise({ f0: 1800, dur: 0.14, vol: 0.18 * dv, at, dest: D });
      if (b % 2 === 1) noise({ filter: 'highpass', f0: 7000, dur: 0.04, vol: 0.07 * dv, at, dest: D });
    }
    // bass on eighth notes
    if (b % 2 === 0) {
      const n = root + chord[0] + ((b / 2) % 2 ? 12 : 0);
      tone({ type: 'triangle', f0: mtof(n), dur: sd * 1.8, vol: 0.22, at, dest: D });
    }
    // chord stabs
    if (b === 0 || b === 6 || b === 10) {
      chord.forEach((c) => tone({ type: 'sine', f0: mtof(root + 24 + c), dur: sd * 3, vol: 0.05, at, attack: 0.01, dest: D }));
    }
    // arpeggio lead
    if (st.lead && b % 2 === 0) {
      const pat = [0, 1, 2, 1, 2, 0, 1, 2];
      const n = root + 36 + chord[pat[(b / 2) % 8]] + (bar === 3 && b >= 8 ? 12 : 0);
      tone({ type: 'square', f0: mtof(n), dur: sd * 0.9, vol: 0.035, at, dest: D });
    } else if (!st.lead && b % 4 === 0) {
      const n = root + 36 + chord[(b / 4) % 3];
      tone({ type: 'sine', f0: mtof(n), dur: sd * 3.5, vol: 0.06, at, dest: D });
    }
  }

  return {
    init, play, setVolume,
    music: { start: musicStart, stop: musicStop },
    get ready() { return !!ctx; },
  };
})();
