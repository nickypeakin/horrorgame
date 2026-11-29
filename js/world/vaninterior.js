// Act 2 set: inside the back of the van (seen through the bag over your head).
(function (G) {
  const K = G.Kit;

  G.VanInterior = {
    build() {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x020203);
      scene.add(new THREE.HemisphereLight(0x5a4a3a, 0x0a0806, 0.6));
      const van = G.Van.create({ interior: true });
      scene.add(van.group);
      // light from passing street lamps sweeps through the windshield
      const passing = new THREE.PointLight(0xffaa55, 0, 7, 1.5);
      passing.position.set(0, 1.7, -2.5);
      scene.add(passing);
      return {
        scene, van, passing,
        passT: 0, passOn: true,
        update(dt, t) {
          if (this.passOn) {
            this.passT += dt;
            const cycle = 2.6;
            const p = (this.passT % cycle) / cycle;
            passing.position.z = -3 + p * 7;
            passing.intensity = Math.max(0, Math.sin(p * Math.PI)) * 2.6;
          } else passing.intensity = 0;
        },
      };
    },
  };
})(window.Game);
