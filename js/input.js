'use strict';
// Keyboard, mouse and touch input.
const Input = (() => {
  const keys = Object.create(null);
  const hits = Object.create(null);
  let mdx = 0, mdy = 0, locked = false, dragging = false;
  let canvas = null;
  const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Tab'];

  const touch = {
    enabled: false, stickId: null, sx: 0, sy: 0, mx: 0, my: 0,
    camId: null, cx: 0, cy: 0, jump: false, dive: false,
  };

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!keys[e.code]) hits[e.code] = true;
    keys[e.code] = true;
    if (GAME_KEYS.includes(e.code) && document.body.classList.contains('in-round')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  function attach(c) {
    canvas = c;
    document.addEventListener('pointerlockchange', () => {
      locked = document.pointerLockElement === canvas;
      if (api.onLockChange) api.onLockChange(locked);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) dragging = true;
    });
    window.addEventListener('mouseup', () => { dragging = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (locked || dragging) {
        mdx += e.movementX || 0;
        mdy += e.movementY || 0;
      }
    });
    setupTouch();
  }

  function setupTouch() {
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (!isTouch) return;
    const root = document.getElementById('touch');
    if (!root) return;
    touch.enabled = true;
    document.body.classList.add('touch');
    const stick = root.querySelector('.stick');
    const knob = root.querySelector('.knob');
    const jumpBtn = root.querySelector('.tbtn.jump');
    const diveBtn = root.querySelector('.tbtn.dive');
    const press = (btn, key) => {
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); touch[key] = true; btn.classList.add('on'); }, { passive: false });
      btn.addEventListener('touchend', (e) => { e.preventDefault(); btn.classList.remove('on'); }, { passive: false });
    };
    press(jumpBtn, 'jump');
    press(diveBtn, 'dive');
    root.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.target.closest('.tbtn')) continue;
        if (t.clientX < window.innerWidth * 0.45 && touch.stickId === null) {
          touch.stickId = t.identifier; touch.sx = t.clientX; touch.sy = t.clientY;
          touch.mx = touch.my = 0;
          stick.style.left = t.clientX + 'px'; stick.style.top = t.clientY + 'px';
          stick.classList.add('on');
          knob.style.transform = 'translate(-50%,-50%)';
        } else if (touch.camId === null) {
          touch.camId = t.identifier; touch.cx = t.clientX; touch.cy = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    root.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === touch.stickId) {
          let dx = t.clientX - touch.sx, dy = t.clientY - touch.sy;
          const len = Math.hypot(dx, dy), max = 55;
          if (len > max) { dx = dx / len * max; dy = dy / len * max; }
          touch.mx = dx / max; touch.my = -dy / max;
          knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        } else if (t.identifier === touch.camId) {
          mdx += (t.clientX - touch.cx) * 1.6;
          mdy += (t.clientY - touch.cy) * 1.6;
          touch.cx = t.clientX; touch.cy = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === touch.stickId) {
          touch.stickId = null; touch.mx = touch.my = 0; stick.classList.remove('on');
        } else if (t.identifier === touch.camId) touch.camId = null;
      }
    };
    root.addEventListener('touchend', end);
    root.addEventListener('touchcancel', end);
  }

  const api = {
    onLockChange: null,
    down: (code) => !!keys[code],
    hit(code) {
      if (hits[code]) { hits[code] = false; return true; }
      return false;
    },
    clearHits() { for (const k in hits) hits[k] = false; },
    look() {
      const r = { x: mdx, y: mdy };
      mdx = 0; mdy = 0;
      return r;
    },
    move() {
      let x = 0, y = 0;
      if (keys.KeyW || keys.ArrowUp) y += 1;
      if (keys.KeyS || keys.ArrowDown) y -= 1;
      if (keys.KeyD || keys.ArrowRight) x += 1;
      if (keys.KeyA || keys.ArrowLeft) x -= 1;
      if (touch.enabled && touch.stickId !== null) { x += touch.mx; y += touch.my; }
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      return { x, y };
    },
    jumpHit() {
      let j = this.hit('Space');
      if (touch.jump) { touch.jump = false; j = true; }
      return j;
    },
    jumpHeld: () => !!keys.Space,
    diveHit() {
      let d = this.hit('ShiftLeft') || this.hit('ShiftRight') || this.hit('KeyE') || this.hit('KeyC');
      if (touch.dive) { touch.dive = false; d = true; }
      return d;
    },
    lock() {
      if (!canvas || touch.enabled || locked) return;
      try {
        const p = canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch (e) { /* ignore */ }
    },
    unlock() {
      if (document.pointerLockElement) document.exitPointerLock();
    },
    get locked() { return locked; },
    get touch() { return touch.enabled; },
    attach,
  };
  return api;
})();
