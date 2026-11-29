// Boots the game: renderer, scenes, menus, the state machine and the main loop.
// States: loading -> splash -> title -> cutscene -> play  (paused can come from cutscene/play)
(function (G) {
  const U = G.U, S = G.Settings, A = G.Audio, FX = G.FX, I = G.Input;
  const game = { state: 'loading', pausedFrom: null, flags: {} };
  G.game = game;
  let renderer, camera, scenes, cast, player, director, ctx;
  let activeKey = 'forest';
  let last = 0, simTime = 0, titleT = 0, skipHold = 0, skipShow = 0, fpsAcc = 0, fpsFrames = 0;
  let shadowsOn = false;
  const $ = (id) => document.getElementById(id);

  // ---------- screens ----------
  const SCREENS = ['loading', 'splash', 'title-screen', 'pause-screen', 'settings-screen', 'controls-screen', 'click-to-play', 'inventory-screen'];
  let backTo = 'title-screen';
  function show(id) {
    SCREENS.forEach((s) => { $(s).hidden = s !== id; });
    const first = id && $(id).querySelector('button');
    if (first && id !== 'click-to-play') setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
  }
  function hideAll() { SCREENS.forEach((s) => { $(s).hidden = true; }); }

  // ---------- graphics ----------
  function applyGraphics() {
    const q = S.get('quality');
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(q === 'low' ? Math.min(dpr, 1) * 0.6 : q === 'medium' ? Math.min(dpr, 1) : Math.min(dpr, 1.6));
    renderer.domElement.style.imageRendering = q === 'low' ? 'pixelated' : 'auto';
    renderer.toneMappingExposure = S.get('brightness');
    const want = q === 'high';
    if (want !== shadowsOn && scenes) {
      shadowsOn = want;
      renderer.shadowMap.enabled = want;
      const B = scenes.bath;
      B.lights.bulb.castShadow = want;
      B.lights.work.castShadow = want;
      [scenes.bath.scene].concat(Object.keys(cast).map((k) => cast[k].root)).forEach((root) => root.traverse((o) => {
        if (o.isMesh && !o.material.transparent && o.material.blending === THREE.NormalBlending) { o.castShadow = want; o.receiveShadow = want; }
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
      }));
    }
    if (camera) { camera.fov = S.get('fov'); camera.updateProjectionMatrix(); }
    $('fps').hidden = !S.get('showFps');
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  // ---------- flow ----------
  function goTitle() {
    game.state = 'title';
    activeKey = 'forest';
    Object.keys(cast).forEach((k) => { cast[k].root.visible = false; });
    scenes.forest.van.group.visible = false;
    scenes.forest.house.doorPivot.rotation.y = 0;
    FX.reset();
    FX.hud(false);
    FX.set('fade', 1); FX.to('fade', 0, 2);
    show('title-screen');
    if (A.ready) {
      A.loop('wind', 0.3, 2); A.loop('drone', 0.45, 3);
      A.state.owl.on = true; A.state.owl.acc = 3; A.state.crickets.on = true;
    }
  }
  function newGame() {
    A.init(); A.resume();
    A.stopAll(0.4);
    hideAll();
    FX.reset();
    game.flags = {};
    G.Inventory.reset();
    scenes.bath.resetPickups();
    game.state = 'cutscene';
    skipShow = 5;
    director.start(0);
  }
  function startPlay() {
    game.state = 'play';
    player.enabled = true;
    FX.to('letterbox', 0, 0.6);
    FX.hud(true);
    FX.skip(false);
    FX.hint('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp; <kbd>Mouse</kbd> look &nbsp; <kbd>E</kbd> examine &nbsp; <kbd>I</kbd> inventory &nbsp; <kbd>C</kbd> crouch &nbsp; <kbd>Shift</kbd> hurry &nbsp; <kbd>Esc</kbd> pause', 9);
    if (!I.locked) show('click-to-play');
  }
  function skipCutscene() {
    director.stop();
    G.Intro.skipToPlay(ctx);
    startPlay();
  }
  function pause() {
    if (game.state !== 'cutscene' && game.state !== 'play') return;
    game.pausedFrom = game.state;
    game.state = 'paused';
    I.exitLock();
    A.suspend();
    FX.skip(false);
    $('app').classList.add('paused');
    $('btn-skip').hidden = game.pausedFrom !== 'cutscene';
    show('pause-screen');
  }
  function resume() {
    if (game.state !== 'paused') return;
    A.resume();
    game.state = game.pausedFrom;
    $('app').classList.remove('paused');
    hideAll();
    if (game.state === 'play') { I.requestLock(); if (!I.locked && !game.dragMode) show('click-to-play'); }
  }
  function quitToTitle() {
    $('app').classList.remove('paused');
    director.stop();
    player.deactivate();
    A.resume();
    A.stopAll(0.6);
    I.exitLock();
    goTitle();
  }

  // ---------- examining things ----------
  const LINES = {
    door() {
      A.rattle();
      FX.shake(0.08);
      if (!game.flags.doorTried) {
        game.flags.doorTried = true;
        setTimeout(() => FX.objective('Find something to pick the lock'), 1800);
        return 'Locked from the outside. There’s a keyhole... if I had something thin and stiff, I could try to pick it.';
      }
      return 'Still locked. I need something to pick it with.';
    },
    window: () => 'Boarded up tight. The nails are rusted in deep.',
    mirror: () => 'Somebody wrote on the glass. “DON’T PULL IT.”',
    cabinet: () => { A.rattle(); return 'The cabinet door is rusted shut. Maybe I can pry it open later.'; },
    sink: () => { A.loop('water', 0.12, 0.1); setTimeout(() => A.stopLoop('water', 0.5), 1600); A.squeak(); return 'Brown water. It smells like old pennies.'; },
    toilet: () => 'Don’t look in there. Just... don’t.',
    tub: () => 'That’s where they... I don’t want to think about it.',
    tray: () => { A.clank(0.08); return 'Bloody gauze and empty syringes. They took everything sharp.'; },
    bucket: () => 'Something dried at the bottom. I’m not touching that.',
    iv: () => 'Whatever is in this bag is keeping me alive. I can’t leave it behind.',
    port: () => { A.clank(0.06); return 'It’s screwed into my chest. The valve has a strange little keyhole. I’d need some kind of special tool to get it out.'; },
  };
  function examine() {
    const it = player.interact();
    if (!it) return;
    if (it.pickup) { pickUp(it); return; }
    if (!LINES[it.name]) return;
    FX.message(LINES[it.name](), 4.6);
  }
  function pickUp(it) {
    const added = G.Inventory.add(it.pickup);
    if (!added) { FX.message('No room for that. Move things around in your inventory.', 3); return; }
    scenes.bath.take(it);
    player.clearFocus();
    A.rustle(0.3); A.clank(0.06);
    let text = 'Picked up the ' + it.label + '.';
    if (!game.flags.invHint) { game.flags.invHint = true; text += ' Press I to look at your inventory.'; }
    if (G.Inventory.has('fork') && G.Inventory.has('scrap')) text = 'A fork and a strip of metal. If I bend them right... maybe I could pick that lock.';
    FX.message(text, 4.6);
  }

  // ---------- inventory ----------
  function openInventory() {
    if (game.state !== 'play') return;
    game.state = 'inventory';
    I.exitLock();
    FX.prompt(null);
    G.InvUI.show();
    show('inventory-screen');
    A.rustle(0.25);
  }
  function closeInventory() {
    if (game.state !== 'inventory') return;
    G.InvUI.hide();
    game.state = 'play';
    hideAll();
    A.rustle(0.15);
    if (!game.dragMode) {
      I.requestLock();
      setTimeout(() => { if (game.state === 'play' && !I.locked) show('click-to-play'); }, 350);
    }
  }

  // ---------- UI wiring ----------
  function bindUI() {
    const hover = (e) => { if (e.target.closest('button')) A.uiHover(); };
    document.querySelectorAll('.screen').forEach((s) => s.addEventListener('mouseover', hover));
    $('splash').addEventListener('click', () => {
      A.init(); A.resume();
      goTitle();
    });
    $('btn-new').addEventListener('click', () => { A.uiClick(); newGame(); });
    $('btn-settings').addEventListener('click', () => { A.uiClick(); openSettings('title-screen'); });
    $('btn-controls').addEventListener('click', () => { A.uiClick(); backTo = 'title-screen'; show('controls-screen'); });
    $('btn-full').addEventListener('click', () => { A.uiClick(); toggleFullscreen(); });
    $('btn-resume').addEventListener('click', () => { A.uiClick(); resume(); });
    $('btn-psettings').addEventListener('click', () => { A.uiClick(); openSettings('pause-screen'); });
    $('btn-pcontrols').addEventListener('click', () => { A.uiClick(); backTo = 'pause-screen'; show('controls-screen'); });
    $('btn-quit').addEventListener('click', () => { A.uiClick(); quitToTitle(); });
    $('btn-skip').addEventListener('click', () => { A.uiClick(); if (game.pausedFrom === 'cutscene') { A.resume(); $('app').classList.remove('paused'); game.state = 'cutscene'; hideAll(); skipCutscene(); } });
    document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { A.uiClick(); show(backTo); }));
    $('btn-reset').addEventListener('click', () => { A.uiClick(); S.reset(); S.buildUI($('settings-list')); });
    $('btn-inv-close').addEventListener('click', () => { A.uiClick(); closeInventory(); });
    G.InvUI.init();
    $('click-to-play').addEventListener('click', () => {
      I.requestLock();
      setTimeout(() => { if (I.locked) hideAll(); }, 250);
    });
    I.onLockChange = (locked) => {
      if (locked) { if (game.state === 'play') hideAll(); game.dragMode = false; } else if (game.state === 'play') pause();
    };
    I.onLockError = () => {
      if (game.state !== 'play') return;
      game.dragMode = true;
      hideAll();
      FX.hint('Mouse lock is blocked here, so <b>hold the left mouse button and drag</b> to look around (or use the arrow keys).', 8);
    };
    I.onKey = (e) => {
      if (game.state === 'cutscene') {
        skipShow = 3;
        if (e.code === 'Escape' || e.code === 'KeyP') pause();
      } else if (game.state === 'play') {
        if (e.code === 'KeyP' || (e.code === 'Escape' && !I.locked)) pause();
        if (e.code === 'KeyE' || e.code === 'KeyF') examine();
        if (e.code === 'KeyI' || e.code === 'Tab') openInventory();
      } else if (game.state === 'inventory') {
        if (e.code === 'KeyI' || e.code === 'Tab' || e.code === 'Escape') closeInventory();
        if (e.code === 'KeyR') G.InvUI.rotate();
      } else if (game.state === 'paused' && (e.code === 'KeyP')) resume();
      else if (game.state === 'splash' && (e.code === 'Enter' || e.code === 'Space')) $('splash').click();
    };
    S.onChange((k) => { if (k === '*' || ['quality', 'brightness', 'fov', 'showFps'].includes(k)) applyGraphics(); });
  }
  function openSettings(from) {
    backTo = from;
    S.buildUI($('settings-list'));
    show('settings-screen');
  }
  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => FX.message('Fullscreen is not available here.', 2.5));
    } catch (e) { /* not supported */ }
  }

  // ---------- frame ----------
  function updateTitle(dt) {
    titleT += dt;
    const a = titleT * 0.035;
    camera.position.set(Math.sin(a) * 4 - 1.5, 2.1 + Math.sin(titleT * 0.21) * 0.15, -191 + Math.cos(a) * 2);
    camera.up.set(0, 1, 0);
    camera.lookAt(0.6, 3.7, -212);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    tick(dt);
    renderer.render(scenes[activeKey].scene, camera);
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc > 0.5) { $('fps').textContent = Math.round(fpsFrames / fpsAcc) + ' fps'; fpsAcc = 0; fpsFrames = 0; }
  }

  function tick(dt) {
    const running = game.state !== 'paused';
    if (running) simTime += dt;

    if (game.state === 'title' || game.state === 'splash') updateTitle(dt);
    else if (game.state === 'cutscene') {
      director.update(dt);
      if (I.down('Space')) skipHold += dt; else skipHold = Math.max(0, skipHold - dt * 2);
      if (skipShow > 0) skipShow -= dt;
      FX.skip(skipShow > 0 || skipHold > 0, skipHold / 1.2);
      if (skipHold >= 1.2 && game.state === 'cutscene') { skipHold = 0; skipCutscene(); }
    } else if (game.state === 'play') {
      player.update(dt, I);
    } else if (game.state === 'inventory') {
      G.InvUI.tick(dt);
    }
    if (running) {
      scenes[activeKey].update(dt, simTime);
      FX.update(dt);
      A.update(dt);
      FX.applyCamera(camera, dt);
    }
    I.endFrame();
  }

  function precompile() {
    Object.keys(scenes).forEach((k) => {
      const sc = scenes[k].scene;
      Object.keys(cast).forEach((c) => { sc.add(cast[c].root); cast[c].root.visible = true; });
      try { renderer.compile(sc, camera); } catch (e) { /* compile is only an optimisation */ }
    });
    Object.keys(cast).forEach((c) => { scenes.forest.scene.add(cast[c].root); cast[c].root.visible = false; });
  }

  function init() {
    const canvas = $('view');
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: S.get('quality') !== 'low', powerPreference: 'high-performance' });
    } catch (e) {
      $('loading').querySelector('p').textContent = 'Your browser could not start 3D graphics (WebGL). Try another browser or turn on hardware acceleration.';
      return;
    }
    renderer.toneMapping = THREE.LinearToneMapping;
    camera = new THREE.PerspectiveCamera(S.get('fov'), window.innerWidth / window.innerHeight, 0.03, 420);
    FX.init();
    I.init(canvas);
    scenes = { street: G.Street.build(), forest: G.Forest.build(), vanInt: G.VanInterior.build(), bath: G.Bathroom.build() };
    cast = G.Chars.buildCast();
    player = G.Player.create(cast, scenes.bath, camera);
    ctx = {
      camera, scenes, cast, player,
      pov: { yaw: 0, pitch: 0 }, camLook: new THREE.Vector3(), lastStep: 0,
      outfits: {
        hoodie: { shirt: 0x5d6678, shirtMap: G.Tex.cloth('#a4aab4', 4), sleeve: 'long', hood: true },
        tank: { shirt: 0xffffff, shirtMap: G.Tex.tank(), sleeve: 'none' },
      },
      setScene(k) { activeKey = k; },
    };
    G.Intro.ctx = ctx;
    director = new G.Director(G.Intro.acts, ctx);
    director.onDone = startPlay;
    applyGraphics();
    resize();
    window.addEventListener('resize', resize);
    precompile();
    bindUI();
    game.state = 'splash';
    show('splash');
    requestAnimationFrame(loop);

    // handy for testing: Game.debug.jump('D2', 1.5)
    G.debug = {
      jump(name, t) {
        A.init();
        hideAll(); FX.reset();
        const i = director.find(name);
        if (i < 0) return 'no shot ' + name;
        game.state = 'cutscene';
        director.start(i, t || 0);
        return 'ok';
      },
      skip() { A.init(); hideAll(); game.state = 'cutscene'; skipCutscene(); hideAll(); },
      // simulate forward without drawing (tests run slower than real time)
      advance(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) tick(1 / 30); return director.time().toFixed(2); },
      time: () => director.time(),
      // freeze the game and look from an outside camera (for checking poses)
      view(p, t) { game.state = 'paused'; camera.position.set(p[0], p[1], p[2]); camera.up.set(0, 1, 0); camera.lookAt(t[0], t[1], t[2]); FX.set('blur', 0); FX.set('eyes', 1); FX.set('fade', 0); FX.set('dark', 0); FX.set('letterbox', 0); FX.update(0); },
      shots: () => director.shots.map((s) => s.name + ' ' + s.globalStart.toFixed(1)).join(', '),
      ctx, game, player,
      info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs.length }),
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window.Game);
