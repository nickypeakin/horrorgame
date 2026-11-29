// Keyboard + mouse. Uses pointer lock for mouse-look; if the browser refuses
// pointer lock, holding the mouse button and dragging also looks around.
(function (G) {
  const I = {
    keys: {}, hits: {}, dx: 0, dy: 0, locked: false, dragging: false, target: null,
    onLockChange: null, onLockError: null, onKey: null,
  };

  I.init = function (target) {
    I.target = target;
    window.addEventListener('keydown', (e) => {
      if (!I.keys[e.code]) I.hits[e.code] = true;
      I.keys[e.code] = true;
      if (I.onKey) I.onKey(e);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && !isTyping(e)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { I.keys[e.code] = false; });
    window.addEventListener('blur', () => { I.keys = {}; I.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (I.locked || I.dragging) { I.dx += e.movementX || 0; I.dy += e.movementY || 0; }
    });
    target.addEventListener('mousedown', (e) => { if (!I.locked && e.button === 0) I.dragging = true; });
    window.addEventListener('mouseup', () => { I.dragging = false; });
    document.addEventListener('pointerlockchange', () => {
      I.locked = document.pointerLockElement === target;
      if (I.onLockChange) I.onLockChange(I.locked);
    });
    document.addEventListener('pointerlockerror', () => { if (I.onLockError) I.onLockError(); });
  };
  function isTyping(e) { return e.target && (e.target.tagName === 'INPUT' && e.target.type !== 'range'); }

  I.requestLock = function () {
    try {
      const p = I.target.requestPointerLock();
      if (p && p.catch) p.catch(() => { if (I.onLockError) I.onLockError(); });
    } catch (e) { if (I.onLockError) I.onLockError(); }
  };
  I.exitLock = function () { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignore */ } };
  I.down = (code) => !!I.keys[code];
  I.hit = (code) => !!I.hits[code];
  I.take = function () { const d = { dx: I.dx, dy: I.dy }; I.dx = 0; I.dy = 0; return d; };
  I.endFrame = function () { I.hits = {}; };

  G.Input = I;
})(window.Game);
