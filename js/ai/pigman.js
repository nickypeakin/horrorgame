// "Herbert", the kidnapper in the pig mask. He walks the house, listens for noise,
// chases you on sight and drags you back to the bathroom if he catches you.
// States: dormant > patrol <-> investigate / search <-> chase > caught
(function (G) {
  const U = G.U, C = G.Chars, A = G.Audio;
  const V3 = THREE.Vector3;
  const _v = new V3(), _to = new V3();

  function grunt(h) {
    if (h.v < 0.05) return;
    const v = Math.min(0.4, h.v * 0.8);
    // low wet pig snort: two noise bursts through a low formant, plus a voiced grunt
    A.noise({ filter: 'bandpass', freq: 380, Q: 3, vol: 0.5 * v, attack: 0.02, hold: 0.12, release: 0.08, pan: h.pan });
    A.noise({ filter: 'bandpass', freq: 300, Q: 3, vol: 0.45 * v, attack: 0.02, hold: 0.1, release: 0.1, when: 0.22, pan: h.pan });
    A.tone({ freq: 95, freqEnd: 70, glide: 0.4, type: 'sawtooth', vol: 0.14 * v, attack: 0.04, hold: 0.25, release: 0.15, filter: 'lowpass', ff: 500, when: 0.45, pan: h.pan });
  }
  // slow, wet breathing through the mask: you hear it when he's close (like the note says)
  function breathe(h, inhale, hard) {
    if (h.v < 0.06) return;
    const v = Math.min(0.32, h.v * 0.5) * (hard ? 1.3 : 1);
    if (inhale) A.noise({ brown: true, filter: 'bandpass', freq: 520, freqEnd: 760, glide: 0.8, Q: 2.2, vol: v * 0.7, attack: 0.35, hold: 0.25, release: 0.4, pan: h.pan });
    else {
      A.noise({ brown: true, filter: 'bandpass', freq: 420, freqEnd: 300, glide: 0.9, Q: 1.8, vol: v, attack: 0.08, hold: 0.35, release: 0.55, pan: h.pan });
      A.tone({ freq: 70, freqEnd: 58, glide: 0.8, type: 'sawtooth', vol: v * 0.08, attack: 0.1, hold: 0.3, release: 0.4, filter: 'lowpass', ff: 300, pan: h.pan });
    }
  }
  function squeal() {
    A.tone({ freq: 700, freqEnd: 1500, glide: 0.35, type: 'sawtooth', vol: 0.12, attack: 0.02, hold: 0.35, release: 0.2, filter: 'bandpass', ff: 1400, Q: 2 });
    A.noise({ filter: 'bandpass', freq: 1800, Q: 2, vol: 0.25, attack: 0.02, hold: 0.3, release: 0.25 });
  }

  G.Pigman = {
    create(scene, L, cast) {
      const ch = cast.pig;
      scene.add(ch.root);
      ch.root.visible = false;
      // soft shadow on the floor under him
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), new THREE.MeshBasicMaterial({ color: 0x000000, map: G.Tex.softShadow(), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; blob.visible = false;
      scene.add(blob);
      const S = G.Settings;
      const me = {
        ch, state: 'dormant', pos: new V3(), yaw: 0, path: [], target: null, wait: 0, phase: 0, speed: 0,
        lastSeen: new V3(), lostTimer: 0, seeTimer: 0, noiseT: 0, gruntT: 4, repath: 0, lastStep: 0, seenHide: null, sawYou: 0, breathT: 1, inhale: true,
        caughtCb: null, spawnNode: null, enabled: true,

        place(p, yaw) {
          me.pos.copy(p); me.yaw = yaw || 0; me.path = []; ch.root.position.copy(p); ch.root.rotation.y = me.yaw;
          me.sees = false; me.seeTimer = 0; me.lostTimer = 0; me.seenHide = null; me.noiseT = L.time;
        },
        reset() { me.state = 'dormant'; ch.root.visible = false; me.path = []; A.stopLoop('chase', 0.4); },
        activate(at) {
          if (S.get('kidnapper') === 'off') { me.state = 'off'; ch.root.visible = false; return; }
          me.place(at || L.nodes.find((n) => n.id === 'kitchen1').p, 0);
          ch.root.visible = true;
          me.state = 'patrol'; me.wait = 2;
        },
        mult() { return S.get('kidnapper') === 'easy' ? 0.78 : 1; },

        goTo(p) { me.path = L.path(me.pos, p); me.target = p.clone(); },
        pickPatrol() {
          // wander somewhere random, a fair distance away
          const opts = L.nodes.filter((n) => !n.id.startsWith('door') && n.p.distanceTo(me.pos) > 4 && !n.id.startsWith('bath'));
          const n = opts[Math.floor(Math.random() * opts.length)];
          if (n) me.goTo(n.p);
        },

        canSee(pl) {
          if (pl.hidden) return false;
          const p = pl.pos;
          if (Math.abs(p.y - me.pos.y) > 1.3) return false;
          const d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z);
          const range = ((pl.crouch > 0.5 ? 6 : 10) + (pl.lightOn ? 5 : 0)) * me.mult(); // your flashlight gives you away
          if (d > range) return false;
          const ang = Math.atan2(-(p.x - me.pos.x), -(p.z - me.pos.z));
          const facing = Math.abs(U.wrap(ang - me.yaw)) < 1.05;
          if (!facing && d > 1.8) return false;
          return L.los(me.pos.x, me.pos.z, p.x, p.z, me.pos.y + 0.5);
        },

        // move along the path; returns true when the path is finished
        follow(dt, speed) {
          while (me.path.length && Math.hypot(me.path[0].x - me.pos.x, me.path[0].z - me.pos.z) < 0.25) me.path.shift();
          if (!me.path.length) return true;
          const t = me.path[0];
          me.stepToward(t, speed, dt);
          return false;
        },
        stepToward(t, speed, dt) {
          _to.set(t.x - me.pos.x, 0, t.z - me.pos.z);
          const d = _to.length();
          if (d > 0.001) {
            const s = Math.min(d, speed * dt);
            me.pos.x += (_to.x / d) * s; me.pos.z += (_to.z / d) * s;
            me.yaw = U.dampAngle(me.yaw, Math.atan2(-_to.x, -_to.z), 7, dt);
          }
          me.pos.y = L.groundY(me.pos.x, me.pos.z, me.pos.y);
          me.speed = speed;
          // open closed doors in his way
          for (let i = 0; i < L.doors.length; i++) {
            const dr = L.doors[i];
            if (dr.open || dr.locked) continue;
            L.posOf(dr, _v);
            if (Math.abs(_v.y - me.pos.y - 1) < 1.6 && Math.hypot(_v.x - me.pos.x, _v.z - me.pos.z) < 1.25) dr.setOpen(true, false, 'enemy');
          }
        },

        update(dt, pl, t) {
          if (me.state === 'dormant' || me.state === 'off' || me.state === 'caught') { ch.root.visible = me.state === 'caught' && ch.root.visible; return; }
          const mul = me.mult();
          me.speed = 0;
          // senses
          me.seeTimer -= dt;
          let sees = false;
          if (me.seeTimer <= 0) { me.seeTimer = 0.12; sees = me.canSee(pl); me.sees = sees; } else sees = me.sees;
          if (sees) { me.lastSeen.copy(pl.pos); me.sawYou = t; }
          // noises he can hear
          L.noises.forEach((n) => {
            if (n.t <= me.noiseT) return;
            const r = n.r * (Math.abs(n.p.y - me.pos.y) > 1.5 ? 0.45 : 1) * mul;
            if (n.p.distanceTo(me.pos) < r && me.state !== 'chase') { me.state = 'investigate'; me.goTo(n.p); me.wait = 0; }
          });
          me.noiseT = L.time;

          if (sees && me.state !== 'chase') {
            me.state = 'chase'; me.lostTimer = 0;
            A.stinger(true); squeal();
            A.loop('chase', 0.3, 0.3, 'music');
            G.FX.shake(0.25);
          }
          if (me.state === 'chase') {
            const speed = 2.05 * mul;
            if (sees) {
              me.lostTimer = 0;
              me.path = [];
              me.stepToward(pl.pos, speed, dt);
            } else {
              me.lostTimer += dt;
              me.repath -= dt;
              if (me.repath <= 0) { me.repath = 0.6; me.goTo(me.lastSeen); }
              me.follow(dt, speed);
              // he saw you slip into a hiding spot
              if (pl.hidden && t - me.sawYou < 1.6) { me.seenHide = pl.hidden; }
              if (me.lostTimer > 5.5) { me.state = 'search'; me.wait = 4.5; A.stopLoop('chase', 2); }
            }
            // got you?
            const target = me.seenHide && pl.hidden === me.seenHide ? me.seenHide.out : pl.pos;
            const d = Math.hypot(target.x - me.pos.x, target.z - me.pos.z);
            if (d < 0.95 && Math.abs(pl.pos.y - me.pos.y) < 1.2 && (!pl.hidden || pl.hidden === me.seenHide)) {
              me.state = 'caught';
              A.stopLoop('chase', 0.5);
              if (me.caughtCb) me.caughtCb();
            }
          } else if (me.state === 'investigate') {
            if (me.follow(dt, 1.45 * mul)) { me.state = 'search'; me.wait = 4; }
          } else if (me.state === 'search') {
            me.wait -= dt;
            me.yaw += Math.sin(t * 1.3) * dt * 1.2;
            if (me.wait <= 0) { me.state = 'patrol'; me.seenHide = null; me.path = []; }
          } else if (me.state === 'patrol') {
            if (me.wait > 0) { me.wait -= dt; me.yaw += Math.sin(t * 0.9) * dt * 0.6; } else if (!me.path.length) me.pickPatrol();
            else if (me.follow(dt, 1.1 * mul)) me.wait = 1.5 + Math.random() * 3;
          }

          // body
          ch.root.position.copy(me.pos);
          ch.root.rotation.y = me.yaw;
          blob.position.set(me.pos.x, me.pos.y + 0.012, me.pos.z); blob.rotation.z = me.yaw;
          C.rest(ch);
          const run = me.speed > 1.7 ? 1 : 0;
          me.phase += me.speed * dt * (Math.PI * 2 / (run ? 1.8 : 1.4));
          if (me.speed > 0.05) C.walk(ch, me.phase, Math.min(1.2, me.speed / 1.2), run * 0.6);
          ch.parts.torso.rotation.x -= 0.12;
          ch.parts.head.rotation.y = me.state === 'search' || (me.state === 'patrol' && me.wait > 0) ? Math.sin(t * 1.1) * 0.7 : 0;
          if (me.state === 'chase') { ch.parts.shR.rotation.x = 1.9 + Math.sin(t * 9) * 0.2; ch.parts.elR.rotation.x = 0.6; }
          // footsteps you can hear through the house
          const step = Math.floor(me.phase / Math.PI);
          if (step !== me.lastStep && me.speed > 0.05) {
            const h = L.hear(me.pos);
            if (h.v > 0.035) {
              const rm = L.roomAt(me.pos.x, me.pos.y, me.pos.z);
              A.footstep(rm ? rm.step : 'wood', Math.min(1.2, h.v * 2.0), h.pan);
              A.thud(Math.min(0.14, h.v * 0.3)); // his boots: heavier than your steps, but not booming
            }
          }
          me.lastStep = step;
          me.breathT -= dt;
          if (me.breathT <= 0) {
            const hard = me.state === 'chase';
            breathe(L.hear(me.pos), me.inhale, hard);
            me.breathT = me.inhale ? (hard ? 0.55 : 1.1) : (hard ? 0.7 : 1.6 + Math.random() * 0.6);
            me.inhale = !me.inhale;
          }
          me.gruntT -= dt;
          if (me.gruntT <= 0) { me.gruntT = me.state === 'chase' ? 1.8 : 7 + Math.random() * 8; grunt(L.hear(me.pos)); }
        },
      };
      Object.defineProperty(me, 'blob', { value: blob });
      return me;
    },
  };
})(window.Game);
