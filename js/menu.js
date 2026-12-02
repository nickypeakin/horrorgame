'use strict';
// The 3D scene behind the menus: your Wobbler on a stage, friends bouncing around.
const MenuScene = (() => {
  const V = THREE.Vector3;

  class MenuScene {
    constructor(game) {
      this.game = game;
      const pal = Gfx.PALETTES[0];
      this.scene = new THREE.Scene();
      this.scene.userData.pal = pal;
      this.scene.fog = new THREE.Fog(pal.fog, 40, 200);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9d8cc0, 0.8));
      const sun = new THREE.DirectionalLight(0xffffff, 0.7);
      sun.position.set(-6, 14, 8);
      sun.castShadow = game.settings.quality >= 1;
      sun.shadow.mapSize.set(1024, 1024);
      const e = 12;
      Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 50 });
      sun.shadow.bias = -0.0006;
      this.scene.add(sun);
      Gfx.sky(this.scene, pal);
      Gfx.sea(this.scene, pal, -30);
      Gfx.clouds(this.scene, U.rng(5), 22, new V(0, 0, -40), 140);
      this.world = new Phys.World();
      const ctx = { group: this.scene, cols: [], hazards: [], updaters: [] };
      Kit.cyl(ctx, { x: 0, y: -0.6, z: 0, r: 3.2, h: 1.2, color: 0xffffff, seg: 40 });
      Kit.underside(ctx.cols[0].obj, 3.2, 4, 0xff8fc7);
      const islands = [[-7, -9, 0x8fd3ff], [7, -11, 0xffd86b], [0, -16, 0xa98bff], [-13, -18, 0x8ee39a], [13, -20, 0xff8fc7]];
      for (const [x, z, c] of islands) {
        const m = Kit.cyl(ctx, { x, y: -0.6, z, r: 3.4, h: 1.2, color: c, seg: 32 });
        Kit.underside(m, 3.4, 4, c);
      }
      this.scene.updateMatrixWorld(true);
      for (const c of ctx.cols) this.world.add(c);
      this.player = null;
      this.buildPlayer();
      this.friends = [];
      const r = U.rng(42);
      islands.forEach(([x, z], i) => {
        for (let k = 0; k < 2; k++) {
          const look = Cosmetics.randomLook(r, 800 + i * 150);
          const m = Wobbler.build(look);
          this.scene.add(m.root);
          const b = new Phys.Body();
          b.pos.set(x + (k ? 1.2 : -1.2), 1, z);
          b.facing = r.range(-1, 1);
          this.friends.push({ m, b, c: { mx: 0, mz: 0, jump: false, dive: false }, home: new V(x, 0, z), t: r.range(0, 3), r });
        }
      });
      this.camera = game.camera;
      this.t = 0;
      this.spinT = 0;
    }
    buildPlayer() {
      if (this.player) this.scene.remove(this.player.m.root);
      const p = this.game.profile;
      const m = Wobbler.build({ color: p.color, hat: p.hat, eyes: p.eyes });
      m.root.scale.setScalar(1.5);
      this.scene.add(m.root);
      const b = new Phys.Body();
      b.pos.set(0, 0.55, 0);
      b.facing = 0.35;
      this.player = { m, b, c: { mx: 0, mz: 0, jump: false, dive: false } };
    }
    hop() { this.player.c.jump = true; }
    update(dt) {
      this.t += dt;
      const steps = Math.min(8, Math.ceil(dt / (1 / 120)));
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        for (const f of this.friends) {
          f.t -= h;
          if (f.t < 0) {
            f.t = f.r.range(0.6, 2.4);
            const a = f.r() * Math.PI * 2;
            const tx = f.home.x + Math.cos(a) * 1.6 - f.b.pos.x, tz = f.home.z + Math.sin(a) * 1.6 - f.b.pos.z;
            const l = Math.hypot(tx, tz) || 1;
            f.c.mx = tx / l * 0.5; f.c.mz = tz / l * 0.5;
            if (f.r() < 0.6) f.c.jump = true;
          }
          if (Math.hypot(f.b.pos.x - f.home.x, f.b.pos.z - f.home.z) > 2.1) { f.c.mx *= -1; f.c.mz *= -1; }
          Phys.drive(f.b, f.c, h);
          Phys.stepBody(this.world, f.b, h);
          if (f.b.pos.y < -10) { f.b.pos.set(f.home.x, 2, f.home.z); f.b.vel.set(0, 0, 0); }
        }
        const p = this.player;
        Phys.drive(p.b, p.c, h);
        p.b.pos.x = 0; p.b.pos.z = 0;
        Phys.stepBody(this.world, p.b, h);
      }
      // gentle turn toward the camera with a wiggle
      this.spinT += dt;
      this.player.b.facing = 0.35 + Math.sin(this.spinT * 0.6) * 0.45;
      const t = performance.now() / 1000;
      for (const f of this.friends) { Wobbler.animate(f.m, f.b, dt, t); this.clear(f.b); }
      Wobbler.animate(this.player.m, this.player.b, dt, t);
      this.player.m.root.position.y = (this.player.b.pos.y - 0.5) * 1.5 + 0.75;
      this.clear(this.player.b);
      if (Math.random() < dt * 0.15) this.hop();
      this.placeCamera();
    }
    clear(b) { b.ev.jump = false; b.ev.land = 0; b.ev.bounce = false; b.ev.hit = 0; b.ev.dive = false; b.ev.bump = 0; }
    placeCamera() {
      const aspect = this.game.width / this.game.height;
      const view = this.game.ui ? this.game.ui.menuView : 'menu';
      // keep the character clear of the menu panel on wide screens
      let ox = 0;
      if (aspect > 1.1) ox = view === 'custom' ? -3.3 : -2.6;
      const sway = Math.sin(this.t * 0.25) * 0.4;
      this.camera.position.set(ox + sway, 2.4, 8.2);
      this.camera.lookAt(ox * 0.9 + sway * 0.5, 1.25, 0);
    }
  }
  return { MenuScene };
})();
