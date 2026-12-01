// Boots the game: renderer, scenes, menus, the state machine and the main loop.
// States: loading > splash > title > cutscene > play
//         play <-> inventory / reading (a note) / cctv (security cameras) / caught / paused
(function (G) {
  const U = G.U, S = G.Settings, A = G.Audio, FX = G.FX, I = G.Input;
  const game = { state: 'loading', pausedFrom: null, flags: {}, notes: [] };
  G.game = game;
  let renderer, camera, scenes, cast, player, director, ctx, house, pig, flash, dust;
  let activeKey = 'forest';
  let last = 0, simTime = 0, titleT = 0, skipHold = 0, skipShow = 0, fpsAcc = 0, fpsFrames = 0;
  let shadowsOn = false;
  let cctvIndex = 0, monitorI = 0, caughtT = 0;
  const monitorRT = [];
  const lightRef = new THREE.Vector3(), _v = new THREE.Vector3();
  const $ = (id) => document.getElementById(id);

  // ---------- screens ----------
  const SCREENS = ['loading', 'splash', 'title-screen', 'pause-screen', 'settings-screen', 'controls-screen', 'click-to-play', 'inventory-screen', 'note-screen', 'map-screen'];
  let backTo = 'title-screen';
  function show(id) {
    SCREENS.forEach((s) => { $(s).hidden = s !== id; });
    const first = id && $(id).querySelector('button:not([hidden])');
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
      if (flash) { // on High the flashlight throws real shadows
        flash.light.castShadow = want;
        flash.light.shadow.mapSize.set(1024, 1024);
        flash.light.shadow.bias = -0.0006;
        flash.light.shadow.camera.near = 0.15; flash.light.shadow.camera.far = 15;
      }
      [scenes.bath.scene].concat(Object.keys(cast).map((k) => cast[k].root)).forEach((root) => root.traverse((o) => {
        if (o.isMesh && !o.material.transparent && o.material.blending === THREE.NormalBlending) { o.castShadow = want; o.receiveShadow = want; }
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
      }));
    }
    if (camera) { camera.fov = S.get('fov'); camera.updateProjectionMatrix(); }
    $('fps').hidden = !S.get('showFps');
    if (renderer) G.Post.resize(renderer);
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    G.Post.resize(renderer);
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
    $('btn-continue').hidden = !readSave();
    game.confirmNew = false; $('btn-new').textContent = 'New Game';
    show('title-screen');
    if (A.ready) {
      A.loop('wind', 0.3, 2); A.loop('drone', 0.45, 3);
      A.state.owl.on = true; A.state.owl.acc = 3; A.state.crickets.on = true;
    }
  }
  function resetWorld() {
    game.flags = { fusesFound: 0, caught: 0 };
    game.notes = [];
    game.fear = 0; game.wasOutside = undefined; game.visited = {}; game.saveT = 0;
    if (flash) flash.reset();
    G.Inventory.reset();
    scenes.bath.resetPickups();
    house.L.reset();
    pig.reset();
    scenes.bath.props.underDoor.visible = true; scenes.bath.props.underGlow.visible = true;
  }
  function newGame() {
    A.init(); A.resume();
    A.stopAll(0.4);
    hideAll();
    FX.reset();
    resetWorld();
    game.state = 'cutscene';
    skipShow = 5;
    director.start(0);
  }
  function startPlay() {
    game.state = 'play';
    game.inPlay = true;
    player.enabled = true;
    setTimeout(saveGame, 1500);
    FX.to('letterbox', 0, 0.6);
    FX.hud(true);
    FX.skip(false);
    FX.hint('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp; <kbd>Mouse</kbd> look &nbsp; <kbd>E</kbd> use &nbsp; <kbd>I</kbd> inventory &nbsp; <kbd>C</kbd> crouch &nbsp; <kbd>Shift</kbd> hurry &nbsp; <kbd>Esc</kbd> pause', 9);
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
    if (game.state === 'play') saveGame();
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
    if (game.state === 'play') relock();
  }
  function relock() {
    if (game.dragMode) return;
    I.requestLock();
    setTimeout(() => { if (game.state === 'play' && !I.locked) show('click-to-play'); }, 350);
  }
  function quitToTitle() {
    if (game.pausedFrom === 'play') { game.state = 'play'; saveGame(); }
    game.inPlay = false;
    $('app').classList.remove('paused', 'cctv');
    director.stop();
    player.deactivate();
    pig.reset();
    A.resume();
    A.stopAll(0.6);
    I.exitLock();
    goTitle();
  }

  // ---------- saving (automatic, in this browser) ----------
  const SAVE_KEY = 'theDonor.save.v1';
  // a save only fits the house it was made in (if the house changes, old saves are ignored)
  const saveSig = () => house.L.interactables.length + ':' + house.L.rooms.length + ':' + house.L.nodes.length;
  function readSave() {
    try { const sv = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return sv && sv.sig === saveSig() ? sv : null; } catch (e) { return null; }
  }
  function saveGame() {
    const st = game.state === 'paused' ? game.pausedFrom : game.state;
    if (!game.inPlay || game.flags.respawning || !['play', 'inventory', 'reading', 'map', 'cctv'].includes(st)) return;
    const L = house.L, p = player.hidden ? player.hidden.out : player.pos;
    const sv = {
      sig: saveSig(), t: Date.now(),
      inv: G.Inventory.items.map((i) => [i.id, i.x, i.y, i.rot ? 1 : 0]),
      notes: game.notes, flags: game.flags, visited: game.visited,
      its: L.interactables.map((it) => [it.open ? 1 : 0, it.locked || 0, it.taken ? 1 : 0, it.count || 0, it.powered ? 1 : 0]),
      pl: [p.x, player.pos.y, p.z, player.yaw], light: [flash.on ? 1 : 0, Math.round(flash.battery)],
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) { /* storage blocked: nothing we can do */ }
    game.saveT = 0;
  }
  function continueGame() {
    const sv = readSave();
    if (!sv) { $('btn-continue').hidden = true; return; }
    A.init(); A.resume(); A.stopAll(0.4);
    hideAll(); FX.reset();
    resetWorld();
    director.stop();
    G.Intro.skipToPlay(ctx);
    applySave(sv);
    startPlay();
    FX.message('Welcome back. (The game saves by itself as you play.)', 4);
  }
  function applySave(sv) {
    const L = house.L, Inv = G.Inventory;
    Inv.reset();
    sv.inv.forEach(([id, x, y, rot]) => { const d = Inv.DEFS[id]; if (d) Inv.items.push({ id, name: d.name, desc: d.desc, w: d.w, h: d.h, x, y, rot: !!rot }); });
    game.notes = sv.notes || [];
    game.flags = Object.assign({ fusesFound: 0, caught: 0 }, sv.flags, { respawning: false });
    game.visited = sv.visited || {};
    L.loading = true; // put everything back quietly
    sv.its.forEach(([open, locked, taken, count, powered], i) => {
      const it = L.interactables[i];
      if (!it) return;
      it.locked = locked || null;
      if (taken) { it.taken = true; if (it.group) it.group.visible = false; if (it.bathItem) scenes.bath.take(it.bathItem); }
      if (open && it.setOpen && !it.open) it.setOpen(true, true);
      if (it.kind === 'fusebox') {
        it.count = count; it.powered = !!powered;
        it.slots.forEach((sl, k) => { sl.fuse.visible = k < count; sl.led.material.color.setHex(k < count ? 0x30ff60 : 0x401010); });
        if (powered) it.lever.rotation.x = -1.2;
      }
    });
    L.anims.forEach((a) => { a.obj[a.prop][a.axis] = a.to; });
    L.anims.length = 0; L.noises.length = 0;
    L.loading = false;
    player.spawn(sv.pl[0], sv.pl[2], sv.pl[3], 0, sv.pl[1]);
    flash.have = Inv.has('flashlight');
    if (sv.light) { flash.battery = sv.light[1]; flash.on = !!sv.light[0] && flash.have; }
    if (game.flags.leftBath) {
      scenes.bath.props.underDoor.visible = false; scenes.bath.props.underGlow.visible = false;
      fuseObjective();
      if (game.flags.power) A.loop('buzz', 0.02, 1);
      pig.activate(farNode(player.pos)); // he starts somewhere well away from you
    } else FX.objective('Escape the bathroom');
  }
  function farNode(p) {
    const ns = house.L.nodes.filter((n) => !n.id.startsWith('door') && !n.id.startsWith('bath') && !n.id.startsWith('stair') && n.p.distanceTo(p) > 12);
    return (ns.length ? ns[Math.floor(Math.random() * ns.length)] : house.L.nodes.find((n) => n.id === 'kitchen1')).p;
  }
  function newGameClick() {
    if (readSave() && !game.confirmNew) { // don't wipe a save by accident
      game.confirmNew = true;
      $('btn-new').textContent = 'Start over? Click again';
      setTimeout(() => { game.confirmNew = false; $('btn-new').textContent = 'New Game'; }, 3500);
      return;
    }
    newGame();
  }

  // ---------- the house map ----------
  function openMap() {
    if (!G.Inventory.has('map')) return;
    if (game.state === 'inventory') G.InvUI.hide();
    game.state = 'map';
    game.pick = null; $('pick').classList.remove('show');
    I.exitLock(); FX.prompt(null);
    G.MapUI.draw($('map-canvas'), house, player.pos, player.yaw, game.visited);
    show('map-screen');
    A.rustle(0.25);
  }
  function closeMap() {
    if (game.state !== 'map') return;
    game.state = 'play';
    hideAll(); A.rustle(0.15); relock();
  }

  // ---------- objectives ----------
  function fuseObjective() {
    const fb = house.fuseBox.it;
    if (fb.powered) FX.objective('The power is back on. Something in the house just woke up...');
    else FX.objective('Find the fuses (' + game.flags.fusesFound + '/4) for the fuse box in the electrical room');
  }

  // ---------- examining & using things ----------
  const LINES = {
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
  function prompt(it) {
    const lock = it.locked && !it.open ? ' (locked)' : '';
    switch (it.kind) {
      case 'door': return (it.open ? 'Close ' : 'Open ') + it.label.toLowerCase() + lock;
      case 'drawer': return (it.open ? 'Close ' : 'Open ') + it.label.toLowerCase() + lock;
      case 'pickup': return 'Pick up ' + it.label;
      case 'note': return 'Read ' + it.label;
      case 'examine': return 'Examine ' + it.label;
      case 'hide': return it.label;
      case 'fusebox': return 'Use the fuse box (' + (it.count || 0) + '/4)';
      case 'cctv': return it.label;
      default: return it.label;
    }
  }
  G.Interact = { prompt };

  function examine() {
    if (player.hidden) { player.unhide(); return; }
    const it = player.interact();
    if (!it) return;
    useIt(it);
    player.refreshPrompt();
  }
  function useIt(it) {
    switch (it.kind) {
      case 'door': case 'drawer': {
        if (it.locked && !it.open) { tryLocked(it); return; }
        const was = it.open;
        it.setOpen(!it.open, false, 'player');
        if (it.isBathDoor && !was && !game.flags.leftBath) bathDoorOpened();
        return;
      }
      case 'pickup': pickUp(it); return;
      case 'note': openNote(it); return;
      case 'examine': FX.message(LINES[it.name] ? LINES[it.name]() : it.text, 4.6); return;
      case 'hide': player.hide(it); return;
      case 'fusebox': useFuseBox(it); return;
      case 'cctv': enterCctv(); return;
      default:
    }
  }
  // which key opens which lock
  const KEYS = {
    'key:back': { item: 'key', ok: 'The Back Rooms Key turns with a heavy clunk. The door groans open onto a long, dark corridor.', no: 'A heavy door with a big old keyhole. "KEEP OUT" is painted above it. I need the key for this one.' },
    'key:garage': { item: 'garageKey', ok: 'The Garage Key fits. The lock grinds, and the door to the garage swings open.', no: 'Locked. There’s a sticker on it that says GARAGE. The key must be somewhere in the house.' },
  };
  function tryLocked(it) {
    if (it.locked === 'pick') {
      if (G.Inventory.has('lockpick')) { startPick(it); return; }
      A.rattle(); FX.shake(0.06);
      if (it.isBathDoor) {
        if (!game.flags.doorTried) {
          game.flags.doorTried = true;
          setTimeout(() => FX.objective('Find something to pick the lock'), 1800);
          FX.message('Locked from the outside. There’s a keyhole... if I had something thin and stiff, I could try to pick it.', 4.6);
        } else FX.message(G.Inventory.has('fork') && G.Inventory.has('scrap') ? 'I could make a lockpick out of the fork and the scrap. (Open the inventory and Combine them.)' : 'Still locked. I need something to pick it with.', 4.6);
      } else FX.message('Locked. I could pick it if I had a lockpick.', 3.5);
      return;
    }
    if (it.locked && it.locked.indexOf('key:') === 0) {
      const k = KEYS[it.locked] || KEYS['key:back'];
      if (G.Inventory.has(k.item)) {
        G.Inventory.removeOne(k.item);
        it.locked = null; A.lockTurn();
        it.setOpen(true, false, 'player');
        FX.message(k.ok, 4.5);
        saveGame();
      } else { A.rattle(); FX.shake(0.05); FX.message(k.no, 3.8); }
    }
  }
  // hold E to pick a lock
  function startPick(it) { game.pick = { it, t: 0, tick: 0 }; $('pick').classList.add('show'); }
  function updatePick(dt) {
    const p = game.pick;
    if (!p) return;
    if (!(I.down('KeyE') || I.down('KeyF')) || player.focus !== p.it) { game.pick = null; $('pick').classList.remove('show'); return; }
    p.t += dt; p.tick -= dt;
    if (p.tick <= 0) { p.tick = 0.22 + Math.random() * 0.15; A.click(0.12 + Math.random() * 0.1); house.L.noise(player.pos, 1.5); }
    $('pick').querySelector('.fill').style.transform = 'scaleX(' + Math.min(1, p.t / 2.2) + ')';
    if (p.t >= 2.2) {
      game.pick = null; $('pick').classList.remove('show');
      G.Inventory.removeOne('lockpick');
      p.it.locked = null;
      A.lockTurn();
      p.it.setOpen(true, false, 'player');
      FX.message(p.it.isBathDoor ? 'Click. The lock gives, and the pick snaps in half. I’m out.' : 'Click. It’s open, but the lockpick snapped.', 4);
      setTimeout(saveGame, 100);
      if (p.it.isBathDoor && !game.flags.leftBath) bathDoorOpened();
      player.refreshPrompt();
    }
  }
  function bathDoorOpened() {
    game.flags.leftBath = true;
    scenes.bath.props.underDoor.visible = false; scenes.bath.props.underGlow.visible = false;
    setTimeout(() => {
      if (game.state !== 'play') return;
      A.slam(0.35); setTimeout(() => A.creak(0.2, 1.2), 700);
      FX.message('...Footsteps. Heavy ones, somewhere below me. I’m not alone in this house.', 5);
      fuseObjective();
      pig.activate();
    }, 2500);
  }
  function pickUp(it) {
    const added = G.Inventory.add(it.pickup);
    if (!added) { FX.message('No room for that. Move things around in your inventory.', 3); return; }
    it.taken = true;
    if (it.bathItem) scenes.bath.take(it.bathItem);
    if (it.group) it.group.visible = false;
    player.clearFocus();
    A.rustle(0.3); A.clank(0.06);
    house.L.noise(player.pos, 1.5);
    let text = 'Picked up the ' + it.label + '.';
    if (!game.flags.invHint) { game.flags.invHint = true; text += ' Press I to look at your inventory.'; }
    if (it.pickup === 'fuse') { game.flags.fusesFound++; fuseObjective(); text = 'A fuse. (' + game.flags.fusesFound + ' of 4)'; }
    if ((it.pickup === 'fork' || it.pickup === 'scrap') && G.Inventory.has('fork') && G.Inventory.has('scrap')) text = 'A fork and a strip of metal. Open the inventory and Combine them into a lockpick.';
    if (it.pickup === 'flashlight') { flash.have = true; text = 'A flashlight! Press L to switch it on. It runs on batteries, and he can see the light.'; }
    if (it.pickup === 'map') text = 'A hand-drawn map of the house. Press M to look at it.';
    if (it.pickup === 'battery') text = G.Inventory.has('flashlight') ? 'A spare battery. The flashlight will use it when it runs low.' : 'A big battery. Now I need something to put it in.';
    FX.message(text, 4.2);
    saveGame();
  }
  function useFuseBox(it) {
    it.count = it.count || 0;
    if (it.powered) { FX.message('All four fuses are in. The panel hums.', 3); return; }
    const n = G.Inventory.count('fuse');
    if (!n) { FX.message('The fuse box has four empty slots (' + it.count + ' of 4 filled). I need fuses.', 3.5); return; }
    for (let k = 0; k < n && it.count < 4; k++) {
      G.Inventory.removeOne('fuse');
      const s = it.slots[it.count];
      s.fuse.visible = true; s.led.material.color.setHex(0x30ff60);
      it.count++;
    }
    A.clank(0.2);
    house.L.noise(player.pos, 3);
    if (it.count >= 4) {
      it.powered = true;
      house.L.tween(it.lever, 'rotation', 'x', -1.2, 0.4);
      setTimeout(() => { A.hit(); A.loop('buzz', 0.02, 1); FX.shake(0.2); }, 450);
      FX.message('The last fuse clicks in. The lights surge, and somewhere above, a heavy lock clunks open...', 5);
      game.flags.power = true;
    } else FX.message('Fuse in. ' + it.count + ' of 4.', 3);
    fuseObjective();
    player.refreshPrompt();
    saveGame();
  }

  // ---------- notes ----------
  function openNote(it) {
    if (!game.notes.find((n) => n.title === it.title)) game.notes.push({ title: it.title, text: it.text });
    if (!it.taken) { it.taken = true; if (it.group) it.group.visible = false; }
    showNote(it.title, it.text, 'play');
    saveGame();
  }
  function showNote(title, text, from) {
    game.readFrom = from;
    game.state = 'reading';
    I.exitLock();
    FX.prompt(null);
    $('note-title').textContent = title; $('note-text').textContent = text;
    show('note-screen');
    A.rustle(0.2);
  }
  function closeNote() {
    if (game.state !== 'reading') return;
    if (game.readFrom === 'inventory') { game.state = 'inventory'; show('inventory-screen'); G.InvUI.render(); return; }
    game.state = 'play'; hideAll(); relock();
  }

  // ---------- inventory ----------
  function openInventory() {
    if (game.state !== 'play') return;
    game.state = 'inventory';
    game.pick = null; $('pick').classList.remove('show');
    I.exitLock();
    FX.prompt(null);
    G.InvUI.notes = game.notes;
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
    relock();
  }
  function useItem(item) {
    if (item.id === 'water') {
      G.Inventory.remove(item);
      player.stamina = 100; player.boost = 25; player.tired = false;
      A.noise({ filter: 'bandpass', freq: 600, Q: 1, vol: 0.18, attack: 0.1, hold: 0.8, release: 0.3 });
      FX.message('Cold and clean. I can breathe again. (Hurrying won’t tire you for a while.)', 4);
      return true;
    }
    if (item.id === 'map') { openMap(); return false; }
    if (item.id === 'battery') {
      if (!G.Inventory.has('flashlight')) { FX.message('I need something to put it in.', 3); return false; }
      if (flash.battery > 90) { FX.message('The flashlight is still nearly full.', 3); return false; }
      flash.reload(); G.InvUI.render();
      return false;
    }
    if (item.id === 'bandage') {
      G.Inventory.remove(item);
      player.stamina = Math.min(100, player.stamina + 40);
      FX.message('You re-wrap the stitches on your side. It still hurts, but it’s stopped seeping.', 4);
      return true;
    }
    return false;
  }

  // ---------- security cameras ----------
  function enterCctv() {
    game.state = 'cctv';
    $('app').classList.add('cctv');
    FX.prompt(null); FX.hud(false);
    switchCam(0);
  }
  function exitCctv() {
    game.state = 'play';
    $('app').classList.remove('cctv');
    FX.hud(true);
    A.click(0.2);
  }
  function switchCam(d) {
    const cams = house.L.cams;
    cctvIndex = (cctvIndex + d + cams.length) % cams.length;
    $('cctv-name').textContent = 'CAM ' + (cctvIndex + 1) + ' — ' + cams[cctvIndex].name.toUpperCase();
    if (!S.get('reduceFlashing')) { FX.set('white', 0.08); FX.to('white', 0, 0.3); }
    A.noise({ filter: 'highpass', freq: 2000, vol: 0.08, attack: 0.01, hold: 0.15, release: 0.1 });
  }

  // ---------- getting caught ----------
  function onCaught() {
    if (game.state !== 'play' && game.state !== 'cctv' && game.state !== 'inventory') return;
    if (game.state === 'cctv') exitCctv();
    game.state = 'caught';
    caughtT = 0;
    game.pick = null; $('pick').classList.remove('show');
    FX.prompt(null);
    A.stinger(true); FX.shake(0.9);
    A.tone({ freq: 650, freqEnd: 1400, glide: 0.4, type: 'sawtooth', vol: 0.14, attack: 0.02, hold: 0.4, release: 0.3, filter: 'bandpass', ff: 1300, Q: 2 });
  }
  function updateCaught(dt) {
    caughtT += dt;
    if (caughtT < 1.4) {
      // turn to face him as he lunges
      pig.ch.parts.head.getWorldPosition(_v);
      const dx = _v.x - camera.position.x, dz = _v.z - camera.position.z, dy = _v.y + 0.1 - camera.position.y;
      player.yaw = U.dampAngle(player.yaw, Math.atan2(-dx, -dz), 10, dt);
      player.pitch = U.damp(player.pitch, Math.atan2(dy, Math.hypot(dx, dz)), 10, dt);
      if (player.hidden) player.unhide();
      player.placeCamera(camera);
      pig.ch.parts.shR.rotation.x = 2.2; pig.ch.parts.shL.rotation.x = 1.6;
      if (caughtT > 0.55 && FX.get('fade') < 0.05) FX.to('fade', 1, 0.7);
    } else if (!game.flags.respawning) {
      game.flags.respawning = true;
      game.flags.caught++;
      FX.chapter('He caught you.', 'Caught ' + game.flags.caught + (game.flags.caught === 1 ? ' time' : ' times'), 2.6);
    } else if (caughtT > 4.2) {
      player.spawn(-0.42, 0.06, -Math.PI / 2, -0.1);
      const bd = house.L.doors.find((d) => d.isBathDoor);
      if (bd) bd.setOpen(false, true);
      const far = house.L.nodes.find((n) => n.id === 'kitchen1');
      pig.place(far.p, 0); pig.state = 'patrol'; pig.wait = 8; pig.path = [];
      FX.to('fade', 0, 1.5);
      FX.message('He dragged me back to the bathroom. My chest is throbbing.', 4.5);
      game.flags.respawning = false;
      game.state = 'play';
      saveGame();
    }
  }

  // ---------- UI wiring ----------
  function bindUI() {
    const hover = (e) => { if (e.target.closest('button')) A.uiHover(); };
    document.querySelectorAll('.screen').forEach((s) => s.addEventListener('mouseover', hover));
    $('splash').addEventListener('click', () => { A.init(); A.resume(); goTitle(); });
    $('btn-new').addEventListener('click', () => { A.uiClick(); newGameClick(); });
    $('btn-continue').addEventListener('click', () => { A.uiClick(); continueGame(); });
    $('btn-map-close').addEventListener('click', () => { A.uiClick(); closeMap(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
    window.addEventListener('pagehide', saveGame);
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
    $('btn-note-close').addEventListener('click', () => { A.uiClick(); closeNote(); });
    G.InvUI.init();
    G.InvUI.onUse = useItem;
    G.InvUI.onRead = (n) => showNote(n.title, n.text, 'inventory');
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
      const c = e.code;
      if (game.state === 'cutscene') {
        skipShow = 3;
        if (c === 'Escape' || c === 'KeyP') pause();
      } else if (game.state === 'play') {
        if (c === 'KeyP' || (c === 'Escape' && !I.locked)) pause();
        if ((c === 'KeyE' || c === 'KeyF') && !e.repeat) examine();
        if (c === 'KeyI' || c === 'Tab') openInventory();
        if (c === 'KeyL' && !e.repeat && !player.hidden) flash.toggle();
        if (c === 'KeyM' && !e.repeat) { if (G.Inventory.has('map')) openMap(); else FX.message('I don’t have a map of this place.', 2); }
      } else if (game.state === 'map') {
        if (c === 'KeyM' || c === 'Escape' || c === 'KeyE') closeMap();
      } else if (game.state === 'inventory') {
        if (c === 'KeyI' || c === 'Tab' || c === 'Escape') closeInventory();
        if (c === 'KeyR') G.InvUI.rotate();
      } else if (game.state === 'reading') {
        if (c === 'KeyE' || c === 'Escape' || c === 'Space') closeNote();
      } else if (game.state === 'cctv') {
        if (c === 'KeyA' || c === 'ArrowLeft') switchCam(-1);
        if (c === 'KeyD' || c === 'ArrowRight') switchCam(1);
        if (c === 'KeyE' || c === 'Escape' || c === 'KeyF') exitCctv();
      } else if (game.state === 'paused' && c === 'KeyP') resume();
      else if (game.state === 'splash' && (c === 'Enter' || c === 'Space')) $('splash').click();
    };
    S.onChange((k) => {
      if (k === '*' || ['quality', 'brightness', 'fov', 'showFps'].includes(k)) applyGraphics();
      if (k === 'kidnapper' && pig) { if (S.get('kidnapper') === 'off') { pig.state = 'off'; pig.ch.root.visible = false; A.stopLoop('chase', 0.5); } else if (pig.state === 'off' && game.flags.leftBath) pig.activate(); }
    });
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

  function hud() {
    const st = $('stamina');
    const showSt = game.state === 'play' && (player.stamina < 99 || player.hurrying);
    st.classList.toggle('show', showSt);
    st.classList.toggle('tired', player.tired);
    st.querySelector('.fill').style.transform = 'scaleX(' + (player.stamina / 100).toFixed(3) + ')';
    $('hidden-tag').classList.toggle('show', !!player.hidden && game.state === 'play');
    const bt = $('battery');
    bt.classList.toggle('show', game.state === 'play' && flash.have && flash.on && !player.hidden);
    bt.classList.toggle('low', flash.battery < 20);
    bt.querySelector('.fill').style.transform = 'scaleX(' + (flash.battery / 100).toFixed(3) + ')';
  }

  function render() {
    const sc = scenes[activeKey].scene;
    if (activeKey === 'bath' && house) {
      // security monitors: refresh one screen per frame while you're in the camera room
      const room = player.room;
      if (game.state === 'play' && room && room.id === 'cams') {
        const i = monitorI++ % monitorRT.length;
        const cc = house.L.cams[i].cam;
        _v.copy(cc.position); _v.y -= 2.2;
        house.cull(_v);
        pig.ch.root.visible = pigShown();
        pig.blob.visible = pig.ch.root.visible;
        renderer.setRenderTarget(monitorRT[i]);
        renderer.render(sc, cc);
        renderer.setRenderTarget(null);
      }
      house.cull(lightRef);
      pig.ch.root.visible = pigShown();
      pig.blob.visible = pig.ch.root.visible;
    }
    const cam = game.state === 'cctv' ? house.L.cams[cctvIndex].cam : camera;
    G.Post.render(renderer, sc, cam);
  }

  // is the pig man somewhere you could see him right now?
  function pigShown() {
    if (pig.state === 'dormant' || pig.state === 'off') return false;
    const r = house.L.roomAt(pig.pos.x, pig.pos.y, pig.pos.z);
    return !r || house.groups[r.id].visible;
  }

  // wind, crickets and owls when you step out onto the balcony
  function outsideSounds() {
    const out = house.outside > 0.5;
    if (out === game.wasOutside) return;
    game.wasOutside = out;
    A.loop('wind', out ? 0.26 : 0.03, 1.5);
    A.loopVol('room', out ? 0.05 : 0.2, 1.5);
    A.state.crickets.on = out; A.state.owl.on = out;
    if (out) A.state.owl.acc = 4;
  }
  // Your heartbeat only kicks in when he's close or chasing you; you only breathe hard when you're tired.
  function bodySounds(dt) {
    const active = pig.state !== 'dormant' && pig.state !== 'off';
    const sameFloor = Math.abs(pig.pos.y - player.pos.y) < 1.5;
    const d = active && sameFloor ? Math.hypot(pig.pos.x - player.pos.x, pig.pos.z - player.pos.z) : 99;
    const want = pig.state === 'chase' ? 1 : d < 5 ? 0.6 : d < 9 ? 0.3 : 0;
    game.fear = U.damp(game.fear || 0, want, want > (game.fear || 0) ? 3 : 0.35, dt);
    const f = game.fear, h = A.state.heart;
    h.on = f > 0.08; h.bpm = U.lerp(74, 140, f); h.vol = U.lerp(0.05, 0.32, f);
    const tired = 1 - player.stamina / 100;
    const b = Math.max(f * 0.85, player.tired ? 0.9 : tired > 0.4 ? tired : 0);
    const br = A.state.breath;
    br.on = b > 0.15; br.panic = U.clamp(b, 0, 1); br.vol = U.lerp(0.05, 0.24, b);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    tick(dt);
    render();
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
      flash.update(dt, simTime, true);
      updatePick(dt);
      pig.update(dt, player, simTime);
      if (player.room) game.visited[player.room.id] = true;
      game.saveT = (game.saveT || 0) + dt;
      if (game.saveT > 20) saveGame();
    } else if (game.state === 'cctv') {
      pig.update(dt, player, simTime);
      const d = new Date();
      $('cctv-time').textContent = d.toTimeString().slice(0, 8);
    } else if (game.state === 'inventory') {
      G.InvUI.tick(dt);
    } else if (game.state === 'caught') {
      updateCaught(dt);
    }
    if (running) {
      scenes[activeKey].update(dt, simTime);
      if (activeKey === 'bath' && house) {
        lightRef.copy(camera.position); lightRef.y -= 1.5;
        if (game.state === 'play') lightRef.copy(player.pos);
        if (game.state === 'cctv') { lightRef.copy(house.L.cams[cctvIndex].cam.position); lightRef.y -= 2.2; }
        house.L.update(dt, simTime, lightRef);
        dust.update(simTime, game.state === 'cctv' ? house.L.cams[cctvIndex].cam : camera, house.L, [scenes.bath.lights.bulb, scenes.bath.lights.work], flash, renderer.getPixelRatio());
        house.hemi.intensity = scenes.bath.mode === 'surgery' ? 0.04 : 0.08 + 0.3 * house.outside; // dark house: the lamps make pools of light
        if (game.state === 'play' || game.state === 'cctv') {
          // ticking clocks you can hear
          const h = Math.max(house.L.hear(house.clockPos).v, house.L.hear(house.lclockPos).v);
          A.loop('tick', Math.min(0.03, h * 0.05), 0.3);
          outsideSounds();
          if (game.state === 'play') bodySounds(dt);
        }
      }
      FX.update(dt);
      A.update(dt);
      if (game.state !== 'cctv') FX.applyCamera(camera, dt);
    }
    if (game.state === 'play' || game.state === 'cctv') hud();
    I.endFrame();
  }

  function precompile() {
    Object.keys(scenes).forEach((k) => {
      const sc = scenes[k].scene;
      Object.keys(cast).forEach((c) => { if (c !== 'pig') { sc.add(cast[c].root); cast[c].root.visible = true; } });
      try { renderer.compile(sc, camera); } catch (e) { /* compile is only an optimisation */ }
    });
    Object.keys(cast).forEach((c) => { if (c !== 'pig') { scenes.forest.scene.add(cast[c].root); cast[c].root.visible = false; } });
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
    G.Post.init(renderer);
    scenes = { street: G.Street.build(), forest: G.Forest.build(), vanInt: G.VanInterior.build(), bath: G.Bathroom.build() };
    cast = G.Chars.buildCast();
    player = G.Player.create(cast, scenes.bath, camera);
    flash = G.Flashlight.create(scenes.bath.scene, player, camera);
    house = G.House.build(scenes.bath);
    player.level = house.L;
    pig = G.Pigman.create(scenes.bath.scene, house.L, cast);
    dust = G.Atmos.dust(scenes.bath.scene);
    // shiny metal, glass and porcelain reflect a little generated room
    G.Atmos.applyEnv(Object.keys(scenes).map((k) => scenes[k].scene).concat(Object.keys(cast).map((k) => cast[k].root)));
    pig.caughtCb = onCaught;
    for (let i = 0; i < house.desk.screens.length; i++) {
      const rt = new THREE.WebGLRenderTarget(192, 144);
      monitorRT.push(rt);
      house.desk.screens[i].material.map = rt.texture;
      house.desk.screens[i].material.needsUpdate = true;
    }
    game.flags = { fusesFound: 0, caught: 0 };
    game.visited = {};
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
      skip() { A.init(); hideAll(); resetWorld(); game.state = 'cutscene'; skipCutscene(); hideAll(); },
      advance(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) tick(1 / 30); return director.time().toFixed(2); },
      time: () => director.time(),
      view(p, t) { game.state = 'paused'; camera.position.set(p[0], p[1], p[2]); camera.up.set(0, 1, 0); camera.lookAt(t[0], t[1], t[2]); FX.set('blur', 0); FX.set('eyes', 1); FX.set('fade', 0); FX.set('dark', 0); FX.set('letterbox', 0); FX.update(0); },
      shots: () => director.shots.map((s) => s.name + ' ' + s.globalStart.toFixed(1)).join(', '),
      tp(x, y, z, yaw, pitch) { I.take(); player.pos.set(x, y, z); player.smPos.copy(player.pos); if (yaw != null) player.yaw = yaw; if (pitch != null) player.pitch = pitch; },
      give(id, n) { for (let i = 0; i < (n || 1); i++) G.Inventory.add(id); if (id === 'flashlight') flash.have = true; },
      save: () => saveGame(), cont: () => continueGame(), readSave: () => readSave(), map: () => openMap(), get flash() { return flash; },
      use: () => examine(),
      cctv: (i) => { enterCctv(); switchCam(i || 0); },
      ctx, game, player, get house() { return house; }, get pig() { return pig; },
      info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs.length }),
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window.Game);
