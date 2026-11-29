// Game settings: saved in the browser, drawn as a menu, read by every system.
(function (G) {
  const U = G.U;
  const KEY = 'thedonor.settings.v1';

  const schema = [
    { section: 'Camera' },
    { key: 'headBob', label: 'Head Bob', type: 'toggle', def: true },
    { key: 'headBobIntensity', label: 'Head Bob Strength', type: 'range', min: 0, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'cameraShake', label: 'Camera Shake', type: 'toggle', def: true },
    { key: 'cameraShakeIntensity', label: 'Camera Shake Strength', type: 'range', min: 0, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'idleSway', label: 'Breathing Sway', type: 'toggle', def: true },
    { key: 'fov', label: 'Field of View', type: 'range', min: 60, max: 100, step: 1, def: 75, fmt: (v) => v + '°' },

    { section: 'Controls' },
    { key: 'mouseSensitivity', label: 'Mouse Sensitivity', type: 'range', min: 0.1, max: 3, step: 0.05, def: 1, fmt: (v) => v.toFixed(2) + 'x' },
    { key: 'invertY', label: 'Invert Look Up/Down', type: 'toggle', def: false },

    { section: 'Graphics' },
    { key: 'quality', label: 'Quality', type: 'choice', options: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], def: 'medium',
      note: 'Low runs best on school Chromebooks. High adds shadows.' },
    { key: 'brightness', label: 'Brightness', type: 'range', min: 0.5, max: 1.8, step: 0.05, def: 1, fmt: pct },
    { key: 'lensEffects', label: 'Lens Effects', type: 'toggle', def: true, note: 'Colour fringing and an old-film colour grade. Turn off if the game feels slow.' },
    { key: 'filmGrain', label: 'Film Grain', type: 'toggle', def: true },
    { key: 'vignette', label: 'Vignette', type: 'toggle', def: true },
    { key: 'showFps', label: 'Show FPS', type: 'toggle', def: false },

    { section: 'Gameplay' },
    { key: 'kidnapper', label: 'Pig Mask Kidnapper', type: 'choice', options: [['normal', 'Normal'], ['easy', 'Easy'], ['off', 'Off']], def: 'normal',
      note: 'Off lets you explore the house without being hunted.' },

    { section: 'Audio' },
    { key: 'masterVolume', label: 'Master Volume', type: 'range', min: 0, max: 1, step: 0.05, def: 0.8, fmt: pct },
    { key: 'musicVolume', label: 'Music Volume', type: 'range', min: 0, max: 1, step: 0.05, def: 0.7, fmt: pct },
    { key: 'sfxVolume', label: 'Sound Effects Volume', type: 'range', min: 0, max: 1, step: 0.05, def: 1, fmt: pct },

    { section: 'Accessibility' },
    { key: 'subtitles', label: 'Subtitles', type: 'toggle', def: true },
    { key: 'subtitleSize', label: 'Subtitle Size', type: 'choice', options: [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']], def: 'medium' },
    { key: 'reduceFlashing', label: 'Reduce Flashing Lights', type: 'toggle', def: false },
  ];

  function pct(v) { return Math.round(v * 100) + '%'; }

  const S = {
    schema,
    values: {},
    listeners: [],
    load() {
      schema.forEach((r) => { if (r.key) S.values[r.key] = r.def; });
      const raw = U.store.get(KEY);
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          Object.keys(saved).forEach((k) => { if (k in S.values) S.values[k] = saved[k]; });
        } catch (e) { /* ignore broken save */ }
      }
    },
    save() { U.store.set(KEY, JSON.stringify(S.values)); },
    get(k) { return S.values[k]; },
    set(k, v) {
      S.values[k] = v;
      S.save();
      S.listeners.forEach((fn) => fn(k, v));
    },
    onChange(fn) { S.listeners.push(fn); },
    reset() {
      schema.forEach((r) => { if (r.key) S.values[r.key] = r.def; });
      S.save();
      S.listeners.forEach((fn) => fn('*'));
    },

    // Builds the settings rows inside a container element.
    buildUI(container) {
      container.innerHTML = '';
      let group = null;
      schema.forEach((r) => {
        if (r.section) {
          group = document.createElement('section');
          group.className = 'set-group';
          const h = document.createElement('h3');
          h.textContent = r.section;
          group.appendChild(h);
          container.appendChild(group);
          return;
        }
        const row = document.createElement('div');
        row.className = 'set-row';
        const id = 'set-' + r.key;
        const label = document.createElement('label');
        label.className = 'set-label';
        label.textContent = r.label;
        label.htmlFor = id;
        row.appendChild(label);
        const ctl = document.createElement('div');
        ctl.className = 'set-ctl';

        if (r.type === 'toggle') {
          const b = document.createElement('button');
          b.id = id;
          b.type = 'button';
          b.className = 'toggle';
          const paint = () => {
            const on = !!S.values[r.key];
            b.textContent = on ? 'On' : 'Off';
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          };
          b.addEventListener('click', () => { S.set(r.key, !S.values[r.key]); paint(); G.Audio && G.Audio.uiClick(); });
          paint();
          ctl.appendChild(b);
        } else if (r.type === 'range') {
          const inp = document.createElement('input');
          inp.type = 'range';
          inp.id = id;
          inp.min = r.min; inp.max = r.max; inp.step = r.step;
          inp.value = S.values[r.key];
          const val = document.createElement('output');
          val.className = 'set-val';
          const paint = () => { val.textContent = r.fmt ? r.fmt(+inp.value) : inp.value; };
          inp.addEventListener('input', () => { S.set(r.key, +inp.value); paint(); });
          paint();
          ctl.appendChild(inp);
          ctl.appendChild(val);
        } else if (r.type === 'choice') {
          const wrap = document.createElement('div');
          wrap.className = 'choice';
          wrap.id = id;
          wrap.setAttribute('role', 'radiogroup');
          r.options.forEach(([v, text]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = text;
            b.dataset.v = v;
            b.addEventListener('click', () => {
              S.set(r.key, v);
              wrap.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', x.dataset.v === v ? 'true' : 'false'));
              G.Audio && G.Audio.uiClick();
            });
            b.setAttribute('role', 'radio');
            b.setAttribute('aria-checked', S.values[r.key] === v ? 'true' : 'false');
            wrap.appendChild(b);
          });
          ctl.appendChild(wrap);
        }
        row.appendChild(ctl);
        if (r.note) {
          const n = document.createElement('p');
          n.className = 'set-note';
          n.textContent = r.note;
          row.appendChild(n);
        }
        group.appendChild(row);
      });
    },
  };

  S.load();
  G.Settings = S;
})(window.Game);
