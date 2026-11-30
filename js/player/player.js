// First-person controller with a full visible body: legs walk, the left hand
// holds the rolling IV stand, and the tube runs from the bag to the chest port.
// Works across the whole house: floors, stairs, doors, hiding spots, noise.
(function (G) {
  const U = G.U, C = G.Chars, S = G.Settings;
  const V3 = THREE.Vector3;

  const _v = new V3(), _v2 = new V3(), _tip = new V3(), _out = new V3();
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const _yAxis = new V3(0, 1, 0);
  const POLE_L = new V3(-0.85, -0.35, 0.45);
  const POLE_R = new V3(0.85, -0.35, 0.45);
  const IV_LOCAL = { x: -0.3, z: -0.42 };
  const IV_R = Math.hypot(IV_LOCAL.x, IV_LOCAL.z), IV_A = Math.atan2(IV_LOCAL.x, IV_LOCAL.z);
  const raycaster = new THREE.Raycaster();
  raycaster.far = 1.9;
  const near = [], meshes = [], meshMap = new Map();

  // Head bob + idle breathing sway, applied after the camera is placed. Shared with cutscenes.
  function applyBob(cam, phase, amt, t, sway) {
    if (S.get('headBob')) {
      const I = S.get('headBobIntensity') * amt;
      cam.translateY(-Math.cos(phase * 2) * 0.024 * I);
      cam.translateX(Math.sin(phase) * 0.022 * I);
      cam.rotateZ(Math.sin(phase) * 0.011 * I);
      cam.rotateX(Math.cos(phase * 2) * 0.005 * I);
    }
    if (sway && S.get('idleSway')) {
      cam.translateY(Math.sin(t * 1.6) * 0.004 * sway);
      cam.rotateX(Math.sin(t * 1.6 + 0.6) * 0.004 * sway + U.noise(t * 0.31) * 0.006 * sway);
      cam.rotateY(U.noise(t * 0.27 + 9) * 0.008 * sway);
      cam.rotateZ(U.noise(t * 0.23 + 17) * 0.01 * sway);
    }
  }

  G.Player = {
    applyBob,
    create(cast, bath, camera) {
      const P = cast.player;
      const iv = bath.iv;
      const portIt = { kind: 'examine', name: 'port', label: 'Chest port', meshes: [] };
      P.parts.port.traverse((o) => { if (o.isMesh) portIt.meshes.push(o); });
      const pl = {
        enabled: false, active: false, level: null, body: P, lightOn: false,
        pos: new V3(), vel: new V3(), smPos: new V3(),
        yaw: 0, pitch: 0, crouch: 0, phase: 0, amt: 0, lastStep: 0,
        ivAng: 0, ivR: IV_R, grip: 1, reach: 0, reachTarget: null, t: 0,
        focus: null, focusPoint: null, stamina: 100, boost: 0, tired: false, hurrying: false,
        hidden: null, room: null,

        spawn(x, z, yaw, pitch, y) {
          bath.scene.add(P.root);
          C.rest(P);
          P.root.rotation.set(0, 0, 0);
          P.root.visible = true;
          P.parts.head.visible = false;
          pl.pos.set(x, y || 0, z); pl.smPos.copy(pl.pos); pl.vel.set(0, 0, 0);
          pl.yaw = yaw; pl.pitch = pitch || 0; pl.crouch = 0; pl.phase = 0; pl.amt = 0;
          pl.ivAng = IV_A + yaw; pl.ivR = IV_R;
          pl.hidden = null; pl.stamina = 100; pl.boost = 0; pl.tired = false;
          const ix = x + Math.sin(pl.ivAng) * IV_R, iz = z + Math.cos(pl.ivAng) * IV_R;
          iv.place(ix, iz, pl.pos.y);
          iv.group.visible = true;
          iv.tube.mesh.visible = true;
          pl.active = true;
          G.Audio.loop('roll', 0, 0.1);
        },

        update(dt, input) {
          if (!pl.active) return;
          pl.t += dt;
          const L = pl.level;
          const look = input ? input.take() : { dx: 0, dy: 0 };
          let mf = 0, ms = 0, hurry = false, crouch = false;
          if (pl.enabled && input) {
            const sens = 0.0021 * S.get('mouseSensitivity');
            const inv = S.get('invertY') ? -1 : 1;
            pl.yaw -= look.dx * sens;
            pl.pitch -= look.dy * sens * inv;
            const kLook = 1.9 * S.get('mouseSensitivity');
            if (input.down('ArrowLeft')) pl.yaw += kLook * dt;
            if (input.down('ArrowRight')) pl.yaw -= kLook * dt;
            if (input.down('ArrowUp')) pl.pitch += kLook * 0.7 * dt * inv;
            if (input.down('ArrowDown')) pl.pitch -= kLook * 0.7 * dt * inv;
            pl.pitch = U.clamp(pl.pitch, -1.38, 1.2);
            if (!pl.hidden) {
              mf = (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0);
              ms = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
              hurry = input.down('ShiftLeft') || input.down('ShiftRight');
              crouch = input.down('KeyC');
            }
          }
          if (pl.hidden) { pl.updateHidden(dt); return; }

          // stamina: hurrying wears you out (water helps)
          const moving = mf !== 0 || ms !== 0;
          if (pl.boost > 0) pl.boost -= dt;
          if (pl.stamina <= 0) pl.tired = true;
          if (pl.tired && pl.stamina > 30) pl.tired = false;
          pl.hurrying = hurry && moving && !crouch && !pl.tired;
          if (pl.hurrying && pl.boost <= 0) pl.stamina = Math.max(0, pl.stamina - 20 * dt);
          else if (!pl.hurrying) pl.stamina = Math.min(100, pl.stamina + (moving ? 9 : 16) * dt);

          // movement (slow: you are injured and dragging an IV stand)
          const speed = crouch ? 0.7 : pl.hurrying ? 2.15 : pl.tired ? 1.0 : 1.35;
          const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), rx = Math.cos(pl.yaw), rz = -Math.sin(pl.yaw);
          let wx = fx * mf + rx * ms, wz = fz * mf + rz * ms;
          const wl = Math.hypot(wx, wz);
          if (wl > 0) { wx = (wx / wl) * speed; wz = (wz / wl) * speed; }
          pl.vel.x = U.damp(pl.vel.x, wx, 9, dt);
          pl.vel.z = U.damp(pl.vel.z, wz, 9, dt);
          pl.pos.x += pl.vel.x * dt; pl.pos.z += pl.vel.z * dt;
          L.collide(pl.pos, 0.24);
          const gy = L.groundY(pl.pos.x, pl.pos.z, pl.pos.y);
          pl.pos.y = Math.abs(gy - pl.pos.y) > 0.6 ? gy : U.damp(pl.pos.y, gy, 22, dt);
          pl.crouch = U.damp(pl.crouch, crouch ? 1 : 0, 8, dt);

          // IV stand follows on an arc around you (never through you)
          pl.smPos.x = U.damp(pl.smPos.x, pl.pos.x, 11, dt);
          pl.smPos.z = U.damp(pl.smPos.z, pl.pos.z, 11, dt);
          pl.ivAng = U.dampAngle(pl.ivAng, IV_A + pl.yaw, 6.5, dt);
          _v.set(pl.smPos.x + Math.sin(pl.ivAng) * pl.ivR, pl.pos.y, pl.smPos.z + Math.cos(pl.ivAng) * pl.ivR);
          L.collide(_v, 0.2);
          const dd = Math.hypot(_v.x - pl.pos.x, _v.z - pl.pos.z);
          if (dd > 0.62) { // if the stand got stuck, it holds you back a little
            const k = (dd - 0.62) / dd;
            pl.pos.x += (_v.x - pl.pos.x) * k; pl.pos.z += (_v.z - pl.pos.z) * k;
            L.collide(pl.pos, 0.24);
          }
          iv.drive(_v.x, _v.z, dt, true, L.groundY(_v.x, _v.z, pl.pos.y));

          // body animation + footsteps (and the noise they make)
          const spd = Math.hypot(pl.vel.x, pl.vel.z);
          pl.phase += spd * dt * (Math.PI * 2 / 1.25);
          pl.amt = U.damp(pl.amt, U.clamp(spd / 1.35, 0, 1.4), 8, dt);
          const step = Math.floor(pl.phase / Math.PI);
          pl.room = L.roomAt(pl.pos.x, pl.pos.y, pl.pos.z);
          if (step !== pl.lastStep && spd > 0.25) {
            const surf = pl.room ? pl.room.step : 'tile';
            G.Audio.footstep(surf, (crouch ? 0.3 : 0.6) + pl.amt * 0.3, (step % 2 ? 0.15 : -0.15));
            L.noise(pl.pos, crouch ? 1.2 : pl.hurrying ? 7.5 : 3.2);
            if (pl.hurrying && iv.speed > 1.6) L.noise(pl.pos, 5);
          }
          pl.lastStep = step;
          pl.pose(dt);
          pl.placeCamera(camera, dt);
          pl.attach();
          L.listener.copy(camera.position); L.listenerYaw = pl.yaw;
          if (pl.enabled) pl.scan(camera);
        },

        pose(dt) {
          const Pp = P.parts;
          P.root.position.set(pl.pos.x, pl.pos.y, pl.pos.z);
          P.root.rotation.y = pl.yaw;
          C.rest(P);
          C.walk(P, pl.phase, pl.amt * 0.8);
          const cr = pl.crouch;
          if (cr > 0.01) {
            Pp.hips.position.y -= cr * 0.4;
            Pp.legL.rotation.x += cr * 1.25; Pp.legR.rotation.x += cr * 1.15;
            Pp.knL.rotation.x -= cr * 2.1; Pp.knR.rotation.x -= cr * 1.95;
            Pp.ftL.rotation.x += cr * 0.8; Pp.ftR.rotation.x += cr * 0.75;
          }
          Pp.torso.rotation.x += U.clamp(pl.pitch, -1.4, 0) * 0.07 - cr * 0.3;
          const idle = 1 - U.clamp(pl.amt * 2, 0, 1);
          Pp.legL.rotation.x += 0.2 * idle; Pp.knL.rotation.x -= 0.08 * idle; Pp.ftL.rotation.x -= 0.1 * idle;
          Pp.legR.rotation.x += 0.12 * idle; Pp.knR.rotation.x -= 0.04 * idle;
          Pp.legL.rotation.z = -0.07; Pp.legR.rotation.z = 0.07;
          Pp.torso.rotation.y *= 0.4;
          P.root.updateMatrixWorld(true);
          iv.group.updateMatrixWorld(true);
          iv.gripPoint.getWorldPosition(_v2);
          _v2.x += (pl.pos.x - _v2.x) * 0.04; _v2.z += (pl.pos.z - _v2.z) * 0.04;
          C.ik(P, 'L', _v2, POLE_L, pl.grip < 1 ? pl.grip : 1);
          Pp.hdL.rotation.set(0, 0.0, -0.3);
          if (pl.reach > 0) {
            pl.reach = Math.max(0, pl.reach - dt * 2.2);
            const r = Math.sin(Math.min(1, pl.reach) * Math.PI);
            if (pl.reachTarget) C.ik(P, 'R', pl.reachTarget, POLE_R, r);
          }
        },

        placeCamera(cam) {
          const Pp = P.parts;
          Pp.neck.getWorldPosition(_v);
          const baseHip = 0.92 - pl.crouch * 0.4;
          _v.y -= (Pp.hips.position.y - baseHip);
          _e.set(pl.pitch, pl.yaw, 0, 'YXZ');
          _q.setFromEuler(_e);
          const down = U.clamp(-pl.pitch, 0, 1.4), up = U.clamp(pl.pitch, 0, 1.2);
          _v2.set(0, 0.175 - down * 0.03, -0.075 - down * 0.085 + up * 0.03);
          _v2.applyAxisAngle(_yAxis, pl.yaw);
          cam.position.copy(_v).add(_v2);
          cam.quaternion.copy(_q);
          applyBob(cam, pl.phase, pl.amt, pl.t, pl.hurrying ? 1.6 : 1);
        },

        attach() {
          P.parts.portTip.getWorldPosition(_tip);
          P.parts.portOut.getWorldPosition(_out);
          iv.connect(_tip, _out, 0.1);
        },

        // what are we looking at? (only things within reach are tested)
        scan(cam) {
          const L = pl.level;
          cam.updateMatrixWorld();
          raycaster.setFromCamera({ x: 0, y: 0 }, cam);
          L.near(cam.position, 2.8, near);
          near.push(portIt);
          meshes.length = 0; meshMap.clear();
          near.forEach((it) => it.meshes.forEach((m) => { meshes.push(m); meshMap.set(m, it); }));
          const hits = raycaster.intersectObjects(meshes, false);
          let it = null, hit = null;
          if (hits.length) { it = meshMap.get(hits[0].object) || null; hit = hits[0]; }
          if (it !== pl.focus || (it && it.open !== pl.focusOpen)) {
            pl.focus = it; pl.focusOpen = it && it.open;
            G.FX.prompt(it ? G.Interact.prompt(it) : null);
          }
          pl.focusPoint = hit ? hit.point.clone() : null;
        },
        refreshPrompt() { pl.focusOpen = undefined; pl.focus = null; },

        interact() {
          if (!pl.focus) return null;
          if (pl.focusPoint && pl.focus !== portIt) { pl.reachTarget = pl.focusPoint; pl.reach = 1; }
          return pl.focus;
        },
        clearFocus() { pl.focus = null; G.FX.prompt(null); },

        // ---- hiding (in a wardrobe or under a bed) ----
        hide(spot) {
          pl.hidden = spot;
          pl.hideYaw = spot.yaw; pl.pitch = spot.pitch || -0.05;
          P.root.visible = false; iv.group.visible = false; iv.tube.mesh.visible = false;
          if (spot.under) G.Audio.rustle(0.15); else G.Audio.creak(0.2, 0.6);
          G.FX.prompt('<kbd>E</kbd> ' + (spot.leave || 'Leave the wardrobe'));
          G.FX.set('dark', spot.dark == null ? 0.35 : spot.dark);
        },
        unhide() {
          const spot = pl.hidden;
          if (!spot) return;
          pl.hidden = null;
          pl.pos.set(spot.out.x, pl.pos.y, spot.out.z);
          pl.smPos.copy(pl.pos);
          P.root.visible = true; iv.group.visible = true; iv.tube.mesh.visible = true;
          const ix = pl.pos.x + Math.sin(IV_A + pl.yaw) * IV_R, iz = pl.pos.z + Math.cos(IV_A + pl.yaw) * IV_R;
          iv.place(ix, iz, pl.pos.y); pl.ivAng = IV_A + pl.yaw;
          G.FX.to('dark', 0, 0.4);
          G.FX.prompt(null);
          if (spot.under) G.Audio.rustle(0.15); else G.Audio.creak(0.2, 0.6);
        },
        updateHidden(dt) {
          const spot = pl.hidden;
          pl.yaw = U.clamp(U.wrap(pl.yaw - spot.yaw), -0.6, 0.6) + spot.yaw;
          pl.pitch = U.clamp(pl.pitch, -0.5, 0.4);
          camera.position.copy(spot.eye);
          _e.set(pl.pitch, pl.yaw, 0, 'YXZ');
          camera.quaternion.setFromEuler(_e);
          applyBob(camera, 0, 0, pl.t, 1.4);
          pl.stamina = Math.min(100, pl.stamina + 16 * dt);
          pl.level.listener.copy(camera.position);
          G.Audio.loopVol('roll', 0, 0.1);
        },
        deactivate() { pl.active = false; pl.enabled = false; pl.hidden = null; G.FX.prompt(null); G.Audio.stopLoop('roll', 0.2); },
      };
      return pl;
    },
  };
})(window.Game);
