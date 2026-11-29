// THE OPENING CUTSCENE
// Act 1  street   - walking home, the white van, the bag over your head
// Act 2  van      - the ride out of town, title drop
// Act 3  arrival  - the abandoned house in the woods
// Act 4  surgery  - the bathtub, the Doctor, the organ cooler, the chest port
// Act 5  wake     - waking up alone, standing up with the IV stand
(function (G) {
  const U = G.U, C = G.Chars, A = G.Audio, FX = G.FX, T = G.Tex;
  const V3 = THREE.Vector3;
  const tv = new V3(), tv2 = new V3(), tv3 = new V3();
  const aimOut = { yaw: 0, pitch: 0 };

  function look(cam, p, t, roll) {
    cam.position.set(p[0], p[1], p[2]);
    cam.up.set(0, 1, 0);
    cam.lookAt(t[0], t[1], t[2]);
    if (roll) cam.rotateZ(roll);
  }
  // damped "look at" target so camera pans feel hand-operated
  function lookSmooth(ctx, p, target, k, dt) {
    const L = ctx.camLook;
    if (dt === 0) L.copy(target); else L.lerp(target, 1 - Math.exp(-k * dt));
    ctx.camera.position.copy(p);
    ctx.camera.up.set(0, 1, 0);
    ctx.camera.lookAt(L);
  }
  // first-person view from a character's eyes, aiming at a world point
  const EYE_NEAR = new V3(0, 0.19, -0.035);
  function pov(ctx, ch, target, k, dt, ex, clampY, clampP) {
    const near = ch === ctx.cast.player;
    C.aim(ch, target, aimOut, near ? EYE_NEAR : null);
    let y = aimOut.yaw + ((ex && ex.yaw) || 0), p = aimOut.pitch + ((ex && ex.pitch) || 0);
    if (clampY) y = U.clamp(y, -clampY, clampY);
    if (clampP) p = U.clamp(p, -clampP, clampP);
    const s = ctx.pov;
    if (dt === 0) { s.yaw = y; s.pitch = p; } else { s.yaw = U.dampAngle(s.yaw, y, k, dt); s.pitch = U.damp(s.pitch, p, k, dt); }
    C.pov(ch, ctx.camera, s.yaw, s.pitch, (ex && ex.roll) || 0, near ? EYE_NEAR : null);
  }
  function headPos(ch, out) { ch.parts.head.getWorldPosition(out); out.y += 0.1; return out; }
  function hideCast(ctx) { Object.keys(ctx.cast).forEach((k) => { ctx.cast[k].root.visible = false; }); }
  function think(text, dur) { FX.say('think', text, dur); }
  function line(who, text, dur, voice) {
    FX.say(who, text, dur);
    if (voice) A.mumble(Math.max(0.6, dur * 0.75), voice);
  }
  const VOICE = {
    k1: { pitch: 122, vol: 0.22 },
    k2: { pitch: 92, vol: 0.22 },
    doc: { whisper: true, vol: 0.3 },
  };

  // ---------------- shared poses ----------------
  // dragged backwards under the armpits
  function dragPose(P, T, kick) {
    C.rest(P);
    const pp = P.parts;
    pp.hips.position.y = 0.8;
    pp.torso.rotation.x = 0.35;
    pp.shL.rotation.z = -1.1; pp.shR.rotation.z = 1.1;
    pp.shL.rotation.x = 0.3; pp.shR.rotation.x = 0.3;
    pp.elL.rotation.x = 0.9; pp.elR.rotation.x = 0.9;
    const k = kick == null ? 1 : kick;
    pp.legL.rotation.x = 0.35 + Math.sin(T * 9) * 0.35 * k;
    pp.legR.rotation.x = 0.35 + Math.sin(T * 9 + 2.1) * 0.35 * k;
    pp.knL.rotation.x = -0.3 - Math.max(0, Math.sin(T * 9 + 1)) * 0.6 * k;
    pp.knR.rotation.x = -0.3 - Math.max(0, Math.sin(T * 9 + 3)) * 0.6 * k;
    pp.head.rotation.x = 0.25 + Math.sin(T * 7) * 0.15 * k;
    pp.head.rotation.y = Math.sin(T * 5) * 0.4 * k;
  }
  // lying back in the tub (lean ~1.36) or sitting up (lean ~0.25)
  function layInTub(P, lean) {
    C.rest(P);
    const pp = P.parts;
    P.root.position.set(-1.225, 0.27 - 0.92, -0.42);
    P.root.rotation.set(0, 0, 0);
    pp.torso.rotation.x = lean;
    pp.legL.rotation.x = 1.75; pp.legR.rotation.x = 1.72;
    pp.knL.rotation.x = -0.6; pp.knR.rotation.x = -0.55;
    pp.legL.rotation.z = -0.05; pp.legR.rotation.z = 0.05;
    pp.shL.rotation.z = -0.12; pp.shR.rotation.z = 0.12;
    pp.shL.rotation.x = U.lerp(0, 0.8, U.inv(1.2, 0.25, lean));
    pp.shR.rotation.x = U.lerp(0, 0.8, U.inv(1.2, 0.25, lean));
    pp.elL.rotation.x = pp.elR.rotation.x = 0.15;
  }
  const LIE = 1.2;
  function kneel(D, lean) {
    C.rest(D);
    const pp = D.parts;
    pp.hips.position.y = 0.56;
    pp.legL.rotation.x = 0.15; pp.legR.rotation.x = 0.05;
    pp.knL.rotation.x = -1.65; pp.knR.rotation.x = -1.6;
    pp.ftL.rotation.x = 0.6; pp.ftR.rotation.x = 0.6;
    pp.torso.rotation.x = -lean;
  }
  function seated(ch) {
    C.rest(ch);
    C.sit(ch);
  }

  // ---------------- ACT 1: the street ----------------
  const PZ0 = 23.28;
  const ease4 = (x) => x - x * x * x + 0.5 * x * x * x * x;
  const walkDist = (T) => 1.3 * (Math.min(T, 15) + 1.2 * ease4(U.clamp((T - 15) / 1.2, 0, 1)));
  const walkSpeed = (T) => (T < 15 ? 1.3 : 1.3 * (1 - U.smooth(U.clamp((T - 15) / 1.2, 0, 1))));
  const playerZ = (T) => PZ0 - walkDist(T);
  function vanZ1(T) {
    if (T < 10) return 46;
    if (T < 30.6) return 46 - 43 * U.smoother(U.clamp((T - 10) / 8.2, 0, 1));
    const d = T - 30.6;
    return 3 - 3.2 * d * d;
  }
  const curbY = (x) => 0.15 * U.inv(4.0, 4.3, x);

  function act1Drag(T) {
    const s1 = U.seg(T, 27.4, 29.0, U.smooth), s2 = U.seg(T, 29.0, 29.6);
    const x = U.lerp(5.3, 3.5, s1) - 1.1 * s2;
    return { x, y: curbY(x) + 0.55 * s2, z: 3.0 };
  }

  const act1 = {
    name: 'street',
    setup(ctx) {
      ctx.setScene('street');
      const { player: P, k1, k2 } = ctx.cast;
      const sc = ctx.scenes.street.scene;
      sc.add(P.root); sc.add(k1.root); sc.add(k2.root);
      hideCast(ctx);
      P.root.visible = true;
      C.setOutfit(P, ctx.outfits.hoodie);
      C.setHead(P, 'normal');
      P.parts.head.visible = true;
      P.parts.port.visible = false;
      P.parts.gauze.visible = false;
      const van = ctx.scenes.street.van;
      van.group.visible = true;
      van.setDoor(0); van.setLights(0); van.setTail(0);
      FX.set('letterbox', 1);
      A.loop('wind', 0.25, 2);
      A.loop('buzz', 0.012, 1);
      A.state.crickets.on = true;
      A.setMuffle(0, 0.1);
    },
    update(ctx, T, dt) {
      const { player: P, k1, k2 } = ctx.cast;
      const van = ctx.scenes.street.van;
      const vz = vanZ1(T);
      van.group.position.set(2.2, 0, vz);
      van.spin(46 - vz);
      van.setLights(U.seg(T, 14.6, 14.85));
      van.setTail(T < 14.6 ? 0 : (T > 16.6 && T < 18.4) ? 1 : 0.55);
      van.setDoor(T < 29.6 ? U.seg(T, 18.6, 19.0) : 1 - U.seg(T, 29.6, 29.9));
      if (T > 10 && T < 30.6) A.loopSet('engine', { rpm: 0.18 + 0.25 * Math.abs(vz - vanZ1(T + 0.1)) / 1.0 });

      // --- the player ---
      if (T < 27.4) {
        P.root.visible = true;
        C.rest(P);
        C.walk(P, walkDist(T) * (Math.PI * 2 / 1.3), walkSpeed(T) / 1.3);
        P.root.position.set(5.3, 0.15, playerZ(T));
        P.root.rotation.y = U.lerp(0, Math.PI / 2, U.seg(T, 17.6, 18.6));
        if (T > 16.0 && T < 17.6) {
          const h = U.seg(T, 16.2, 17.1);
          P.parts.head.rotation.y = h * 1.15; P.parts.neck.rotation.y = h * 0.35; P.parts.torso.rotation.y = h * 0.25;
        }
        if (T > 21.4) { // struggling
          P.parts.shL.rotation.x = 0.9 + Math.sin(T * 11) * 0.3; P.parts.shR.rotation.x = 0.9 + Math.sin(T * 12 + 1) * 0.3;
          P.parts.elL.rotation.x = P.parts.elR.rotation.x = 1.0;
        }
      } else if (T < 29.9) {
        P.root.visible = true;
        const d = act1Drag(T);
        dragPose(P, T, 1);
        P.root.position.set(d.x, d.y, d.z);
        P.root.rotation.y = -Math.PI / 2;
      } else P.root.visible = false;

      // --- kidnappers ---
      k1.root.visible = T >= 18.85 && T < 29.9;
      k2.root.visible = T >= 18.95 && T < 29.9;
      if (T < 21.4) {
        const runner = (k, tJump, z0, path, tEnd) => {
          C.rest(k);
          if (T < tJump + 0.4) {
            const s = U.inv(tJump, tJump + 0.4, T);
            k.root.position.set(U.lerp(2.6, 3.6, s), U.lerp(0.55, 0, s) + Math.sin(s * Math.PI) * 0.25, z0);
            k.root.rotation.y = -Math.PI / 2;
            k.parts.legL.rotation.x = k.parts.legR.rotation.x = 0.6 * Math.sin(s * Math.PI);
            k.parts.knL.rotation.x = k.parts.knR.rotation.x = -1.0 * Math.sin(s * Math.PI);
            k.parts.shL.rotation.x = k.parts.shR.rotation.x = 0.8;
          } else {
            const s = U.inv(tJump + 0.4, tEnd, T);
            const n = path.length - 1, f = Math.min(n - 1e-6, s * n), i = Math.floor(f), q = f - i;
            const a = path[i], b = path[i + 1];
            const x = U.lerp(a[0], b[0], q), z = U.lerp(a[1], b[1], q);
            k.root.position.set(x, curbY(x), z);
            if (s < 1) {
              k.root.rotation.y = U.yawTo(b[0] - a[0], b[1] - a[1]);
              C.walk(k, T * 11, 1.2, 1);
            }
          }
        };
        runner(k1, 18.9, 2.7, [[3.6, 2.7], [4.72, 3.0]], 20.4);
        runner(k2, 19.0, 3.4, [[3.6, 3.5], [4.6, 4.2], [5.95, 3.3]], 21.2);
        if (T > 20.4) { k1.root.rotation.y = -Math.PI / 2; C.rest(k1); }
        if (T > 21.2) { k2.root.rotation.y = Math.PI / 2; C.rest(k2); }
      } else if (T < 27.4) {
        C.rest(k1);
        k1.root.position.set(4.72 + Math.sin(T * 13) * 0.03, 0.15, 3.0);
        k1.root.rotation.y = -Math.PI / 2;
        const yank = Math.sin(T * 9) * 0.12;
        k1.parts.shL.rotation.set(1.25 + yank, 0, 0.32);
        k1.parts.shR.rotation.set(1.25 - yank, 0, -0.32);
        k1.parts.elL.rotation.x = k1.parts.elR.rotation.x = 0.35;
        k1.parts.torso.rotation.x = -0.15;
        C.rest(k2);
        k2.root.position.set(5.95, 0.15, 3.3);
        k2.root.rotation.y = Math.PI / 2;
        headPos(P, tv3);
        tv3.y += T < 23.4 ? 0.35 : 0.0;
        C.ik(k2, 'L', tv3, new V3(-0.8, -0.2, 0.4));
        C.ik(k2, 'R', tv3, new V3(0.8, -0.2, 0.4));
      } else if (T < 29.9) {
        const d = act1Drag(T);
        const dragging = (k, dz, side, tClimb) => {
          C.rest(k);
          let x = d.x - 0.55, y = curbY(x), z = d.z + dz;
          if (T > tClimb) {
            const s = U.seg(T, tClimb, tClimb + 0.45);
            x = U.lerp(x, 2.3, s); y = U.lerp(y, 0.55, s);
          }
          k.root.position.set(x, y, z);
          k.root.rotation.y = -Math.PI / 2;
          C.walk(k, -(5.3 - d.x) * 5, 0.8);
          k.parts.torso.rotation.x = -0.25;
          P.root.updateMatrixWorld(true);
          P.parts[side === 'R' ? 'shL' : 'shR'].getWorldPosition(tv);
          C.ik(k, side, tv, new V3(side === 'R' ? 0.8 : -0.8, -0.5, 0.2));
        };
        dragging(k1, -0.3, 'R', 28.8);
        dragging(k2, 0.3, 'L', 29.3);
      }
    },
    shots: [
      {
        name: 'A0', dur: 3.2,
        enter(ctx) { FX.set('fade', 1); },
        cues: [[0.4, () => FX.chapter('11:47 PM', 'Maple Street', 2.6)]],
        update(ctx, t, T, dt) { look(ctx.camera, [-1.6, 0.95, 5.0], [5.3, 1.25, playerZ(T) + 0.5]); },
      },
      {
        name: 'A1', dur: 5.8,
        cues: [[0, () => FX.to('fade', 0, 2.4)]],
        update(ctx, t, T, dt) {
          tv.set(U.lerp(-1.6, -1.2, t / 5.8), 0.95, U.lerp(5.0, 4.4, t / 5.8));
          tv2.set(5.3, 1.25, playerZ(T) + 0.5);
          lookSmooth(ctx, tv, tv2, 3, dt);
        },
      },
      {
        name: 'A2', dur: 5.0,
        enter(ctx) { ctx.cast.player.parts.head.visible = false; },
        exit(ctx) { ctx.cast.player.parts.head.visible = true; },
        cues: [
          [1.0, () => { A.starter(); A.loop('engine', 0.22, 1.5, 'sfx', { rpm: 0.2 }); }],
          [2.0, () => think('Almost home. Just a few more blocks.', 2.6)],
        ],
        update(ctx, t, T, dt) {
          const P = ctx.cast.player;
          const glance = Math.sin(U.inv(1.2, 3.6, t) * Math.PI);
          ctx.pov.yaw = -0.35 * glance; ctx.pov.pitch = -0.04 - 0.05 * glance;
          // steady the view: remove the body's own walk sway, then add the (optional) head bob
          const bounce = P.parts.hips.position.y - 0.92;
          P.parts.torso.rotation.set(0, 0, 0);
          C.pov(P, ctx.camera, ctx.pov.yaw, ctx.pov.pitch, 0);
          ctx.camera.position.y -= bounce;
          const ph = walkDist(T) * (Math.PI * 2 / 1.3);
          G.Player.applyBob(ctx.camera, ph, walkSpeed(T) / 1.3, t, 0.6);
          const step = Math.floor(ph / Math.PI);
          if (step !== ctx.lastStep) { A.footstep('asphalt', 0.7); ctx.lastStep = step; }
        },
      },
      {
        name: 'A3', dur: 3.6,
        cues: [
          [0.6, () => { A.clank(0.05); A.stinger(false); A.loopVol('engine', 0.4, 0.5); }],
          [2.3, () => think('...Is that van following me?', 2.4)],
        ],
        update(ctx, t, T, dt) {
          const pz = playerZ(T);
          tv.set(4.85, 0.42, pz - 3.6);
          tv2.set(5.25, 1.35, pz + 1.2);
          lookSmooth(ctx, tv, tv2, 6, dt);
          const step = Math.floor(walkDist(T) / 0.65);
          if (step !== ctx.lastStep && walkSpeed(T) > 0.3) { A.footstep('asphalt', 0.5); ctx.lastStep = step; }
        },
      },
      {
        name: 'A4', dur: 3.8,
        enter(ctx) { ctx.cast.player.parts.head.visible = false; },
        cues: [
          [0.15, () => { A.state.heart.on = true; A.state.heart.bpm = 105; A.state.heart.vol = 0.45; }],
          [1.0, () => { A.doorSlide(); A.stinger(true); FX.shake(0.3); A.loopSet('engine', { rpm: 0.12 }); }],
          [1.25, () => line('k1', 'That’s him. GO!', 1.6)],
          [1.4, () => { A.state.breath.on = true; A.state.breath.panic = 0.8; A.state.breath.vol = 0.3; A.state.heart.bpm = 140; }],
          [1.35, () => A.thud(0.5)], [1.45, () => A.thud(0.45)],
          [1.7, () => A.footstep('asphalt', 1)], [1.95, () => A.footstep('asphalt', 1)], [2.2, () => A.footstep('asphalt', 1)],
          [2.45, () => A.footstep('asphalt', 1)], [2.7, () => A.footstep('asphalt', 1)],
        ],
        update(ctx, t, T, dt) {
          const P = ctx.cast.player;
          const target = T < 19.25 ? tv.set(3.1, 1.25, 3.0) : headPos(ctx.cast.k1, tv);
          pov(ctx, P, target, T < 19.25 ? 3.5 : 7, dt, null, 1.3, 1.0);
        },
      },
      {
        name: 'A5', dur: 2.6,
        cues: [
          [0, () => { FX.shake(0.6); A.gasp(); A.rustle(0.4); }],
          [0.15, () => line('you', 'Hey—! GET OFF ME!', 1.8)],
          [0.5, () => { A.rustle(0.35); FX.shake(0.4); }], [1.0, () => { A.rustle(0.35); FX.shake(0.4); A.thud(0.3); }],
          [1.5, () => { A.rustle(0.4); FX.shake(0.3); }],
          [2.0, (ctx) => {
            FX.set('bag', 1); FX.set('bagDrop', 0); FX.to('bagDrop', 1, 0.35, U.easeIn);
            A.whoosh(0.5); A.setMuffle(0.72, 0.3); FX.shake(0.6);
            A.state.breath.panic = 1; A.state.breath.vol = 0.42;
            C.setHead(ctx.cast.player, 'bag');
          }],
        ],
        update(ctx, t, T, dt) {
          const P = ctx.cast.player;
          const ex = { yaw: U.noise(t * 6) * 0.3, pitch: U.noise(t * 5 + 3) * 0.15, roll: U.noise(t * 4 + 7) * 0.12 };
          pov(ctx, P, headPos(ctx.cast.k1, tv), 9, dt, ex, 1.4, 1.0);
        },
      },
      {
        name: 'A6', dur: 3.4,
        enter() { FX.rumble = 0.5; },
        exit() { FX.rumble = 0; },
        cues: [
          [0.3, () => FX.shake(0.5)], [0.4, () => line('k1', 'Get his legs!', 1.3, VOICE.k1)],
          [1.4, () => { FX.shake(0.4); A.thud(0.4); }],
          [1.7, () => line('k2', 'Go, go! Get him in!', 1.5, VOICE.k2)],
          [2.6, () => { FX.shake(0.6); A.thud(0.6); }],
        ],
        update(ctx, t, T, dt) {
          const p = U.track([[0, [5.3, 1.78, 3.02]], [1.2, [4.7, 1.5, 3.05]], [2.4, [4.0, 1.35, 3.0]], [3.4, [3.4, 1.15, 3.0]]], t);
          const l = U.track([[0, [4.0, 1.2, 3.0]], [1.2, [5.0, 0.3, 3.6]], [2.4, [3.0, 0.8, 2.4]], [3.4, [2.0, 1.0, 3.0]]], t);
          look(ctx.camera, p, l, U.noise(t * 3) * 0.4);
        },
      },
      {
        name: 'A7', dur: 7.6,
        enter(ctx) {
          ctx.cast.player.parts.head.visible = true;
          FX.set('bag', 0); A.setMuffle(0.05, 0.2);
          A.state.breath.on = false; A.state.heart.on = false;
        },
        cues: [
          [0.6, () => A.rustle(0.25)], [1.2, () => A.thud(0.3)], [1.8, () => A.thud(0.4)],
          [2.5, () => { A.slam(0.9); FX.shake(0.12); }],
          [3.2, () => { A.loop('engine', 0.55, 0.3, 'sfx', { rpm: 0.85 }); A.noise({ filter: 'bandpass', freq: 2400, Q: 3, vol: 0.12, attack: 0.05, hold: 0.5, release: 0.4 }); }],
          [5.8, () => { FX.to('fade', 1, 1.8); A.loopVol('engine', 0, 2.2); }],
        ],
        update(ctx, t, T, dt) {
          tv.set(5.9, 1.4, -2.2 - t * 0.12);
          if (T < 30.4) tv2.set(4.0, 0.95, 3.0);
          else tv2.set(2.2, 1.1, Math.min(vanZ1(T), 3) - 2.5);
          lookSmooth(ctx, tv, tv2, 2.5, dt);
        },
      },
    ],
  };

  // ---------------- ACT 2: the ride ----------------
  function vanInterior(ctx, dt, t) {
    const { k1, k2 } = ctx.cast;
    seated(k2);
    k2.root.position.set(0.72, 0.14, 1.5);
    k2.root.rotation.y = Math.PI / 2;
    k2.root.rotation.z = Math.sin(t * 1.3) * 0.03;
    k2.parts.shL.rotation.x = k2.parts.shR.rotation.x = 0.55;
    k2.parts.elL.rotation.x = k2.parts.elR.rotation.x = 1.0;
    k2.parts.torso.rotation.x = -0.18;
    C.lookAt(k2, ctx.camera.position, 0.9);
    seated(k1);
    k1.root.position.set(-0.5, 0.16, -0.92);
    k1.root.rotation.y = 0;
    tv.set(-0.65, 1.25, -1.38); tv2.set(-0.35, 1.25, -1.38);
    C.ik(k1, 'L', tv, new V3(-0.8, -0.5, 0.2));
    C.ik(k1, 'R', tv2, new V3(0.8, -0.5, 0.2));
  }
  function vanSetup(ctx) {
    ctx.setScene('vanInt');
    const { k1, k2, player } = ctx.cast;
    const sc = ctx.scenes.vanInt.scene;
    sc.add(k1.root); sc.add(k2.root);
    hideCast(ctx);
    k1.root.visible = true; k2.root.visible = true;
    FX.set('bag', 1); FX.set('bagDrop', 1);
    A.setMuffle(0.75, 0.2);
    A.loop('engine', 0.5, 0.6, 'sfx', { rpm: 0.45 });
    A.stopLoop('buzz', 0.3);
    A.state.crickets.on = false;
    A.state.breath.on = true; A.state.breath.panic = 0.7; A.state.breath.vol = 0.35;
    A.state.heart.on = true; A.state.heart.bpm = 112; A.state.heart.vol = 0.35;
    C.setHead(player, 'bag');
  }
  function vanCam(ctx, t, dt) {
    tv.set(-0.62, 1.32 + Math.sin(t * 9) * 0.006, 1.55);
    headPos(ctx.cast.k2, tv2);
    tv2.x += U.noise(t * 0.5) * 0.4; tv2.y += U.noise(t * 0.4 + 4) * 0.25 - 0.1;
    lookSmooth(ctx, tv, tv2, 2.5, dt);
  }
  function forestVan(ctx, z, lights) {
    const v = ctx.scenes.forest.van;
    v.group.visible = true;
    v.group.position.set(0.9, 0, z);
    v.group.rotation.set(0, 0, 0);
    v.spin(200 - z);
    v.setLights(lights); v.setTail(0.55); v.setDoor(0);
  }
  const act2 = {
    name: 'van',
    shots: [
      {
        name: 'V1', dur: 8.6,
        enter(ctx) {
          vanSetup(ctx);
          ctx.scenes.vanInt.passOn = true;
          FX.set('fade', 1); FX.to('fade', 0, 1.4);
          FX.rumble = 0.22;
        },
        cues: [
          [1.0, () => line('k2', 'Stop squirming. You’re only making it worse.', 3.0, VOICE.k2)],
          [2.2, () => FX.shake(0.25)],
          [4.3, () => line('k1', 'You sure this is the right one?', 2.2, Object.assign({ pan: -0.3 }, VOICE.k1))],
          [5.1, () => FX.shake(0.2)],
          [6.6, () => line('k2', 'Blood type’s a match. The Doctor checked twice.', 2.6, VOICE.k2)],
          [8.0, () => FX.to('fade', 1, 0.6)],
        ],
        update(ctx, t, T, dt) { vanInterior(ctx, dt, t); vanCam(ctx, t, dt); },
      },
      {
        name: 'V2', dur: 9.4,
        enter(ctx) {
          ctx.setScene('forest');
          hideCast(ctx);
          FX.set('bag', 0); FX.rumble = 0;
          FX.set('fade', 1); FX.to('fade', 0, 1.2);
          A.setMuffle(0, 0.3);
          A.loop('engine', 0.42, 0.5, 'sfx', { rpm: 0.6 });
          A.loop('wind', 0.3, 1);
          A.state.breath.on = false; A.state.heart.on = false;
          A.state.owl.on = true; A.state.owl.acc = 2.5;
          A.loop('drone', 0.5, 3);
        },
        cues: [
          [4.6, () => { FX.titleCard(4.3); A.hit(); }],
          [8.4, () => FX.to('fade', 1, 1.0)],
        ],
        update(ctx, t, T, dt) {
          const z = 115 - 10.5 * t;
          forestVan(ctx, z, 1);
          tv.set(4.3, 0.75, 60);
          tv2.set(0.9, 1.1, z);
          lookSmooth(ctx, tv, tv2, 4, dt);
        },
      },
      {
        name: 'V3', dur: 6.6,
        enter(ctx) {
          vanSetup(ctx);
          ctx.scenes.vanInt.passOn = false;
          FX.set('fade', 1); FX.to('fade', 0, 0.6);
          A.loop('gravel', 0.3, 0.6);
          FX.rumble = 0.45;
          A.loopVol('drone', 0.35, 2);
        },
        cues: [
          [0.8, () => line('k1', 'Hold on back there. Road gets ugly.', 2.4, Object.assign({ pan: -0.3 }, VOICE.k1))],
          [1.5, () => FX.shake(0.35)], [2.4, () => FX.shake(0.3)], [3.0, () => FX.shake(0.2)],
          [3.4, () => { A.loopSet('engine', { rpm: 0.12 }); FX.rumble = 0.12; A.loopVol('gravel', 0.08, 0.8); }],
          [4.3, () => { A.stopLoop('engine', 0.4); A.stopLoop('gravel', 0.4); FX.rumble = 0; A.creak(0.2, 0.8); }],
          [5.0, () => line('k2', 'We’re here.', 1.4, VOICE.k2)],
          [5.6, () => A.carDoor()],
          [5.9, () => FX.to('fade', 1, 0.7)],
        ],
        update(ctx, t, T, dt) { vanInterior(ctx, dt, t); vanCam(ctx, t, dt); },
      },
    ],
  };

  // ---------------- ACT 3: the house ----------------
  const HZ = -214;
  const WP = [[2.2, 0.55, -192.0, 0], [2.75, 0, -192.0, 0.6], [1.8, 0, -198.5, 4.2], [0.25, 0, -206.9, 8.0], [0.15, 0.6, -208.6, 9.2], [0.15, 0.6, -208.6, 10.4], [0.05, 0.6, -210.3, 11.8]];
  function pathAt(T, out) {
    if (T <= WP[0][3]) { out.set(WP[0][0], WP[0][1], WP[0][2]); out.dir = [0, -1]; return out; }
    for (let i = 0; i < WP.length - 1; i++) {
      const a = WP[i], b = WP[i + 1];
      if (T <= b[3] || i === WP.length - 2) {
        const q = U.clamp((T - a[3]) / (b[3] - a[3]), 0, 1);
        out.set(U.lerp(a[0], b[0], q), U.lerp(a[1], b[1], q), U.lerp(a[2], b[2], q));
        const dx = WP[Math.min(i + 1, 6)][0] - a[0], dz = WP[Math.min(i + 1, 6)][2] - a[2];
        const L = Math.hypot(dx, dz) || 1;
        out.dir = L > 0.01 ? [dx / L, dz / L] : [0, -1];
        out.moving = q > 0 && q < 1 && L > 0.01;
        return out;
      }
    }
    return out;
  }
  const groundY = (z) => 0.6 * U.inv(-207.0, -208.1, z);
  const pPath = new V3();
  pPath.dir = [0, -1];
  const act3 = {
    name: 'arrival',
    setup(ctx) {
      ctx.setScene('forest');
      const { player: P, k1, k2 } = ctx.cast;
      const sc = ctx.scenes.forest.scene;
      sc.add(P.root); sc.add(k1.root); sc.add(k2.root);
      hideCast(ctx);
      C.setOutfit(P, ctx.outfits.hoodie);
      C.setHead(P, 'bag'); P.parts.head.visible = true;
      const v = ctx.scenes.forest.van;
      v.group.visible = true;
      v.group.position.set(1.0, 0, -192);
      v.setLights(1); v.setTail(0.35); v.setDoor(1);
      FX.set('bag', 0); A.setMuffle(0, 0.2);
      A.loop('wind', 0.32, 1); A.loop('drone', 0.42, 2);
      A.state.owl.on = true; A.state.crickets.on = true;
      A.state.breath.on = false; A.state.heart.on = false;
    },
    exit(ctx) { hideCast(ctx); },
    update(ctx, T, dt) {
      const { player: P, k1, k2 } = ctx.cast;
      const house = ctx.scenes.forest.house;
      house.doorPivot.rotation.y = T < 12.0 ? 1.65 * U.seg(T, 9.0, 10.4) : 1.65 * (1 - U.seg(T, 12.0, 12.25, U.easeIn));
      const vis = T < 11.8;
      P.root.visible = k1.root.visible = k2.root.visible = vis;
      if (!vis) return;
      pathAt(T, pPath);
      const d = pPath.dir;
      dragPose(P, T, T < 8 ? 0.8 : 0.3);
      P.root.position.set(pPath.x, Math.max(pPath.y, groundY(pPath.z)), pPath.z);
      P.root.rotation.y = U.yawTo(-d[0], -d[1]);
      const side = [d[1], -d[0]];
      [[k1, 1, 'R'], [k2, -1, 'L']].forEach(([k, sgn, hand]) => {
        C.rest(k);
        const x = pPath.x + d[0] * 0.55 + side[0] * 0.3 * sgn, z = pPath.z + d[1] * 0.55 + side[1] * 0.3 * sgn;
        k.root.position.set(x, groundY(z), z);
        k.root.rotation.y = U.yawTo(-d[0], -d[1]);
        if (pPath.moving) C.walk(k, -T * 6, 0.8);
        k.parts.torso.rotation.x = -0.25;
        P.root.updateMatrixWorld(true);
        P.parts[hand === 'R' ? 'shR' : 'shL'].getWorldPosition(tv);
        C.ik(k, hand, tv, new V3(hand === 'R' ? 0.8 : -0.8, -0.5, 0.2));
      });
    },
    shots: [
      {
        name: 'C1', dur: 8.6,
        enter() { FX.set('fade', 1); },
        cues: [
          [0, () => FX.to('fade', 0, 2.2)],
          [0.3, () => A.carDoor()],
          [2.2, () => line('k1', 'Get him inside. The Doctor’s waiting.', 3.0, { pitch: 122, vol: 0.1 })],
          [4.0, () => A.owl()],
        ],
        update(ctx, t, T, dt) {
          const s = t / 8.6;
          tv.set(U.lerp(-5.2, -4.4, s), U.lerp(1.9, 1.7, s), U.lerp(-191.5, -196.5, s));
          pathAt(T, tv2);
          tv2.lerp(tv3.set(0.3, 2.6, -211), 0.35); tv2.y += 0.6;
          lookSmooth(ctx, tv, tv2, 2.5, dt);
        },
      },
      {
        name: 'C2', dur: 6.0,
        // filmed from inside the dark house: the door creaks open on them
        cues: [
          [0.0, () => { A.footstep('wood', 0.6); A.loopVol('drone', 0.25, 1); }],
          [0.4, () => A.creak(0.45, 1.6)],
          [0.8, () => A.footstep('wood', 0.8)], [1.2, () => A.footstep('wood', 0.8)],
          [1.9, () => A.footstep('wood', 0.7)], [2.3, () => A.footstep('wood', 0.7)],
          [2.6, () => FX.to('fade', 1, 0.9)],
          [3.6, () => { A.slam(1); FX.shake(0.2); }],
          [4.3, () => A.hit()],
        ],
        update(ctx, t, T, dt) {
          tv.set(0.3, 1.55, -211.2);
          if (T < 10.4) tv2.set(0.1, 1.2, -205); else { pathAt(T, tv2); tv2.y += 1.0; tv2.z += 2.5; }
          lookSmooth(ctx, tv, tv2, 2.5, dt);
        },
      },
    ],
  };

  // ---------------- ACT 4: the surgery ----------------
  function placeIVStatic(ctx, dt, connect) {
    const iv = ctx.scenes.bath.iv, P = ctx.cast.player;
    iv.drive(-0.64, 0.34, dt || 0.016, false);
    if (connect) {
      P.root.updateMatrixWorld(true);
      P.parts.portTip.getWorldPosition(tv);
      P.parts.portOut.getWorldPosition(tv2);
      iv.connect(tv, tv2, 0.05);
    }
  }
  const LAMP = new V3(-0.45, 1.9, -1.05);
  const POLE_DL = new V3(-0.8, -0.4, 0.3), POLE_DR = new V3(0.8, -0.4, 0.3);
  const tv4 = new V3(), tv5 = new V3();
  // which hand holds the scalpel ('R' normally; 'L' in the shadow shot so it faces the camera)
  function scalpelIn(D, side) {
    const sc = D.parts.scalpel, hd = D.parts['hd' + side];
    if (sc.parent !== hd) hd.add(sc);
  }
  function docStand(D, x, z, yaw, lean) {
    C.rest(D);
    C.place(D, x, 0, z, yaw);
    D.parts.torso.rotation.x = -(lean || 0);
    D.parts.scalpel.visible = false;
    D.parts.syringe.visible = false;
    D.parts.scalpel.userData.glint.material.opacity = 0;
  }
  // world point from a spot in front of the Doctor (his local space)
  function docLocal(D, x, y, z, out) { D.root.updateMatrixWorld(true); return D.root.localToWorld(out.set(x, y, z)); }
  // call at the end of every surgery shot, after the Doctor is posed
  function docDone(ctx) { if (ctx.docShadow) ctx.docShadow.update(LAMP); }
  // third-person shots show your (unconscious) face
  function knockedOut(ctx) {
    const P = ctx.cast.player;
    P.parts.head.visible = true;
    C.setEyes(P, false);
  }
  function povAgain(ctx) {
    const P = ctx.cast.player;
    P.parts.head.visible = false;
    C.setEyes(P, true);
    if (ctx.docShadow) ctx.docShadow.on = false;
  }

  const act4 = {
    name: 'surgery',
    setup(ctx) {
      ctx.setScene('bath');
      const B = ctx.scenes.bath, { player: P, doctor: D } = ctx.cast;
      B.scene.add(P.root); B.scene.add(D.root);
      hideCast(ctx);
      P.root.visible = true; D.root.visible = true;
      B.setMode('surgery');
      C.setOutfit(P, ctx.outfits.tank);
      C.setHead(P, 'normal');
      C.setEyes(P, true);
      P.parts.head.visible = false;
      P.parts.port.visible = false; P.parts.gauze.visible = false;
      B.iv.place(-0.64, 0.34);
      B.iv.tube.mesh.visible = false;
      B.props.cooler.visible = true;
      B.props.cooler.position.set(-0.4, 0, -1.0); B.props.cooler.rotation.set(0, 0, 0, 'XYZ');
      B.props.coolerLid.rotation.x = -1.9;
      B.heartBpm = 128;
      B.workPower = 1;
      if (!ctx.docShadow) ctx.docShadow = G.Kit.planarShadow(B.scene, D.root, { normal: new V3(1, 0, 0), d: 1.597 }, 0.74);
      ctx.docShadow.hide();
      ctx.struggle = false;
      A.stopLoop('wind', 0.5); A.stopLoop('gravel', 0.2); A.stopLoop('engine', 0.2);
      A.state.owl.on = false; A.state.crickets.on = false;
      A.loop('room', 0.22, 1); A.state.drips.on = true;
      A.loopVol('drone', 0.32, 2);
      FX.set('letterbox', 1);
    },
    exit(ctx) {
      scalpelIn(ctx.cast.doctor, 'R');
      if (ctx.docShadow) ctx.docShadow.hide();
      C.setEyes(ctx.cast.player, true);
      ctx.cast.doctor.parts.scalpel.visible = false;
      ctx.cast.doctor.parts.syringe.visible = false;
    },
    update(ctx, T, dt) {
      const B = ctx.scenes.bath, P = ctx.cast.player;
      layInTub(P, LIE);
      if (ctx.struggle) { // pulling against the tape on your wrists
        P.parts.shL.rotation.z = -0.12 + Math.max(0, U.noise(T * 4)) * 0.15;
        P.parts.legR.rotation.x += Math.max(0, U.noise(T * 3 + 5)) * 0.12;
      }
      placeIVStatic(ctx, dt, B.iv.tube.mesh.visible);
      A.state.monitor.bpm = B.heartBpm;
    },
    shots: [
      {
        name: 'D1', dur: 6.0,
        enter(ctx) { FX.set('fade', 1); FX.set('bag', 1); FX.set('bagDrop', 1); A.setMuffle(0.85, 0.1); ctx.struggle = true; povAgain(ctx); },
        cues: [
          [0.5, () => line('k1', 'Put him in the tub.', 1.8, VOICE.k1)],
          [1.2, () => { A.thud(0.8); FX.shake(0.3); }], [1.6, () => A.rustle(0.3)], [2.0, () => A.clank(0.1)],
          [2.6, () => {
            FX.set('fade', 0); FX.to('bagDrop', 0, 0.22, U.easeIn); A.whoosh(0.6);
            FX.set('white', 1); FX.to('white', 0, 2.2);
            FX.set('blur', 11); FX.to('blur', 4, 3.5);
            A.setMuffle(0.12, 0.4);
            A.loop('tinnitus', 0.045, 0.05); A.loopVol('tinnitus', 0, 4.5);
            A.state.monitor.on = true;
            A.state.breath.on = true; A.state.breath.panic = 0.95; A.state.breath.vol = 0.38;
            A.state.heart.on = true; A.state.heart.bpm = 128; A.state.heart.vol = 0.3;
            A.lampOn(); FX.shake(0.4);
          }],
          [2.9, () => FX.set('bag', 0)],
          [4.0, () => think('I can’t move—', 2.0)],
          [4.4, () => { A.rustle(0.3); FX.shake(0.25); }],
          [5.3, () => { A.rustle(0.3); FX.shake(0.25); }],
        ],
        update(ctx, t, T, dt) {
          const D = ctx.cast.doctor;
          ctx.scenes.bath.heartBpm = 128;
          docStand(D, -0.62, -0.12, Math.PI / 2, 0.05);
          C.lookAt(D, headPos(ctx.cast.player, tv), 1);
          const ex = { yaw: U.noise(t * 3) * 0.35 * U.inv(2.6, 3.5, t), pitch: U.noise(t * 2.5 + 3) * 0.2 };
          pov(ctx, ctx.cast.player, LAMP, 6, dt, ex, 1.4, 1.2);
          docDone(ctx);
        },
      },
      {
        name: 'D2', dur: 12.5,
        enter(ctx) { ctx.struggle = true; povAgain(ctx); },
        cues: [
          [0.6, () => A.footstep('tile', 0.6)],
          [1.2, () => line('doctor', 'Shhh... shhh. Don’t fight it.', 3.2, VOICE.doc)],
          [4.8, () => line('doctor', 'You have something I need.', 2.8, VOICE.doc)],
          [7.6, () => line('doctor', 'Now... count backwards from ten.', 2.6, VOICE.doc)],
          [9.5, () => { A.inject(); FX.shake(0.25); A.gasp(); }],
          [10.0, () => {
            line('you', 'Ten... nine... eight...', 2.6);
            FX.to('eyes', 0, 2.4, (x) => x + Math.sin(x * 18) * 0.08 * (1 - x));
            FX.to('blur', 14, 2.5);
            A.setMuffle(0.9, 2.4);
            A.state.breath.panic = 0.1; A.state.breath.vol = 0.2;
            A.state.heart.bpm = 70;
          }],
        ],
        update(ctx, t, T, dt) {
          const D = ctx.cast.doctor, P = ctx.cast.player;
          ctx.scenes.bath.heartBpm = t < 8 ? 128 : U.lerp(128, 62, U.inv(8, 12, t));
          docStand(D, -0.62, -0.12, Math.PI / 2, 0.05 + 0.57 * U.seg(t, 0.4, 2.2));
          C.lookAt(D, headPos(P, tv), 1);
          D.parts.syringe.visible = t > 6.6 && t < 10.4;
          if (t > 6.6) {
            const up = U.seg(t, 7.0, 7.8) * (1 - U.seg(t, 9.4, 9.7));
            P.parts.neck.getWorldPosition(tv2);
            tv2.x += 0.12; tv2.y += 0.22 * up + 0.03; tv2.z -= 0.05;
            C.ik(D, 'R', tv2, POLE_DR, U.seg(t, 6.6, 7.2));
          }
          headPos(D, tv);
          pov(ctx, P, tv, 3, dt, { yaw: U.noise(t * 0.8) * 0.05 }, 1.4, 1.2);
          docDone(ctx);
        },
      },
      {
        // NEW: you're out cold. He snaps on his gloves and picks up the scalpel.
        name: 'S1', dur: 5.6,
        enter(ctx) {
          ctx.struggle = false;
          knockedOut(ctx);
          FX.set('eyes', 1); FX.set('blur', 0); FX.set('fade', 1); FX.to('fade', 0, 0.9);
          A.setMuffle(0, 0.6);
          A.state.breath.on = false; A.state.heart.on = false;
          A.state.monitor.on = true;
          A.loopVol('drone', 0.42, 1.5);
        },
        cues: [
          [0.5, () => A.glove()], [0.95, () => A.glove()],
          [2.5, () => A.clank(0.07)],
          [3.4, () => A.shing()],
          [4.0, () => line('doctor', 'Let’s begin.', 1.6, VOICE.doc)],
          [4.6, () => A.footstep('tile', 0.5)],
        ],
        update(ctx, t, T, dt) {
          const D = ctx.cast.doctor, P = ctx.cast.player;
          ctx.scenes.bath.heartBpm = 62;
          const yawTray = U.yawTo(-0.3, -0.2);
          const yaw = yawTray + U.wrap(Math.PI / 2 - yawTray) * U.seg(t, 4.5, 5.4);
          docStand(D, -0.22, -0.32, yaw, 0.08 + 0.22 * U.seg(t, 1.3, 2.1) * (1 - U.seg(t, 2.5, 3.1)));
          if (t < 1.35) { // snapping the gloves on
            const wig = Math.sin(t * 14) * 0.02;
            C.ik(D, 'L', docLocal(D, -0.02, 1.02 + wig, -0.3, tv2), POLE_DL);
            C.ik(D, 'R', docLocal(D, 0.03, 1.02 - wig, -0.3, tv3), POLE_DR);
            C.lookAt(D, tv2, 0.8);
          } else if (t < 2.6) { // reaching for the tray
            C.ik(D, 'R', tv2.set(-0.5, 0.95, -0.52), POLE_DR, U.seg(t, 1.35, 2.0));
            C.lookAt(D, tv2, 1);
          } else { // holding the scalpel up to the light
            D.parts.scalpel.visible = true;
            docLocal(D, 0.06, 1.5, -0.3, tv2);
            C.ik(D, 'R', tv2, POLE_DR, 1);
            C.lookAt(D, t < 4.6 ? tv2 : headPos(P, tv3), 1);
            D.parts.scalpel.userData.glint.material.opacity = Math.max(0, 1 - Math.abs(t - 3.45) * 4);
          }
          const s = t / 5.6;
          tv4.set(U.lerp(1.28, 1.02, s), U.lerp(1.72, 1.6, s), U.lerp(1.22, 0.98, s));
          tv5.set(U.lerp(-0.4, -0.55, s), U.lerp(1.15, 1.0, s), U.lerp(-0.45, -0.32, s));
          lookSmooth(ctx, tv4, tv5, 3, dt);
          docDone(ctx);
        },
      },
      {
        // NEW: the surgery, told with his shadow on the tiles
        name: 'S2', dur: 7.6,
        enter(ctx) { knockedOut(ctx); ctx.docShadow.on = true; FX.set('fade', 0); scalpelIn(ctx.cast.doctor, 'L'); },
        exit(ctx) { scalpelIn(ctx.cast.doctor, 'R'); },
        cues: [
          [0.1, () => A.loopVol('drone', 0.55, 2.5)],
          [1.4, () => A.shing()],
          [4.4, () => { A.stinger(true); A.state.heart.on = true; A.state.heart.bpm = 92; A.state.heart.vol = 0.22; }],
          [5.4, () => line('doctor', 'Steady... steady...', 1.8, VOICE.doc)],
          [6.8, () => FX.to('fade', 1, 0.75)],
        ],
        update(ctx, t, T, dt) {
          const D = ctx.cast.doctor, P = ctx.cast.player;
          ctx.scenes.bath.heartBpm = t < 4.4 ? 62 : U.lerp(62, 108, U.inv(4.4, 6.4, t));
          docStand(D, -0.66, -0.62, Math.PI / 2, 0.45 + 0.32 * U.seg(t, 0.5, 2.6));
          D.parts.scalpel.visible = true;
          P.root.updateMatrixWorld(true);
          P.parts.gauze.getWorldPosition(tv3); tv3.y += 0.07;
          docLocal(D, -0.2, 2.02, -0.22, tv2); // scalpel raised high
          const lower = U.seg(t, 2.2, 4.2), stroke = U.seg(t, 4.4, 6.3);
          tv2.lerp(tv3, lower);
          tv2.z += (stroke - 0.5) * 0.16 * lower; tv2.y -= 0.02 * stroke;
          C.ik(D, 'L', tv2, POLE_DL, U.seg(t, 0.3, 1.5));
          C.ik(D, 'R', tv.set(-0.88, 0.6, -0.95), POLE_DR, U.seg(t, 0.8, 1.8));
          C.lookAt(D, tv3, 1);
          D.parts.scalpel.userData.glint.material.opacity = Math.max(0, 1 - Math.abs(t - 1.45) * 4);
          const s = t / 7.6;
          tv4.set(U.lerp(0.42, 0.12, s), U.lerp(1.45, 1.4, s), U.lerp(1.25, 0.95, s));
          tv5.set(-1.6, U.lerp(1.4, 1.28, s), U.lerp(0.2, 0.05, s));
          lookSmooth(ctx, tv4, tv5, 3, dt);
          docDone(ctx);
        },
      },
      {
        // NEW: close on the heart monitor as your pulse spikes
        name: 'S3', dur: 4.0,
        enter(ctx) { knockedOut(ctx); ctx.docShadow.on = false; FX.set('fade', 1); FX.to('fade', 0, 0.35); },
        cues: [
          [1.7, () => line('doctor', 'There it is...', 1.8, VOICE.doc)],
          [2.2, () => { A.state.heart.bpm = 70; }],
          [3.3, () => FX.to('fade', 1, 0.6)],
          [3.95, () => { FX.set('eyes', 0); A.state.heart.on = false; }],
        ],
        update(ctx, t, T, dt) {
          const B = ctx.scenes.bath, D = ctx.cast.doctor;
          B.heartBpm = t < 1.5 ? U.lerp(108, 124, t / 1.5) : U.lerp(124, 64, U.inv(1.6, 3.6, t));
          docStand(D, -0.66, -0.62, Math.PI / 2, 0.75);
          D.parts.scalpel.visible = true;
          const mon = B.props.monitor;
          mon.updateMatrixWorld(true);
          tv4.set(0.05 - t * 0.01, 0.03, -0.091 - 0.34 + t * 0.025); mon.localToWorld(tv4);
          tv5.set(0, 0.01, -0.091); mon.localToWorld(tv5);
          lookSmooth(ctx, tv4, tv5, 6, dt);
          docDone(ctx);
        },
      },
      {
        name: 'D3', dur: 6.5,
        enter(ctx) { povAgain(ctx); A.state.breath.on = false; },
        cues: [
          [0, () => { FX.set('fade', 0); FX.to('eyes', 0.62, 1.2); FX.set('blur', 7); FX.to('blur', 3, 2.0); A.setMuffle(0.6, 0.6); A.state.heart.vol = 0.2; }],
          [1.0, () => line('doctor', 'Beautiful... a perfect match.', 2.6, VOICE.doc)],
          [2.9, () => { A.snap(); }],
          [4.8, () => FX.to('eyes', 0, 1.3)],
        ],
        update(ctx, t, T, dt) {
          const B = ctx.scenes.bath, D = ctx.cast.doctor, P = ctx.cast.player;
          B.heartBpm = 60;
          const cooler = B.props.cooler;
          docStand(D, -0.5, -0.85, 2.35, 0);
          docLocal(D, 0, 0.6, -0.4, tv);
          cooler.position.copy(tv); cooler.position.y = 0.6;
          cooler.rotation.set(-0.35, D.root.rotation.y, 0, 'YXZ');
          B.props.coolerLid.rotation.x = U.lerp(-1.9, 0, U.seg(t, 2.5, 2.9, U.easeIn));
          C.ik(D, 'L', docLocal(D, -0.24, 0.66, -0.38, tv2), POLE_DL);
          C.ik(D, 'R', docLocal(D, 0.24, 0.66, -0.38, tv3), POLE_DR);
          C.lookAt(D, t < 3.5 ? cooler.position : headPos(P, tv5), 1);
          tv.copy(cooler.position); tv.y += 0.1;
          pov(ctx, P, tv, 2.5, dt, null, 1.4, 1.2);
          docDone(ctx);
        },
      },
      {
        name: 'D4', dur: 11.9,
        enter(ctx) {
          const P = ctx.cast.player;
          povAgain(ctx);
          P.parts.port.visible = true; P.parts.gauze.visible = true;
          ctx.scenes.bath.iv.tube.mesh.visible = true;
        },
        cues: [
          [0, () => { FX.set('fade', 0); FX.to('eyes', 0.7, 1.2); FX.set('blur', 6); FX.to('blur', 2.5, 2.5); A.setMuffle(0.45, 0.6); }],
          [1.6, () => { A.drill(0.45); FX.shake(0.15); }],
          [2.25, () => { A.drill(0.3); FX.shake(0.12); }],
          [2.7, () => { A.clank(0.25); A.click(0.35, 0.15); A.lockTurn(); FX.shake(0.2); }],
          [3.1, () => A.hiss()],
          [3.6, () => line('doctor', 'There. This line is the only thing keeping you alive now.', 3.4, VOICE.doc)],
          [7.3, () => line('doctor', 'Don’t try to pull it out. Without the right tool... you’ll bleed out in seconds.', 3.8, VOICE.doc)],
          [10.6, () => line('doctor', 'Sweet dreams.', 1.4, VOICE.doc)],
          [11.3, (ctx) => { A.click(0.4); ctx.scenes.bath.workPower = 0; A.state.monitor.on = false; }],
        ],
        update(ctx, t, T, dt) {
          const B = ctx.scenes.bath, D = ctx.cast.doctor, P = ctx.cast.player;
          B.heartBpm = 60;
          const cooler = B.props.cooler;
          cooler.position.set(-0.3, 0, -1.05); cooler.rotation.set(0, 0.3, 0, 'XYZ');
          B.props.coolerLid.rotation.x = 0;
          const close = U.seg(t, 6.8, 8.2) * (1 - U.seg(t, 10.8, 11.8));
          C.rest(D);
          D.parts.scalpel.visible = false; D.parts.syringe.visible = false;
          kneel(D, 0.3 + 0.45 * close);
          C.place(D, -0.62, 0, 0.12 + close * 0.05, Math.PI / 2 + 0.35);
          P.root.updateMatrixWorld(true);
          P.parts.portTip.getWorldPosition(tv);
          if (t < 6.8) {
            tv2.copy(tv).add(tv4.set(0.03, 0.03, 0.06)); tv3.copy(tv).add(tv4.set(0.03, 0.03, -0.06));
            C.ik(D, 'L', tv2, POLE_DL); C.ik(D, 'R', tv3, POLE_DR);
            C.lookAt(D, tv, 1);
          } else {
            C.ik(D, 'L', tv3.set(-0.86, 0.6, 0.25), POLE_DL); C.ik(D, 'R', tv2.set(-0.86, 0.6, -0.4), POLE_DR);
            C.lookAt(D, headPos(P, tv5), 1);
          }
          if (t < 6.8) { P.parts.portTip.getWorldPosition(tv); tv.y -= 0.02; } else headPos(D, tv);
          pov(ctx, P, tv, 2.2, dt, null, 1.4, 1.25);
          B.iv.tube.mesh.material.opacity = 0.45 + 0.45 * U.inv(3.1, 5.4, t);
          docDone(ctx);
        },
      },
      {
        name: 'D5', dur: 5.0,
        cues: [
          [0, () => FX.to('dark', 0.5, 0.6)],
          [0.5, () => A.footstep('tile', 0.5, 0.3)], [1.0, () => A.footstep('tile', 0.45, 0.4)], [1.5, () => A.footstep('tile', 0.4, 0.5)],
          [2.1, () => A.creak(0.3, 0.9)],
          [3.0, () => { A.slam(0.7); FX.shake(0.15); }],
          [3.6, () => A.lockTurn()],
          [4.0, () => FX.to('fade', 1, 0.9)],
        ],
        update(ctx, t, T, dt) {
          ctx.cast.doctor.root.visible = t < 0.5;
          pov(ctx, ctx.cast.player, tv.set(0.15, 2.6, 0.1), 1.5, dt, null, 1.4, 1.2);
          docDone(ctx);
        },
      },
    ],
  };

  // ---------------- ACT 5: waking up ----------------
  function wakeSetup(ctx) {
    ctx.setScene('bath');
    if (ctx.docShadow) ctx.docShadow.hide(); // (skipping mid-surgery used to leave his shadow on the wall)
    const B = ctx.scenes.bath, { player: P } = ctx.cast;
    B.scene.add(P.root);
    hideCast(ctx);
    P.root.visible = true;
    B.setMode('aftermath');
    C.setOutfit(P, ctx.outfits.tank);
    C.setHead(P, 'normal');
    P.parts.head.visible = false;
    P.parts.port.visible = true; P.parts.gauze.visible = true;
    B.iv.place(-0.64, 0.34);
    B.iv.tube.mesh.visible = true;
    B.iv.tube.mesh.material.opacity = 0.9;
    B.props.cooler.visible = false;
    FX.set('dark', 0); FX.set('bag', 0); FX.set('white', 0);
    A.setMuffle(0, 0.5);
    A.state.monitor.on = false;
    A.stopLoop('tinnitus', 0.2);
    A.loop('room', 0.2, 1); A.state.drips.on = true; A.state.creaks.on = true;
    A.loop('drone', 0.16, 2);
    A.loop('buzz', 0.008, 1);
    A.state.heart.on = true; A.state.heart.bpm = 66; A.state.heart.vol = 0.18;
    A.state.breath.on = true; A.state.breath.panic = 0.15; A.state.breath.vol = 0.16;
  }
  const act5 = {
    name: 'wake',
    setup: wakeSetup,
    shots: [
      {
        name: 'E1', dur: 3.6,
        enter(ctx) { FX.set('fade', 1); FX.set('eyes', 0); FX.set('letterbox', 1); },
        cues: [[0.3, () => FX.chapter('Some time later', '', 2.9)]],
        update(ctx, t, T, dt) { layInTub(ctx.cast.player, LIE); pov(ctx, ctx.cast.player, tv.set(0.15, 2.2, 0.1), 2, 0, null, 1.4, 1.2); },
      },
      {
        name: 'E2', dur: 11.2,
        cues: [
          [0, () => { FX.set('fade', 0); FX.set('blur', 8); FX.to('blur', 1.5, 8); }],
          [1.6, () => think('...where... where am I?', 2.6)],
          [4.6, () => think('What did they do to me...?', 2.6)],
          [7.6, () => think('I have to get up.', 1.8)],
          [8.2, () => { A.gasp(); A.state.breath.panic = 0.55; A.rustle(0.15); }],
          [9.6, () => A.splash()],
          [10.3, () => FX.to('eyes', 0, 0.6)],
        ],
        update(ctx, t, T, dt) {
          const P = ctx.cast.player, B = ctx.scenes.bath;
          if (t < 10.3) FX.set('eyes', U.track([[0, 0], [0.7, 0.55], [1.1, 0.08], [2.0, 0.75], [2.4, 0.35], [3.2, 1]], t));
          const lean = U.lerp(LIE, 0.25, U.seg(t, 8.2, 10.2));
          layInTub(P, lean);
          placeIVStatic(ctx, dt, true);
          if (t < 3.4) tv.set(0.15, 2.22, 0.1);
          else if (t < 6.4) { P.parts.portTip.getWorldPosition(tv); tv.y -= 0.04; } else if (t < 8.1) B.iv.bag.getWorldPosition(tv);
          else tv.set(-1.22, 0.75, -1.4);
          pov(ctx, P, tv, 2.2, dt, null, 1.4, 1.25);
        },
      },
      {
        name: 'E3', dur: 5.6,
        enter(ctx) {
          const pl = ctx.player;
          pl.spawn(-0.42, 0.06, -Math.PI / 2, -1.25);
          pl.enabled = false;
          pl.grip = 0;
          FX.set('eyes', 0); FX.to('eyes', 1, 0.9);
          FX.set('blur', 3); FX.to('blur', 0, 3);
          A.state.breath.panic = 0.3;
        },
        cues: [
          [1.15, () => A.clank(0.08)],
          [2.0, () => think('I need to find a way out of here.', 2.8)],
          [3.6, () => FX.to('letterbox', 0, 1.0)],
          [4.4, () => FX.objective('Escape the bathroom')],
        ],
        update(ctx, t, T, dt) {
          const pl = ctx.player;
          pl.grip = U.seg(t, 0.5, 1.15);
          pl.pitch = U.lerp(-1.25, -0.12, U.seg(t, 2.0, 4.0));
          pl.yaw = -Math.PI / 2 + Math.sin(U.inv(1.8, 4.4, t) * Math.PI) * 0.25;
          pl.update(dt, null);
        },
      },
    ],
  };

  G.Intro = {
    ctx: null,
    acts: [act1, act2, act3, act4, act5],
    // Jump straight to the end state (used by "skip cutscene")
    skipToPlay(ctx) {
      FX.reset();
      A.stopAll(0.2);
      wakeSetup(ctx);
      const pl = ctx.player;
      pl.spawn(-0.42, 0.06, -Math.PI / 2, -0.12);
      pl.grip = 1;
      FX.set('fade', 1); FX.to('fade', 0, 1.0);
      FX.objective('Escape the bathroom');
    },
  };
})(window.Game);
