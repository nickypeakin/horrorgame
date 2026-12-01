'use strict';
// Small helpers shared by every other file.
const U = (() => {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
  const smooth = (t) => t * t * (3 - 2 * t);
  const wrapAngle = (a) => {
    a = (a + Math.PI) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return a - Math.PI;
  };
  const angleDamp = (a, b, lambda, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));

  // Seeded random number generator (mulberry32) with a few helpers attached.
  function rng(seed) {
    let s = seed >>> 0;
    const f = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    f.shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(f() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    };
    f.gauss = () => {
      let u = 0, v = 0;
      while (u === 0) u = f();
      while (v === 0) v = f();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    return f;
  }
  const R = rng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);

  // localStorage that never throws (private windows, blocked storage, etc.)
  const PREFIX = 'wobblerush.';
  const store = {
    get(k, d) {
      try {
        const v = localStorage.getItem(PREFIX + k);
        return v == null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* ignore */ }
    },
    remove(k) {
      try { localStorage.removeItem(PREFIX + k); } catch (e) { /* ignore */ }
    },
  };

  const NAME_A = ['Wobbly', 'Turbo', 'Sir', 'Captain', 'Mega', 'Tiny', 'Sneaky', 'Bouncy', 'Jelly', 'Fuzzy',
    'Sparkle', 'Noodle', 'Zippy', 'Giga', 'Lil', 'Doctor', 'Rapid', 'Sleepy', 'Wiggly', 'Cosmic', 'Spicy',
    'Crispy', 'Lucky', 'Fancy', 'Silly', 'Grumpy', 'Happy', 'Shiny', 'Rubber', 'Blitz', 'Pogo', 'Disco'];
  const NAME_B = ['Pickle', 'Muffin', 'Drop', 'Gizmo', 'Taco', 'Waffle', 'Pudding', 'Biscuit', 'Dumpling',
    'Sprout', 'Nugget', 'Pebble', 'Mochi', 'Gumball', 'Noodle', 'Pancake', 'Bubbles', 'Sprinkle', 'Tofu',
    'Marble', 'Button', 'Cupcake', 'Wiggles', 'Blob', 'Comet', 'Rocket', 'Jellybug', 'Pretzel', 'Toast',
    'Bonbon', 'Yeti', 'Dino', 'Squish', 'Bloop', 'Zoom'];
  function botName(r = R) {
    const style = r();
    const a = r.pick(NAME_A), b = r.pick(NAME_B);
    if (style < 0.45) return a + b;
    if (style < 0.75) return a + b + r.int(1, 99);
    if (style < 0.9) return b.toLowerCase() + '_' + r.int(10, 999);
    return 'xX' + b + 'Xx';
  }

  function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function shade(hex, f) {
    // f > 0 lightens toward white, f < 0 darkens toward black
    const c = new THREE.Color(hex);
    if (f >= 0) c.lerp(new THREE.Color(0xffffff), f);
    else c.multiplyScalar(1 + f);
    return c.getHex();
  }

  return { clamp, lerp, damp, smooth, wrapAngle, angleDamp, rng, R, store, botName, ordinal, fmtTime, el, esc, shade };
})();
