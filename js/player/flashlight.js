// The flashlight: find it in the house, press L to switch it on or off. You hold it in your
// right hand (the left one drags the IV stand). The battery runs down while it's on; spare
// batteries refill it. While it's on, the kidnapper can spot you from further away.
(function (G) {
  const U = G.U, K = G.Kit, C = G.Chars;
  const V3 = THREE.Vector3;
  const POLE_R = new V3(0.85, -0.35, 0.45);
  const DRAIN = 100 / 300; // a full battery lasts about five minutes
  const _f = new V3(), _r = new V3(), _t = new V3(), _h = new V3();

  G.Flashlight = {
    create(scene, player, camera) {
      // always in the scene (just dark when off) so switching it on never stalls the game
      const light = new THREE.SpotLight(0xfff0d6, 0, 15, 0.42, 0.6, 1.25);
      scene.add(light); scene.add(light.target);
      const torch = new THREE.Group();
      const dark = K.phong(0x2a2a2c, { shininess: 70 });
      const b = K.cyl(torch, 0.017, 0.015, 0.15, dark, 0, 0, 0.02, 10); b.rotation.x = Math.PI / 2;
      const hd = K.cyl(torch, 0.026, 0.019, 0.045, K.phong(0x6a6e72, { shininess: 90 }), 0, 0, -0.075, 12); hd.rotation.x = Math.PI / 2;
      const lensMat = K.basic(0x302c24);
      const lens = K.cyl(torch, 0.022, 0.022, 0.004, lensMat, 0, 0, -0.099, 12); lens.rotation.x = Math.PI / 2;
      const glow = K.glow(torch, 0xfff0c8, 0.25, 0, 0, -0.11, 0);
      torch.visible = false;
      scene.add(torch);

      const fl = {
        light, torch, have: false, on: false, battery: 100, warned: false,
        reset() { fl.have = false; fl.on = false; fl.battery = 100; fl.warned = false; fl.apply(0); },
        toggle() {
          if (!fl.have) return false;
          if (!fl.on && fl.battery <= 0 && !fl.reload()) { G.FX.message('Dead. I need a battery.', 2.5); G.Audio.click(0.12); return true; }
          fl.on = !fl.on;
          G.Audio.click(0.2);
          return true;
        },
        // swap in a spare battery from the inventory
        reload() {
          if (!G.Inventory.removeOne('battery')) return false;
          fl.battery = 100; fl.warned = false;
          G.Audio.clank(0.08);
          G.FX.message('You twist the flashlight open and drop in a fresh battery.', 3.5);
          return true;
        },
        apply(k) {
          light.intensity = 2.4 * k;
          glow.material.opacity = 0.7 * k;
          lensMat.color.setRGB(0.19 + 0.81 * k, 0.17 + 0.77 * k, 0.14 + 0.65 * k);
        },
        update(dt, t, active) {
          const show = fl.have && fl.on && active && !player.hidden;
          torch.visible = show;
          player.lightOn = show;
          if (!show) { fl.apply(0); return; }
          fl.battery = Math.max(0, fl.battery - DRAIN * dt);
          if (fl.battery < 15 && !fl.warned) { fl.warned = true; G.FX.message('The flashlight is getting dim...', 3); }
          if (fl.battery <= 0) {
            fl.on = false;
            if (fl.reload()) fl.on = true; else G.FX.message('The flashlight flickers and dies. I need another battery.', 4);
            return;
          }
          // weak battery: dimmer, with the odd flicker
          let k = fl.battery < 25 ? 0.45 + fl.battery / 45 : 1;
          if (fl.battery < 15 && !G.Settings.get('reduceFlashing')) k *= 0.8 + 0.2 * (U.noise(t * 1.5) * 0.5 + 0.5);
          fl.apply(k);
          // hold it out in the right hand, pointing where you look
          _f.set(0, 0, -1).applyQuaternion(camera.quaternion);
          _r.set(1, 0, 0).applyQuaternion(camera.quaternion);
          const P = player.body;
          if (!(player.reach > 0)) {
            _t.copy(camera.position).addScaledVector(_f, 0.36).addScaledVector(_r, 0.16); _t.y -= 0.3;
            C.ik(P, 'R', _t, POLE_R, 1);
            P.root.updateMatrixWorld(true);
          }
          P.parts.hdR.getWorldPosition(_h);
          torch.position.copy(_h).addScaledVector(_f, 0.04);
          torch.quaternion.copy(camera.quaternion);
          light.position.copy(torch.position).addScaledVector(_f, 0.1);
          light.target.position.copy(camera.position).addScaledVector(_f, 6);
          light.target.updateMatrixWorld();
        },
      };
      return fl;
    },
  };
})(window.Game);
