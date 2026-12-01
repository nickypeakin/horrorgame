'use strict';
// Helpers for building course pieces that have both a mesh and a collider.
// Every collider mesh is unscaled (sized geometry) so the physics can use its matrix directly.
const Kit = (() => {
  const V = THREE.Vector3;
  const geoCache = new Map();

  function cylGeo(r, h, seg, tile) {
    seg = seg || 28; tile = tile || 4;
    const key = ['c', r, h, seg, tile].join(',');
    let g = geoCache.get(key);
    if (g) return g;
    g = Gfx.share(new THREE.CylinderGeometry(r, r, h, seg));
    // scale UVs so textures tile at world size: groups 0 side, 1 top, 2 bottom
    const uv = g.attributes.uv;
    const sideCount = (seg + 1) * 2;
    for (let i = 0; i < uv.count; i++) {
      if (i < sideCount) uv.setXY(i, uv.getX(i) * (Math.PI * 2 * r) / tile, uv.getY(i) * h / tile);
      else uv.setXY(i, uv.getX(i) * (2 * r) / tile, uv.getY(i) * (2 * r) / tile);
    }
    geoCache.set(key, g);
    return g;
  }
  function sphGeo(r) {
    const key = 's' + r;
    let g = geoCache.get(key);
    if (!g) { g = Gfx.share(new THREE.SphereGeometry(r, 22, 16)); geoCache.set(key, g); }
    return g;
  }

  function addCol(ctx, mesh, o, shape) {
    if (o.noCol) return null;
    const col = new Phys.Collider(Object.assign({
      shape: shape.type, h: shape.h, r: shape.r, hh: shape.hh, obj: mesh, kinematic: !!o.kinematic,
    }, o.phys || {}));
    ctx.cols.push(col);
    mesh.userData.col = col;
    if (col.hazard) ctx.hazards.push({ col, kind: col.hazard, predict: o.predict || null, r: o.dangerR || col.radius });
    return col;
  }

  // Box by centre
  function box(ctx, o) {
    const mesh = new THREE.Mesh(Gfx.boxGeo(o.w, o.h, o.d, o.tile || 4), o.mat || Gfx.platformMats(o.color));
    mesh.position.set(o.x || 0, o.y || 0, o.z || 0);
    if (o.rx) mesh.rotation.x = o.rx;
    if (o.ry) mesh.rotation.y = o.ry;
    if (o.rz) mesh.rotation.z = o.rz;
    mesh.receiveShadow = true;
    mesh.castShadow = o.cast !== false;
    (o.parent || ctx.group).add(mesh);
    addCol(ctx, mesh, o, { type: 'box', h: new V(o.w / 2, o.h / 2, o.d / 2) });
    return mesh;
  }
  // Platform by its top surface height
  function slab(ctx, o) {
    const h = o.h || 1.2;
    return box(ctx, Object.assign({}, o, { h, y: o.top - h / 2 }));
  }
  function cyl(ctx, o) {
    let mat = o.mat;
    if (!mat) {
      const pm = Gfx.platformMats(o.color);
      mat = [pm[0], pm[2], pm[0]];
    }
    const mesh = new THREE.Mesh(cylGeo(o.r, o.h, o.seg, o.tile), mat);
    mesh.position.set(o.x || 0, o.y || 0, o.z || 0);
    mesh.receiveShadow = true;
    mesh.castShadow = o.cast !== false;
    (o.parent || ctx.group).add(mesh);
    addCol(ctx, mesh, o, { type: 'cyl', r: o.colR || o.r, hh: o.h / 2 });
    return mesh;
  }
  function ball(ctx, o) {
    const mesh = new THREE.Mesh(sphGeo(o.r), o.mat || Gfx.toon(o.color));
    mesh.position.set(o.x || 0, o.y || 0, o.z || 0);
    mesh.castShadow = o.cast !== false;
    (o.parent || ctx.group).add(mesh);
    addCol(ctx, mesh, o, { type: 'sphere', r: o.r });
    return mesh;
  }
  // purely visual mesh
  function deco(parent, geo, mat, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (sx != null) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    parent.add(m);
    return m;
  }
  // floating island underside (cone) for small platforms
  function underside(parent, r, depth, color) {
    const g = new THREE.ConeGeometry(r * 0.95, depth, 10);
    const m = new THREE.Mesh(g, Gfx.toon(U.shade(color, -0.45)));
    m.rotation.x = Math.PI;
    m.position.y = -depth / 2 - 0.5;
    parent.add(m);
    return m;
  }

  return { V, box, slab, cyl, ball, deco, underside, cylGeo, sphGeo };
})();
