// The rolling IV stand + bag the player is chained to, and the flexible tube
// that runs from the bag into the metal port in the player's chest.
(function (G) {
  const K = G.Kit, U = G.U;
  const V3 = THREE.Vector3;

  // A tube whose shape is rebuilt every frame without allocating new geometry.
  function DynamicTube(segments, radial, radius, mat) {
    this.seg = segments; this.rad = radial; this.r = radius;
    const nv = (segments + 1) * (radial + 1);
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = [];
    for (let i = 0; i < segments; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    for (let i = 0; i <= segments; i++) for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      uv[k * 2] = i / segments; uv[k * 2 + 1] = j / radial;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.curve = new THREE.CatmullRomCurve3([new V3(), new V3(), new V3(), new V3(), new V3()], false, 'centripetal');
    this.P = []; this.Tn = [];
    for (let i = 0; i <= segments; i++) { this.P.push(new V3()); this.Tn.push(new V3()); }
    this._n = new V3(); this._b = new V3(); this._d = new V3(); this._ref = new V3();
  }
  DynamicTube.prototype.update = function (ctrl) {
    const c = this.curve;
    for (let i = 0; i < 5; i++) c.points[i].copy(ctrl[i]);
    const S = this.seg, Rd = this.rad, P = this.P, Tn = this.Tn;
    for (let i = 0; i <= S; i++) c.getPoint(i / S, P[i]);
    for (let i = 0; i <= S; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(S, i + 1)];
      Tn[i].subVectors(b, a).normalize();
    }
    const pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal.array;
    const n = this._n, bn = this._b, d = this._d;
    this._ref.set(0, 1, 0);
    if (Math.abs(Tn[0].y) > 0.9) this._ref.set(1, 0, 0);
    n.crossVectors(this._ref, Tn[0]).normalize();
    for (let i = 0; i <= S; i++) {
      if (i > 0) { bn.crossVectors(Tn[i], n); n.crossVectors(bn, Tn[i]).normalize(); }
      bn.crossVectors(Tn[i], n).normalize();
      for (let j = 0; j <= Rd; j++) {
        const th = (j / Rd) * Math.PI * 2;
        d.copy(n).multiplyScalar(Math.cos(th)).addScaledVector(bn, Math.sin(th));
        const k = (i * (Rd + 1) + j) * 3;
        pos[k] = P[i].x + d.x * this.r; pos[k + 1] = P[i].y + d.y * this.r; pos[k + 2] = P[i].z + d.z * this.r;
        nor[k] = d.x; nor[k + 1] = d.y; nor[k + 2] = d.z;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  };

  function bagLabel() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 48;
    const x = c.getContext('2d');
    x.fillStyle = '#e6e2d6'; x.fillRect(0, 0, 64, 48);
    x.fillStyle = '#7a1010'; x.fillRect(0, 0, 64, 10);
    x.fillStyle = '#222'; x.font = 'bold 13px Arial'; x.textAlign = 'center';
    x.fillText('DO NOT', 32, 26); x.fillText('REMOVE', 32, 41);
    return new THREE.CanvasTexture(c);
  }

  G.IVStand = {
    DynamicTube,
    create() {
      const g = new THREE.Group();
      const tilt = new THREE.Group(); g.add(tilt);
      const chrome = K.mats.chrome, black = K.mats.rubber;
      K.cyl(tilt, 0.035, 0.045, 0.07, chrome, 0, 0.09, 0, 10);
      const casters = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const leg = K.box(tilt, 0.3, 0.022, 0.034, chrome, Math.cos(a) * 0.15, 0.075, Math.sin(a) * 0.15);
        leg.rotation.y = -a;
        const cs = new THREE.Group();
        cs.position.set(Math.cos(a) * 0.29, 0.035, Math.sin(a) * 0.29);
        tilt.add(cs);
        K.box(cs, 0.03, 0.04, 0.012, K.mats.darkMetal, 0, 0.01, 0);
        const w = K.cyl(cs, 0.026, 0.026, 0.02, black, 0, -0.008, 0, 10);
        w.rotation.z = Math.PI / 2;
        casters.push(cs);
      }
      K.cyl(tilt, 0.012, 0.012, 1.86, chrome, 0, 0.08 + 0.93, 0, 8);
      const grip = K.cyl(tilt, 0.021, 0.021, 0.2, K.lam(0x1a1a1a), 0, 1.1, 0, 10);
      K.box(tilt, 0.36, 0.012, 0.012, chrome, 0, 1.93, 0);
      [-0.17, 0.17].forEach((x) => {
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.003, 4, 10, Math.PI * 1.3), chrome);
        hook.position.set(x, 1.915, 0); hook.rotation.z = Math.PI * 0.85; tilt.add(hook);
      });
      const bagPivot = new THREE.Group();
      bagPivot.position.set(0.17, 1.9, 0);
      tilt.add(bagPivot);
      const plastic = K.phong(0xd0dbe0, { transparent: true, opacity: 0.32, shininess: 110, specular: 0xffffff, depthWrite: false });
      const fluidMat = K.lam(0x8a0f12, { emissive: 0x2a0303, transparent: true, opacity: 0.92 });
      const bag = K.box(bagPivot, 0.135, 0.21, 0.038, plastic, 0, -0.135, 0);
      const fluid = K.box(bagPivot, 0.118, 0.15, 0.026, fluidMat, 0, -0.16, 0);
      const label = K.plane(bagPivot, 0.075, 0.056, K.lam(0xffffff, { map: bagLabel() }), 0, -0.12, 0.021);
      K.box(bagPivot, 0.03, 0.02, 0.01, chrome, 0, -0.025, 0);
      K.cyl(bagPivot, 0.008, 0.008, 0.03, plastic, 0, -0.255, 0, 6);
      K.cyl(bagPivot, 0.013, 0.013, 0.05, plastic, 0, -0.29, 0, 8);
      const drop = K.sphere(bagPivot, 0.004, fluidMat, 0, -0.29, 0, 6, 4);
      const dripEnd = new THREE.Object3D(); dripEnd.position.set(0, -0.315, 0); bagPivot.add(dripEnd);
      const gripPoint = new THREE.Object3D(); gripPoint.position.set(0, 1.1, 0); tilt.add(gripPoint);

      const tubeMat = K.phong(0x9a3a38, { transparent: true, opacity: 0.85, shininess: 80, specular: 0xaaaaaa });
      const tube = new DynamicTube(28, 6, 0.0055, tubeMat);

      const iv = {
        group: g, tilt, bagPivot, bag, fluid, label, grip, gripPoint, dripEnd, tube, drop, casters,
        vel: new V3(), acc: new V3(), sw: { x: 0, z: 0, vx: 0, vz: 0 }, rollT: 0, speed: 0,
        place(x, z, y) {
          g.position.set(x, y || 0, z);
          iv.vel.set(0, 0, 0); iv.acc.set(0, 0, 0);
          iv.sw.x = iv.sw.z = iv.sw.vx = iv.sw.vz = 0;
          tilt.rotation.set(0, 0, 0);
        },
        // Move the stand to x,z this frame and update wobble/sway physics
        drive(x, z, dt, sound, y) {
          dt = Math.max(dt, 1e-4);
          const vx = (x - g.position.x) / dt, vz = (z - g.position.z) / dt;
          const svx = U.damp(iv.vel.x, vx, 14, dt), svz = U.damp(iv.vel.z, vz, 14, dt);
          iv.acc.x = U.damp(iv.acc.x, (svx - iv.vel.x) / dt, 10, dt);
          iv.acc.z = U.damp(iv.acc.z, (svz - iv.vel.z) / dt, 10, dt);
          iv.vel.set(svx, 0, svz);
          g.position.set(x, y == null ? g.position.y : U.damp(g.position.y, y, 16, dt), z);
          iv.speed = Math.hypot(svx, svz);
          tilt.rotation.x = U.damp(tilt.rotation.x, U.clamp(-iv.acc.z * 0.01, -0.07, 0.07), 8, dt);
          tilt.rotation.z = U.damp(tilt.rotation.z, U.clamp(iv.acc.x * 0.01, -0.07, 0.07), 8, dt);
          iv.swing(dt);
          // casters turn to trail the direction of travel
          if (iv.speed > 0.1) {
            const yaw = Math.atan2(svx, svz);
            casters.forEach((c) => { c.rotation.y = U.dampAngle(c.rotation.y, yaw, 6, dt); });
          }
          if (sound) {
            G.Audio.loopVol('roll', U.clamp(iv.speed * 0.05, 0, 0.06), 0.15);
            iv.rollT -= dt * iv.speed;
            if (iv.rollT < 0) { G.Audio.squeak(); iv.rollT = 2.5 + Math.random() * 4; } // only now and then
          }
        },
        swing(dt) {
          const s = iv.sw, k = 30, c = 2.2;
          s.vx += (-k * s.x - c * s.vx + iv.acc.z * 0.9) * dt;
          s.vz += (-k * s.z - c * s.vz - iv.acc.x * 0.9) * dt;
          s.x = U.clamp(s.x + s.vx * dt, -0.6, 0.6); s.z = U.clamp(s.z + s.vz * dt, -0.6, 0.6);
          bagPivot.rotation.x = s.x; bagPivot.rotation.z = s.z;
        },
        // drip animation
        tick(dt, t) {
          const p = (t * 0.9) % 1;
          drop.position.y = -0.275 - p * 0.03;
          drop.visible = p < 0.8;
        },
        // Route the tube from the bag down to a chest port (world positions)
        _c: [new V3(), new V3(), new V3(), new V3(), new V3()],
        _a: new V3(), _b: new V3(), _o: new V3(),
        connect(portTip, portOut, sag) {
          const c = iv._c;
          g.updateMatrixWorld(true);
          dripEnd.getWorldPosition(iv._a);
          iv._b.copy(portTip);
          c[0].copy(iv._a);
          c[1].copy(iv._a); c[1].y -= 0.18;
          c[4].copy(iv._b);
          c[3].copy(portOut);
          const dist = iv._a.distanceTo(iv._b);
          c[2].lerpVectors(c[1], c[3], 0.5);
          c[2].y -= (sag == null ? 0.18 : sag) + dist * 0.12;
          tube.update(c);
        },
      };
      return iv;
    },
  };
})(window.Game);
