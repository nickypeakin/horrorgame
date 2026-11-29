// Screen effects drawn with HTML layers on top of the 3D view:
// fades, the burlap bag, blinking eyelids, blur, letterbox, subtitles, and camera shake.
(function (G) {
  const U = G.U;
  const FX = {};
  const $ = (id) => document.getElementById(id);
  let el = {};
  const props = {};
  ['fade', 'white', 'bag', 'bagDrop', 'blur', 'eyes', 'letterbox', 'dark', 'red'].forEach((k) => { props[k] = { v: 0, from: 0, to: 0, t: 0, d: 0, ease: U.smooth }; });
  props.eyes.v = 1;
  const timers = { sub: 0, chapter: 0, hint: 0, title: 0, msg: 0 };
  let lastFilter = '';
  let time = 0;

  const SPEAKERS = {
    k1: { name: 'Masked Man', cls: 'sp-k1' },
    k2: { name: 'White Mask', cls: 'sp-k2' },
    doctor: { name: 'The Doctor', cls: 'sp-doc' },
    you: { name: 'You', cls: 'sp-you' },
  };

  FX.init = function () {
    el = {
      canvas: $('view'), fade: $('fx-fade'), white: $('fx-white'), bag: $('fx-bag'),
      lidT: document.querySelector('#fx-lids .top'), lidB: document.querySelector('#fx-lids .bottom'),
      barT: document.querySelector('#letterbox .top'), barB: document.querySelector('#letterbox .bottom'),
      vignette: $('fx-vignette'), grain: $('fx-grain'), red: $('fx-red'),
      chapter: $('chapter'), chMain: document.querySelector('#chapter .chapter-main'), chSub: document.querySelector('#chapter .chapter-sub'),
      title: $('title-card'), sub: $('subtitle'), subSpeaker: document.querySelector('#subtitle .speaker'), subLine: document.querySelector('#subtitle .line'),
      prompt: $('prompt'), objective: $('objective'), objText: document.querySelector('#objective .text'),
      hint: $('hint'), msg: $('message'), skip: $('skip'), skipFill: document.querySelector('#skip .skip-fill'),
    };
    el.bag.style.backgroundImage = 'url(' + G.Tex.bagOverlay() + ')';
    const g = G.Tex.grainFrames(1)[0];
    el.grain.style.backgroundImage = 'url(' + g + ')';
    FX.applySettings();
    G.Settings.onChange(() => FX.applySettings());
  };

  FX.applySettings = function () {
    const S = G.Settings;
    el.grain.hidden = !S.get('filmGrain');
    el.vignette.hidden = !S.get('vignette');
    document.documentElement.dataset.subsize = S.get('subtitleSize');
  };

  FX.set = function (name, v) { const p = props[name]; p.v = p.to = v; p.d = 0; };
  FX.to = function (name, v, dur, ease) {
    const p = props[name];
    if (!dur) { FX.set(name, v); return; }
    p.from = p.v; p.to = v; p.t = 0; p.d = dur; p.ease = ease || U.smooth;
  };
  FX.get = (name) => props[name].v;

  // ---- text ----
  FX.say = function (who, text, dur, opts) {
    opts = opts || {};
    const isThought = who === 'think';
    if (!isThought && !opts.always && !G.Settings.get('subtitles')) return;
    const sp = SPEAKERS[who];
    el.sub.className = 'show ' + (sp ? sp.cls : 'sp-think');
    el.subSpeaker.textContent = sp ? sp.name : '';
    el.subSpeaker.hidden = !sp;
    el.subLine.textContent = text;
    timers.sub = dur || 3;
  };
  FX.clearSay = function () { el.sub.className = ''; timers.sub = 0; };
  // short message for examining objects during gameplay
  FX.message = function (text, dur) {
    el.msg.textContent = text;
    el.msg.classList.add('show');
    timers.msg = dur || 3.5;
  };
  FX.chapter = function (main, sub, dur) {
    el.chMain.textContent = main;
    el.chSub.textContent = sub || '';
    el.chapter.classList.add('show');
    timers.chapter = dur || 3;
  };
  FX.titleCard = function (dur) { el.title.classList.add('show'); timers.title = dur || 4; };
  FX.objective = function (text) {
    if (!text) { el.objective.classList.remove('show'); return; }
    el.objText.textContent = text;
    el.objective.classList.remove('show', 'flash');
    void el.objective.offsetWidth;
    el.objective.classList.add('show', 'flash');
  };
  FX.hint = function (html, dur) {
    el.hint.innerHTML = html;
    el.hint.classList.add('show');
    timers.hint = dur || 6;
  };
  FX.prompt = function (text) {
    if (text) { el.prompt.innerHTML = '<kbd>E</kbd> ' + text; el.prompt.classList.add('show'); } else el.prompt.classList.remove('show');
  };
  FX.skip = function (visible, p) {
    el.skip.classList.toggle('show', !!visible);
    el.skipFill.style.transform = 'scaleX(' + U.clamp(p || 0, 0, 1) + ')';
  };
  FX.hud = function (on) { document.getElementById('hud').classList.toggle('on', !!on); };

  FX.reset = function () {
    Object.keys(props).forEach((k) => FX.set(k, 0));
    FX.set('eyes', 1);
    FX.clearSay();
    el.chapter.classList.remove('show');
    el.title.classList.remove('show');
    el.hint.classList.remove('show');
    el.msg.classList.remove('show');
    FX.prompt(null);
    FX.objective(null);
    FX.trauma = 0; FX.rumble = 0;
    FX.skip(false, 0);
  };

  // ---- camera shake ----
  FX.trauma = 0;
  FX.rumble = 0;
  FX.shake = function (amount) { FX.trauma = Math.min(1, FX.trauma + amount); };
  FX.applyCamera = function (cam, dt) {
    FX.trauma = Math.max(0, FX.trauma - dt * 1.15);
    const S = G.Settings;
    if (!S.get('cameraShake')) return;
    const k = S.get('cameraShakeIntensity');
    const s = FX.trauma * FX.trauma * k;
    const r = FX.rumble * k;
    if (s + r < 0.0005) return;
    const t = time;
    cam.rotateX(U.noise(t * 24 + 1) * 0.05 * s + U.noise(t * 7 + 11) * 0.012 * r);
    cam.rotateY(U.noise(t * 24 + 31) * 0.05 * s + U.noise(t * 6 + 41) * 0.008 * r);
    cam.rotateZ(U.noise(t * 22 + 57) * 0.07 * s + U.noise(t * 5 + 71) * 0.015 * r);
    cam.translateX(U.noise(t * 24 + 91) * 0.03 * s);
    cam.translateY(U.noise(t * 24 + 123) * 0.03 * s + U.noise(t * 9 + 133) * 0.012 * r);
  };

  // ---- per-frame ----
  FX.update = function (dt) {
    time += dt;
    Object.keys(props).forEach((k) => {
      const p = props[k];
      if (p.d > 0) {
        p.t += dt;
        const q = Math.min(1, p.t / p.d);
        p.v = U.lerp(p.from, p.to, p.ease(q));
        if (q >= 1) p.d = 0;
      }
    });
    el.fade.style.opacity = props.fade.v.toFixed(3);
    el.white.style.opacity = props.white.v.toFixed(3);
    el.red.style.opacity = props.red.v.toFixed(3);
    const bag = props.bag.v;
    el.bag.style.opacity = bag.toFixed(3);
    if (bag > 0.001) {
      const breath = 1.03 + Math.sin(time * 2.6) * 0.025;
      el.bag.style.transform = 'translateY(' + ((1 - props.bagDrop.v) * -110).toFixed(1) + '%) scale(' + breath.toFixed(3) + ')';
    }
    const eyes = props.eyes.v;
    el.lidT.style.transform = 'translateY(' + (-eyes * 102).toFixed(1) + '%)';
    el.lidB.style.transform = 'translateY(' + (eyes * 102).toFixed(1) + '%)';
    const lb = props.letterbox.v;
    el.barT.style.transform = 'scaleY(' + lb.toFixed(3) + ')';
    el.barB.style.transform = 'scaleY(' + lb.toFixed(3) + ')';

    const blur = props.blur.v + bag * props.bagDrop.v * 4;
    const bright = 1 - bag * props.bagDrop.v * 0.25 - props.dark.v;
    const f = (blur > 0.05 ? 'blur(' + blur.toFixed(1) + 'px) ' : '') + (Math.abs(bright - 1) > 0.01 ? 'brightness(' + bright.toFixed(2) + ')' : '');
    if (f !== lastFilter) { el.canvas.style.filter = f || 'none'; lastFilter = f; }

    if (timers.sub > 0) { timers.sub -= dt; if (timers.sub <= 0) el.sub.className = ''; }
    if (timers.msg > 0) { timers.msg -= dt; if (timers.msg <= 0) el.msg.classList.remove('show'); }
    if (timers.chapter > 0) { timers.chapter -= dt; if (timers.chapter <= 0) el.chapter.classList.remove('show'); }
    if (timers.title > 0) { timers.title -= dt; if (timers.title <= 0) el.title.classList.remove('show'); }
    if (timers.hint > 0) { timers.hint -= dt; if (timers.hint <= 0) el.hint.classList.remove('show'); }
  };

  G.FX = FX;
})(window.Game);
