// Small math + helper toolkit shared by every other file.
// Everything in the game hangs off one global object: window.Game (G).
window.Game = window.Game || {};

(function (G) {
  const U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  // 0..1 progress of v between a and b (clamped)
  U.inv = (a, b, v) => U.clamp((v - a) / (b - a), 0, 1);
  U.smooth = (t) => t * t * (3 - 2 * t);
  U.smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  U.easeOut = (t) => 1 - Math.pow(1 - t, 3);
  U.easeIn = (t) => t * t * t;
  U.easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // eased progress of time T between a and b
  U.seg = (T, a, b, f) => (f || U.smooth)(U.inv(a, b, T));
  // frame-rate independent smoothing
  U.damp = (a, b, k, dt) => U.lerp(a, b, 1 - Math.exp(-k * dt));
  U.wrap = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  U.dampAngle = (a, b, k, dt) => a + U.wrap(b - a) * (1 - Math.exp(-k * dt));
  // yaw (rotation.y) that makes a -Z facing object look along (dx, dz)
  U.yawTo = (dx, dz) => Math.atan2(-dx, -dz);

  // Seeded random so the procedural textures/levels look the same every time.
  U.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  function hash(i) {
    let h = Math.imul(i ^ 0x27d4eb2d, 0x165667b1);
    h ^= h >>> 15;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    return ((h >>> 0) / 4294967296) * 2 - 1;
  }
  // smooth 1D value noise in -1..1 (used for camera shake)
  U.noise = function (x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return U.lerp(hash(i), hash(i + 1), u);
  };

  U.v3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // Linear keyframe track: [[t, value], ...] -> value at T (values can be numbers or [x,y,z])
  U.track = function (keys, T, ease) {
    if (T <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (T <= b[0]) {
        const p = (ease || U.smooth)((T - a[0]) / (b[0] - a[0]));
        if (Array.isArray(a[1])) return a[1].map((v, k) => U.lerp(v, b[1][k], p));
        return U.lerp(a[1], b[1], p);
      }
    }
    return keys[keys.length - 1][1];
  };

  U.store = {
    get(key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, val) {
      try { window.localStorage.setItem(key, val); } catch (e) { /* storage blocked */ }
    },
  };

  G.U = U;
})(window.Game);
