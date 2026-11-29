// The kidnappers' dirty white van. Faces -Z, sliding door on the right (+X) side.
(function (G) {
  const K = G.Kit, T = G.Tex, U = G.U;

  G.Van = {
    create(opts) {
      opts = opts || {};
      const g = new THREE.Group();
      const body = K.lam(0xd8d6cc, { map: T.vanBody() });
      const dark = K.lam(0x1a1b1d);
      const inner = K.lam(0x3a3631, { map: T.metal() });
      const ply = K.lam(0x5a4833, { map: T.planks() });
      const glass = K.mats.glass;
      const chrome = K.mats.chrome;
      const FLOOR = 0.55, ROOF = 2.05;

      // cargo box (thin walls so the inside can be seen when the door is open)
      K.boxMM(g, -1.0, 0.42, -0.6, 1.0, FLOOR, 2.6, dark); // floor
      K.boxMM(g, -0.97, FLOOR, -0.6, 0.97, FLOOR + 0.01, 2.55, inner);
      K.boxMM(g, -1.0, ROOF, -1.8, 1.0, ROOF + 0.08, 2.6, body); // roof
      K.boxMM(g, -1.0, FLOOR, -0.6, -0.96, ROOF, 2.6, body); // left wall
      K.boxMM(g, 0.96, FLOOR, 0.65, 1.0, ROOF, 2.6, body); // right wall behind door
      K.boxMM(g, -1.0, 0.42, 2.56, 1.0, ROOF, 2.6, body); // back doors
      K.boxMM(g, -0.94, FLOOR, -0.55, -0.93, ROOF - 0.05, 2.55, ply); // plywood lining
      K.boxMM(g, 0.93, FLOOR, 0.7, 0.94, ROOF - 0.05, 2.55, ply);
      K.boxMM(g, -0.94, FLOOR, 2.5, 0.94, ROOF - 0.05, 2.52, ply);
      K.boxMM(g, -0.95, ROOF - 0.04, -0.6, 0.95, ROOF - 0.02, 2.55, inner);
      // lower skirt under the cargo area
      K.boxMM(g, -1.0, 0.32, 0.4, 1.0, 0.45, 2.6, body);

      // cab
      K.boxMM(g, -1.0, 0.4, -1.8, -0.96, ROOF, -0.6, body);
      K.boxMM(g, 0.96, 0.4, -1.8, 1.0, ROOF, -0.6, body);
      K.boxMM(g, -0.96, 0.4, -1.8, 0.96, 1.2, -1.75, body);
      K.boxMM(g, -0.97, 0.4, -1.8, 0.97, 0.75, -0.6, dark); // cab floor
      // windshield & side glass
      const ws = K.box(g, 1.9, 0.82, 0.03, glass, 0, 1.62, -1.86);
      ws.rotation.x = -0.25;
      K.boxMM(g, -1.01, 1.2, -1.75, -1.0, 1.9, -0.75, glass);
      K.boxMM(g, 1.0, 1.2, -1.75, 1.01, 1.9, -0.75, glass);
      K.boxMM(g, -0.98, 1.95, -1.95, 0.98, ROOF + 0.05, -1.75, body);
      // hood + nose
      K.boxMM(g, -0.98, 0.4, -2.55, 0.98, 1.15, -1.8, body);
      K.boxMM(g, -0.9, 0.5, -2.62, 0.9, 0.95, -2.55, dark); // grille
      for (let i = 0; i < 5; i++) K.boxMM(g, -0.85, 0.58 + i * 0.07, -2.635, 0.85, 0.6 + i * 0.07, -2.62, chrome);
      K.boxMM(g, -1.02, 0.3, -2.75, 1.02, 0.5, -2.55, dark); // bumper
      K.boxMM(g, -1.02, 0.3, 2.6, 1.02, 0.5, 2.75, dark);
      K.boxMM(g, -0.25, 0.32, 2.75, 0.25, 0.46, 2.76, K.lam(0xd9d3b5)); // plate
      // seats + wheel visible from the back
      [-0.5, 0.5].forEach((x) => {
        K.boxMM(g, x - 0.28, 0.75, -1.15, x + 0.28, 1.0, -0.7, K.lam(0x2a2622));
        K.boxMM(g, x - 0.28, 1.0, -0.78, x + 0.28, 1.7, -0.66, K.lam(0x2a2622));
      });
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 6, 16), dark);
      wheel.position.set(-0.5, 1.25, -1.4); wheel.rotation.x = -1.1; g.add(wheel);
      K.boxMM(g, -0.96, 1.0, -1.75, 0.96, 1.22, -1.45, K.lam(0x1c1c1c)); // dashboard
      const dashGlow = K.plane(g, 0.35, 0.08, K.basic(0x2b7f86), -0.5, 1.2, -1.449);
      dashGlow.rotation.y = 0;
      dashGlow.material.side = THREE.DoubleSide;

      // headlights / tail lights
      const headMat = K.basic(0xfff2cc);
      const tailMat = K.basic(0x5a0505);
      const glows = [], tails = [];
      [-0.68, 0.68].forEach((x) => {
        K.boxMM(g, x - 0.17, 0.85, -2.6, x + 0.17, 1.03, -2.55, headMat);
        glows.push(K.glow(g, 0xfff0c8, 1.2, x, 0.94, -2.75, 0));
        K.boxMM(g, x - 0.05 + (x > 0 ? 0.2 : -0.2), 0.95, 2.6, x + 0.05 + (x > 0 ? 0.2 : -0.2), 1.35, 2.63, tailMat);
        tails.push(K.glow(g, 0xff2010, 0.7, x + (x > 0 ? 0.2 : -0.2), 1.15, 2.7, 0));
      });
      const beams = [-0.68, 0.68].map((x) => {
        const b = K.beam(null, 0xfff0d0, 2.8, 18, 0.0);
        const holder = new THREE.Group();
        holder.position.set(x, 0.94, -2.65);
        holder.rotation.x = Math.PI / 2 - 0.06; // point forward and slightly down
        holder.add(b);
        g.add(holder);
        return b;
      });
      const spot = new THREE.SpotLight(0xfff1d0, 0, 55, 0.48, 0.55, 1.2);
      spot.position.set(0, 1.0, -2.7);
      spot.target.position.set(0, 0, -22);
      g.add(spot); g.add(spot.target);

      // wheels
      const wheels = [];
      const tire = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
      tire.rotateZ(Math.PI / 2);
      const hub = new THREE.CylinderGeometry(0.17, 0.17, 0.27, 10);
      hub.rotateZ(Math.PI / 2);
      [[-0.92, -1.75], [0.92, -1.75], [-0.92, 1.85], [0.92, 1.85]].forEach(([x, z]) => {
        const w = new THREE.Group();
        w.position.set(x, 0.36, z);
        w.add(new THREE.Mesh(tire, K.mats.rubber));
        w.add(new THREE.Mesh(hub, K.lam(0x77787a)));
        K.box(w, 0.28, 0.06, 0.06, K.lam(0x444444), 0, 0.1, 0);
        g.add(w);
        wheels.push(w);
        K.boxMM(g, x - 0.15, 0.6, z - 0.45, x + 0.15, 0.75, z + 0.45, dark); // wheel arch shadow
      });

      // sliding door
      const door = new THREE.Group();
      g.add(door);
      K.boxMM(door, 0.965, 0.42, -0.58, 1.02, ROOF, 0.66, body);
      K.boxMM(door, 0.955, 0.6, -0.5, 0.96, ROOF - 0.1, 0.58, ply);
      K.boxMM(door, 1.02, 1.15, 0.38, 1.05, 1.2, 0.55, chrome); // handle
      K.boxMM(door, 1.0, 1.3, -0.5, 1.025, 1.85, 0.2, glass);

      // interior props
      if (opts.interior) {
        const bench = K.lam(0x3d3329, { map: T.planks() });
        K.boxMM(g, 0.45, FLOOR, 0.8, 0.92, 0.93, 2.45, bench);
        K.boxMM(g, 0.5, 0.93, 0.8, 0.92, 0.98, 2.45, bench);
        const rope = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 6, 14), K.lam(0x8a7650));
        rope.rotation.x = Math.PI / 2; rope.position.set(-0.6, FLOOR + 0.04, 2.25); g.add(rope);
        const tape = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.03, 6, 12), K.lam(0x8f9397));
        tape.rotation.x = Math.PI / 2; tape.position.set(-0.3, FLOOR + 0.03, 2.1); g.add(tape);
        K.boxMM(g, -0.9, FLOOR, 1.75, -0.45, FLOOR + 0.3, 2.05, K.lam(0x6b1a14)); // toolbox
        const dome = new THREE.PointLight(0xff8a50, 1.3, 5, 1.2);
        dome.position.set(0, ROOF - 0.15, 1.2);
        g.add(dome);
        K.box(g, 0.25, 0.04, 0.12, K.basic(0xffa060), 0, ROOF - 0.04, 1.2);
        g.userData.dome = dome;
      }

      door.userData.dynamic = true;
      wheels.forEach((w) => { w.userData.dynamic = true; });
      K.mergeStatic(g);

      const van = {
        group: g, door, wheels, spot, glows, beams, tails, tailMat, headMat,
        doorOpen: 0, lights: 0,
        setDoor(v) {
          van.doorOpen = v;
          const out = U.clamp(v * 4, 0, 1);
          door.position.x = out * 0.08;
          door.position.z = U.clamp((v - 0.15) / 0.85, 0, 1) * 1.22;
        },
        setLights(v) {
          van.lights = v;
          spot.intensity = 2.4 * v;
          glows.forEach((s) => { s.material.opacity = 0.95 * v; });
          beams.forEach((b) => { b.material.opacity = 0.11 * v; });
          headMat.color.setHex(v > 0.1 ? 0xfff6dc : 0x8a8778);
        },
        setTail(v) {
          tails.forEach((s) => { s.material.opacity = 0.8 * v; });
          tailMat.color.setRGB(0.25 + 0.75 * v, 0.02, 0.02);
        },
        spin(dist) { wheels.forEach((w) => { w.rotation.x = -dist / 0.36; }); },
      };
      van.setDoor(0);
      van.setLights(0);
      van.setTail(0);
      return van;
    },
  };
})(window.Game);
