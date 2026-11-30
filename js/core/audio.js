// All sound in the game is generated live with the Web Audio API, so there are
// no audio files to download. Buses: music, sfx (can be muffled), ambience
// (can be muffled), close (breathing/heartbeat, never muffled).
(function (G) {
  const U = G.U;
  const A = { ready: false };
  let ctx, master, comp, muffle, musicBus, sfxBus, ambBus, closeBus, noiseBuf, brownBuf;
  const loops = {};
  const st = {
    heart: { on: false, bpm: 70, vol: 0.5, acc: 0 },
    breath: { on: false, rate: 0.28, vol: 0.25, acc: 0, inhale: true, panic: 0 },
    monitor: { on: false, bpm: 80, acc: 0, vol: 0.08 },
    crickets: { on: false, acc: 0 },
    drips: { on: false, acc: 0 },
    owl: { on: false, acc: 4 },
    creaks: { on: false, acc: 6 },
  };
  A.state = st;

  function makeNoise(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }

  A.init = function () {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp);
    muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 18000; muffle.Q.value = 0.8;
    muffle.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(muffle);
    ambBus = ctx.createGain(); ambBus.connect(muffle);
    closeBus = ctx.createGain(); closeBus.connect(master);
    noiseBuf = makeNoise(2, false);
    brownBuf = makeNoise(4, true);
    A.ready = true;
    A.applyVolumes();
  };

  A.resume = function () { if (ctx && ctx.state === 'suspended') ctx.resume(); };
  A.suspend = function () { if (ctx && ctx.state === 'running') ctx.suspend(); };
  A.now = () => (ctx ? ctx.currentTime : 0);

  A.applyVolumes = function () {
    if (!ctx) return;
    const S = G.Settings;
    master.gain.value = S.get('masterVolume');
    musicBus.gain.value = S.get('musicVolume');
    const sfx = S.get('sfxVolume');
    sfxBus.gain.value = sfx; ambBus.gain.value = sfx * 0.9; closeBus.gain.value = sfx;
  };
  G.Settings.onChange(() => A.applyVolumes());

  // amount 0 = clear, 1 = heavily muffled (bag over head, passing out)
  A.setMuffle = function (amount, time) {
    if (!ctx) return;
    const f = Math.exp(U.lerp(Math.log(18000), Math.log(380), U.clamp(amount, 0, 1)));
    muffle.frequency.cancelScheduledValues(ctx.currentTime);
    muffle.frequency.setTargetAtTime(f, ctx.currentTime, (time || 0.3) / 3);
  };

  function bus(name) {
    return name === 'music' ? musicBus : name === 'amb' ? ambBus : name === 'close' ? closeBus : sfxBus;
  }
  function out(b, pan) {
    if (!pan || !ctx.createStereoPanner) return bus(b);
    const p = ctx.createStereoPanner();
    p.pan.value = U.clamp(pan, -1, 1);
    p.connect(bus(b));
    return p;
  }
  // Gain envelope: quick attack then either hold+release or exponential decay
  function env(g, t, o) {
    const a = o.attack || 0.004;
    const peak = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (o.hold != null) {
      g.gain.setValueAtTime(peak, t + a + o.hold);
      g.gain.linearRampToValueAtTime(0, t + a + o.hold + (o.release || 0.1));
      return a + o.hold + (o.release || 0.1);
    }
    const decay = o.decay || 0.1;
    g.gain.setTargetAtTime(0, t + a, decay);
    return a + decay * 6;
  }

  // One oscillator voice
  A.tone = function (o) {
    if (!ctx) return;
    const t = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t + (o.glide || o.dur || 0.2));
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    let node = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter; f.frequency.value = o.ff || 1000; f.Q.value = o.Q || 1;
      osc.connect(f); node = f;
    }
    node.connect(g);
    g.connect(out(o.bus, o.pan));
    const len = env(g, t, o);
    osc.start(t);
    osc.stop(t + len + 0.05);
  };

  // One filtered-noise voice
  A.noise = function (o) {
    if (!ctx) return;
    const t = ctx.currentTime + (o.when || 0);
    const src = ctx.createBufferSource();
    src.buffer = o.brown ? brownBuf : noiseBuf;
    src.loop = true;
    if (o.rate) src.playbackRate.value = o.rate;
    const f = ctx.createBiquadFilter();
    f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + (o.glide || 0.3));
    f.Q.value = o.Q || 0.8;
    const g = ctx.createGain();
    src.connect(f); f.connect(g); g.connect(out(o.bus, o.pan));
    const len = env(g, t, o);
    src.start(t, Math.random() * 1.5);
    src.stop(t + len + 0.05);
  };

  // ---------- Loops (things that keep playing) ----------
  function loopNoise(o) {
    const src = ctx.createBufferSource();
    src.buffer = o.brown ? brownBuf : noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.value = o.freq || 500; f.Q.value = o.Q || 0.7;
    src.connect(f);
    src.start(0, Math.random() * 2);
    return { src, f };
  }

  const builders = {
    wind(g) {
      const n = loopNoise({ brown: true, freq: 420 });
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 180;
      lfo.connect(lg); lg.connect(n.f.frequency); lfo.start();
      n.f.connect(g);
      return { stop() { n.src.stop(); lfo.stop(); } };
    },
    room(g) {
      const n = loopNoise({ brown: true, freq: 150 });
      n.f.connect(g);
      const hum = ctx.createOscillator(); hum.frequency.value = 50; hum.type = 'sine';
      const hg = ctx.createGain(); hg.gain.value = 0.08; hum.connect(hg); hg.connect(g); hum.start();
      return { stop() { n.src.stop(); hum.stop(); } };
    },
    engine(g) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; lp.Q.value = 1.5;
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 40;
      const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 80;
      const g2 = ctx.createGain(); g2.gain.value = 0.25;
      const n = loopNoise({ brown: true, freq: 260 });
      const ng = ctx.createGain(); ng.gain.value = 1.4;
      const am = ctx.createGain(); am.gain.value = 0.8;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 11;
      const lg = ctx.createGain(); lg.gain.value = 0.2;
      lfo.connect(lg); lg.connect(am.gain);
      o1.connect(lp); o2.connect(g2); g2.connect(lp); n.f.connect(ng); ng.connect(lp);
      lp.connect(am); am.connect(g);
      o1.start(); o2.start(); lfo.start();
      return {
        set(p) {
          const r = U.clamp(p.rpm == null ? 0.3 : p.rpm, 0, 1);
          const t = ctx.currentTime;
          o1.frequency.setTargetAtTime(32 + r * 38, t, 0.25);
          o2.frequency.setTargetAtTime(64 + r * 76, t, 0.25);
          lfo.frequency.setTargetAtTime(8 + r * 14, t, 0.25);
          lp.frequency.setTargetAtTime(260 + r * 520, t, 0.25);
        },
        stop() { o1.stop(); o2.stop(); lfo.stop(); n.src.stop(); },
      };
    },
    gravel(g) {
      const n = loopNoise({ freq: 900, filter: 'bandpass', Q: 0.6 });
      const am = ctx.createGain(); am.gain.value = 0.7;
      const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 23;
      const lg = ctx.createGain(); lg.gain.value = 0.3; lfo.connect(lg); lg.connect(am.gain); lfo.start();
      n.f.connect(am); am.connect(g);
      return { stop() { n.src.stop(); lfo.stop(); } };
    },
    drone(g) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 3;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
      const lg = ctx.createGain(); lg.gain.value = 220; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      const notes = [55, 82.4, 87.3, 110.5];
      const oscs = notes.map((f, i) => {
        const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth';
        o.frequency.value = f; o.detune.value = (i - 1.5) * 7;
        const og = ctx.createGain(); og.gain.value = i === 3 ? 0.12 : 0.22;
        o.connect(og); og.connect(lp); o.start();
        return o;
      });
      const hi = ctx.createOscillator(); hi.frequency.value = 1318; hi.type = 'sine';
      const hg = ctx.createGain(); hg.gain.value = 0.012;
      const trem = ctx.createOscillator(); trem.frequency.value = 0.3;
      const tg = ctx.createGain(); tg.gain.value = 0.01; trem.connect(tg); tg.connect(hg.gain); trem.start();
      hi.connect(hg); hg.connect(g); hi.start();
      lp.connect(g);
      return { stop() { oscs.forEach((o) => o.stop()); hi.stop(); trem.stop(); lfo.stop(); } };
    },
    buzz(g) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 360; f.Q.value = 3;
      o.connect(f); f.connect(g); o.start();
      return { stop() { o.stop(); } };
    },
    roll(g) {
      // rubber casters on old floorboards: a soft, low rumble with a gentle wobble (no hiss)
      const n = loopNoise({ brown: true, freq: 240, filter: 'lowpass', Q: 0.6 });
      const am = ctx.createGain(); am.gain.value = 0.8;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5;
      const lg = ctx.createGain(); lg.gain.value = 0.2;
      lfo.connect(lg); lg.connect(am.gain); lfo.start();
      n.f.connect(am); am.connect(g);
      return { stop() { n.src.stop(); lfo.stop(); } };
    },
    chase(g) {
      // pounding low pulse + scraping strings while he hunts you
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 2;
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 46;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 69.3;
      const am = ctx.createGain(); am.gain.value = 0.5;
      const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 2.3;
      const lg = ctx.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(am.gain);
      o1.connect(lp); o2.connect(lp); lp.connect(am); am.connect(g);
      const s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.value = 622;
      const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1300; sf.Q.value = 4;
      const sg = ctx.createGain(); sg.gain.value = 0.05; const vib = ctx.createOscillator(); vib.frequency.value = 6;
      const vg = ctx.createGain(); vg.gain.value = 14; vib.connect(vg); vg.connect(s.frequency);
      s.connect(sf); sf.connect(sg); sg.connect(g);
      [o1, o2, lfo, s, vib].forEach((o) => o.start());
      return { stop() { [o1, o2, lfo, s, vib].forEach((o) => o.stop()); } };
    },
    tick(g) {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 1;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
      o.connect(f); f.connect(g); o.start();
      return { stop() { o.stop(); } };
    },
    tinnitus(g) {
      const o = ctx.createOscillator(); o.frequency.value = 5200;
      o.connect(g); o.start();
      return { stop() { o.stop(); } };
    },
    water(g) {
      const n = loopNoise({ freq: 1800, filter: 'bandpass', Q: 0.5 });
      const am = ctx.createGain(); am.gain.value = 0.6;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 7;
      const lg = ctx.createGain(); lg.gain.value = 0.35; lfo.connect(lg); lg.connect(am.gain); lfo.start();
      n.f.connect(am); am.connect(g);
      return { stop() { n.src.stop(); lfo.stop(); } };
    },
  };

  // Start (or retarget) a named loop. vol fades over `fade` seconds.
  A.loop = function (name, vol, fade, busName, params) {
    if (!ctx) return;
    let L = loops[name];
    if (!L) {
      const g = ctx.createGain(); g.gain.value = 0;
      g.connect(bus(busName || (name === 'drone' ? 'music' : name === 'wind' || name === 'room' ? 'amb' : 'sfx')));
      const inner = builders[name](g);
      L = loops[name] = { g, inner };
    }
    const t = ctx.currentTime;
    L.g.gain.cancelScheduledValues(t);
    L.g.gain.setValueAtTime(L.g.gain.value, t);
    L.g.gain.linearRampToValueAtTime(vol, t + (fade == null ? 1 : fade) + 0.001);
    if (params && L.inner.set) L.inner.set(params);
    L.target = vol;
  };
  A.loopSet = function (name, params) {
    const L = loops[name];
    if (L && L.inner.set) L.inner.set(params);
  };
  A.loopVol = function (name, vol, fade) { if (loops[name]) A.loop(name, vol, fade); };
  A.stopLoop = function (name, fade) {
    const L = loops[name];
    if (!L || !ctx) return;
    delete loops[name];
    const t = ctx.currentTime, f = fade == null ? 0.6 : fade;
    L.g.gain.cancelScheduledValues(t);
    L.g.gain.setValueAtTime(L.g.gain.value, t);
    L.g.gain.linearRampToValueAtTime(0, t + f + 0.001);
    setTimeout(() => { try { L.inner.stop(); L.g.disconnect(); } catch (e) { /* already stopped */ } }, (f + 0.1) * 1000);
  };
  A.stopAll = function (fade) {
    Object.keys(loops).forEach((k) => A.stopLoop(k, fade));
    Object.keys(st).forEach((k) => { st[k].on = false; });
    A.setMuffle(0, 0.1);
  };

  // ---------- One-shot sound effects ----------
  const S = {};
  S.uiClick = () => A.tone({ freq: 620, type: 'triangle', vol: 0.06, decay: 0.03, bus: 'close' });
  S.uiHover = () => A.tone({ freq: 330, type: 'sine', vol: 0.03, decay: 0.03, bus: 'close' });
  // Soft, padded footsteps: a short muffled brush and a faint low tap (kept quiet on purpose).
  S.footstep = function (surface, vol, pan) {
    vol = vol == null ? 1 : vol;
    const v = vol * (0.85 + Math.random() * 0.3);
    if (surface === 'tile') {
      A.noise({ filter: 'bandpass', freq: 1300 + Math.random() * 400, Q: 0.9, vol: 0.045 * v, attack: 0.006, decay: 0.03, pan });
      A.tone({ freq: 120, freqEnd: 70, vol: 0.045 * v, decay: 0.03, pan });
    } else if (surface === 'wood') {
      A.noise({ filter: 'lowpass', freq: 480 + Math.random() * 160, vol: 0.07 * v, attack: 0.008, decay: 0.05, pan });
      A.tone({ freq: 85, freqEnd: 55, vol: 0.06 * v, decay: 0.045, pan });
      if (Math.random() < 0.05) S.creak(0.05 * vol, 0.45); // the odd board creaks
    } else if (surface === 'dirt') {
      A.noise({ filter: 'lowpass', freq: 650, vol: 0.07 * v, attack: 0.01, decay: 0.06, pan });
    } else if (surface === 'asphalt') { // shoes on the street in the opening cutscene
      A.noise({ filter: 'bandpass', freq: 800 + Math.random() * 300, Q: 0.9, vol: 0.14 * v, decay: 0.035, pan });
      A.tone({ freq: 90, freqEnd: 50, vol: 0.09 * v, decay: 0.03, pan });
    } else {
      A.noise({ filter: 'bandpass', freq: 600 + Math.random() * 200, Q: 0.8, vol: 0.06 * v, attack: 0.006, decay: 0.035, pan });
      A.tone({ freq: 80, freqEnd: 50, vol: 0.045 * v, decay: 0.03, pan });
    }
  };
  S.heartbeat = function (vol) {
    A.tone({ freq: 62, freqEnd: 38, glide: 0.12, vol: 0.9 * vol, decay: 0.07, bus: 'close' });
    A.tone({ freq: 55, freqEnd: 34, glide: 0.12, vol: 0.6 * vol, decay: 0.07, when: 0.2, bus: 'close' });
  };
  S.breath = function (inhale, len, vol, panic) {
    A.noise({
      filter: 'bandpass', freq: inhale ? 1300 + panic * 500 : 900 + panic * 300, Q: 0.9,
      vol: vol * (inhale ? 0.8 : 1), attack: len * 0.35, hold: len * 0.3, release: len * 0.35, bus: 'close',
    });
  };
  S.beep = function () { A.tone({ freq: 980, type: 'square', vol: st.monitor.vol, hold: 0.09, release: 0.02, filter: 'lowpass', ff: 3000 }); };
  S.drip = function (pan) {
    A.tone({ freq: 1600 + Math.random() * 700, freqEnd: 500, glide: 0.06, vol: 0.12, decay: 0.03, pan });
  };
  S.cricket = function (pan) {
    for (let i = 0; i < 3; i++) A.tone({ freq: 4300 + Math.random() * 300, vol: 0.018, hold: 0.025, release: 0.01, when: i * 0.06, pan, bus: 'amb' });
  };
  S.owl = function () {
    const f = 360, pan = Math.random() * 1.4 - 0.7;
    A.tone({ freq: f, freqEnd: f * 0.9, vol: 0.06, attack: 0.05, hold: 0.25, release: 0.2, pan, bus: 'amb' });
    A.tone({ freq: f * 0.98, freqEnd: f * 0.88, vol: 0.05, attack: 0.04, hold: 0.12, release: 0.12, when: 0.7, pan, bus: 'amb' });
    A.tone({ freq: f * 0.96, freqEnd: f * 0.86, vol: 0.05, attack: 0.04, hold: 0.32, release: 0.2, when: 0.95, pan, bus: 'amb' });
  };
  S.creak = function (vol, len) {
    if (!ctx) return;
    vol = vol || 0.3; len = len || 1.1;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(70 + Math.random() * 30, t);
    for (let i = 1; i < 8; i++) o.frequency.linearRampToValueAtTime(60 + Math.random() * 90, t + (len * i) / 8);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 400; f.Q.value = 6;
    const g = ctx.createGain();
    o.connect(f); f.connect(g); g.connect(out('sfx', Math.random() - 0.5));
    env(g, t, { attack: 0.1, vol, hold: len * 0.6, release: len * 0.3 });
    o.start(t); o.stop(t + len + 0.2);
  };
  S.doorSlide = function () {
    A.noise({ filter: 'bandpass', freq: 300, freqEnd: 1600, glide: 0.5, Q: 1.5, vol: 0.35, attack: 0.02, hold: 0.4, release: 0.1 });
    A.tone({ freq: 55, vol: 0.3, attack: 0.01, hold: 0.45, release: 0.1, type: 'triangle' });
    S.thud(0.6, 0.5);
  };
  S.thud = function (vol, when) {
    vol = vol == null ? 0.8 : vol;
    A.tone({ freq: 90, freqEnd: 40, glide: 0.2, vol: vol, decay: 0.08, when });
    A.noise({ filter: 'lowpass', freq: 600, vol: vol * 0.6, decay: 0.05, when });
  };
  S.slam = function (vol) {
    vol = vol || 1;
    A.tone({ freq: 70, freqEnd: 32, glide: 0.3, vol: 0.9 * vol, decay: 0.12 });
    A.noise({ filter: 'lowpass', freq: 1800, freqEnd: 200, glide: 0.3, vol: 0.7 * vol, decay: 0.09 });
    A.noise({ filter: 'bandpass', freq: 3000, vol: 0.12 * vol, decay: 0.05, when: 0.02 });
  };
  S.stinger = function (big) {
    const notes = big ? [55, 58.3, 82.4, 116.5, 174.6, 233] : [110, 116.5, 164.8];
    notes.forEach((f, i) => A.tone({ freq: f, type: i % 2 ? 'sawtooth' : 'triangle', vol: 0.12, attack: 0.01, decay: big ? 1.1 : 0.6, filter: 'lowpass', ff: 1800, bus: 'music', detune: i * 9 }));
    A.noise({ filter: 'bandpass', freq: 400, freqEnd: 3000, glide: 0.4, Q: 0.8, vol: 0.22, attack: 0.25, decay: 0.15, bus: 'music' });
    A.tone({ freq: 48, freqEnd: 30, vol: 0.7, decay: 0.35, bus: 'music', glide: 1 });
  };
  S.hit = function () {
    A.tone({ freq: 44, freqEnd: 26, glide: 1.4, vol: 0.9, decay: 0.6, bus: 'music' });
    A.noise({ filter: 'lowpass', freq: 400, vol: 0.5, decay: 0.3, bus: 'music', brown: true });
    A.tone({ freq: 220, type: 'sawtooth', vol: 0.05, decay: 1.2, filter: 'lowpass', ff: 900, bus: 'music', detune: -12 });
  };
  S.whoosh = function (vol) {
    A.noise({ filter: 'bandpass', freq: 250, freqEnd: 2400, glide: 0.25, Q: 1, vol: (vol || 0.4), attack: 0.08, decay: 0.08 });
  };
  S.rustle = function (vol) {
    for (let i = 0; i < 4; i++) A.noise({ filter: 'highpass', freq: 1800, vol: (vol || 0.2) * Math.random(), decay: 0.04, when: i * 0.07 + Math.random() * 0.05 });
  };
  S.gasp = function () {
    A.noise({ filter: 'bandpass', freq: 1200, Q: 2, vol: 0.45, attack: 0.02, hold: 0.12, release: 0.15, bus: 'close' });
  };
  S.clank = function (vol) {
    [523, 1347, 2689, 3980].forEach((f, i) => A.tone({ freq: f * (0.97 + Math.random() * 0.06), vol: (vol || 0.2) / (i + 1), decay: 0.12 + 0.05 * (3 - i) }));
  };
  S.click = function (vol, when) {
    A.noise({ filter: 'highpass', freq: 3500, vol: vol || 0.25, decay: 0.008, when });
    A.tone({ freq: 2400, vol: (vol || 0.25) * 0.4, decay: 0.012, when });
  };
  S.lockTurn = function () {
    S.click(0.2, 0); S.click(0.15, 0.12); S.clank(0.12);
    A.noise({ filter: 'bandpass', freq: 1500, Q: 3, vol: 0.1, decay: 0.05, when: 0.25 });
    S.click(0.35, 0.32);
  };
  S.rattle = function () {
    for (let i = 0; i < 5; i++) { S.click(0.18, i * 0.07); A.tone({ freq: 190, freqEnd: 90, vol: 0.2, decay: 0.03, when: i * 0.07 }); }
    S.thud(0.35, 0.36);
  };
  S.hiss = function () { A.noise({ filter: 'highpass', freq: 5000, vol: 0.12, attack: 0.02, hold: 0.25, release: 0.3 }); };
  S.inject = function () { S.click(0.12); A.noise({ filter: 'highpass', freq: 6000, vol: 0.06, attack: 0.05, hold: 0.4, release: 0.2, when: 0.1 }); };
  S.snap = function () { S.click(0.35); S.thud(0.4, 0.02); };
  S.lampOn = function () { S.click(0.3); A.tone({ freq: 120, type: 'sawtooth', vol: 0.03, decay: 0.2, filter: 'lowpass', ff: 600 }); };
  // a little wheel squeak: lower, softer and rounder than before
  S.squeak = function () { A.tone({ freq: 1250 + Math.random() * 250, freqEnd: 1500 + Math.random() * 200, glide: 0.12, vol: 0.006, attack: 0.03, hold: 0.05, release: 0.08 }); };
  S.starter = function () {
    for (let i = 0; i < 6; i++) A.noise({ filter: 'bandpass', freq: 250, Q: 2, vol: 0.3, decay: 0.04, when: i * 0.09 });
    A.tone({ freq: 50, freqEnd: 90, glide: 0.6, vol: 0.25, decay: 0.3, when: 0.55, type: 'sawtooth', filter: 'lowpass', ff: 300 });
  };
  S.carDoor = function () { S.thud(0.7); S.click(0.2, 0.01); };
  S.drill = function (dur) {
    A.tone({ freq: 380, freqEnd: 460, glide: dur, type: 'sawtooth', vol: 0.07, attack: 0.04, hold: dur, release: 0.12, filter: 'bandpass', ff: 1500, Q: 2.5 });
    A.tone({ freq: 190, type: 'square', vol: 0.035, attack: 0.04, hold: dur, release: 0.12, filter: 'lowpass', ff: 700 });
  };
  S.glove = function (when) {
    A.noise({ filter: 'highpass', freq: 2500, vol: 0.28, decay: 0.012, when });
    A.tone({ freq: 900, freqEnd: 300, vol: 0.08, decay: 0.02, when });
  };
  S.shing = function () {
    A.tone({ freq: 3100, freqEnd: 4400, glide: 0.3, vol: 0.05, attack: 0.01, decay: 0.25 });
    A.noise({ filter: 'highpass', freq: 6000, vol: 0.05, attack: 0.01, decay: 0.08 });
  };
  S.splash = function () { A.noise({ filter: 'bandpass', freq: 1200, Q: 0.6, vol: 0.2, decay: 0.12 }); };

  // Gibberish speech. Voiced (muffled kidnappers) or whispered (the Doctor).
  S.mumble = function (dur, o) {
    if (!ctx) return;
    o = o || {};
    const t0 = ctx.currentTime;
    const vol = o.vol || 0.25;
    const g = ctx.createGain(); g.gain.value = 0;
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = o.whisper ? 4 : 7;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = o.whisper ? 5 : 9;
    const g2 = ctx.createGain(); g2.gain.value = 0.6;
    let src;
    if (o.whisper) {
      src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    } else {
      src = ctx.createOscillator(); src.type = 'sawtooth';
    }
    src.connect(f1); src.connect(f2); f1.connect(g); f2.connect(g2); g2.connect(g);
    g.connect(out(o.bus || 'sfx', o.pan));
    const base = o.pitch || 110;
    let t = t0 + 0.02;
    while (t < t0 + dur) {
      const syl = 0.08 + Math.random() * 0.14;
      if (!o.whisper) src.frequency.setValueAtTime(base * (0.85 + Math.random() * 0.35), t);
      f1.frequency.setValueAtTime(320 + Math.random() * 500, t);
      f2.frequency.setValueAtTime(950 + Math.random() * 1300, t);
      g.gain.setValueAtTime(0.0, t);
      g.gain.linearRampToValueAtTime(vol * (0.6 + Math.random() * 0.4), t + 0.03);
      g.gain.linearRampToValueAtTime(vol * 0.15, t + syl);
      t += syl + (Math.random() < 0.15 ? 0.16 : 0.015);
    }
    g.gain.linearRampToValueAtTime(0, t + 0.05);
    src.start(t0);
    src.stop(t + 0.1);
  };

  Object.assign(A, S);
  A.sfx = S;

  // ---------- Timed/periodic sounds, ticked every frame ----------
  A.update = function (dt) {
    if (!ctx) return;
    const h = st.heart;
    if (h.on) {
      h.acc += dt;
      if (h.acc >= 60 / h.bpm) { h.acc = 0; S.heartbeat(h.vol); }
    }
    const b = st.breath;
    if (b.on) {
      b.acc -= dt;
      if (b.acc <= 0) {
        const len = U.lerp(1.4, 0.45, b.panic);
        S.breath(b.inhale, len, b.vol, b.panic);
        b.acc = len + U.lerp(0.25, 0.05, b.panic) + (b.inhale ? 0 : U.lerp(0.9, 0.1, b.panic));
        b.inhale = !b.inhale;
      }
    }
    const m = st.monitor;
    if (m.on) {
      m.acc += dt;
      if (m.acc >= 60 / m.bpm) { m.acc = 0; S.beep(); }
    }
    if (st.crickets.on) {
      st.crickets.acc -= dt;
      if (st.crickets.acc <= 0) { S.cricket(Math.random() * 1.6 - 0.8); st.crickets.acc = 0.15 + Math.random() * 0.9; }
    }
    if (st.drips.on) {
      st.drips.acc -= dt;
      if (st.drips.acc <= 0) { S.drip(-0.6); st.drips.acc = 1.2 + Math.random() * 3.5; }
    }
    if (st.owl.on) {
      st.owl.acc -= dt;
      if (st.owl.acc <= 0) { S.owl(); st.owl.acc = 9 + Math.random() * 12; }
    }
    if (st.creaks.on) {
      st.creaks.acc -= dt;
      if (st.creaks.acc <= 0) { S.creak(0.05 + Math.random() * 0.06, 0.8 + Math.random()); st.creaks.acc = 12 + Math.random() * 18; }
    }
  };

  G.Audio = A;
})(window.Game);
