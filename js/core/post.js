// Screen look: renders the 3D view into a texture, then draws it with a little
// chromatic aberration (colour fringes toward the edges) and an old-film colour grade.
// Turn it off with Settings > Graphics > Lens Effects.
(function (G) {
  const P = { enabled: true, ok: false };
  let rt, quad, qScene, qCam, mat;

  P.init = function (renderer) {
    try {
      const gl2 = renderer.capabilities.isWebGL2;
      rt = new THREE.WebGLRenderTarget(4, 4, { samples: gl2 ? 2 : 0 });
      mat = new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: rt.texture }, amount: { value: 0.012 }, exposure: { value: 1 },
          tint: { value: new THREE.Vector3(1.03, 1.0, 0.92) }, lift: { value: 0.014 }, sat: { value: 0.82 },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform float amount; uniform float exposure; uniform vec3 tint; uniform float lift; uniform float sat;',
          'varying vec2 vUv;',
          'void main(){',
          '  vec2 c = vUv - 0.5; float d = dot(c, c);',
          '  vec2 off = c * d * amount * 4.0;',
          '  float r = texture2D(tDiffuse, vUv + off).r;',
          '  float g = texture2D(tDiffuse, vUv).g;',
          '  float b = texture2D(tDiffuse, vUv - off).b;',
          '  vec3 col = vec3(r, g, b) * exposure;',
          '  float l = dot(col, vec3(0.299, 0.587, 0.114));',
          '  col = mix(vec3(l), col, sat) * tint + lift * (1.0 - l);',
          '  gl_FragColor = vec4(col, 1.0);',
          '}',
        ].join('\n'),
        depthTest: false, depthWrite: false,
      });
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      quad.frustumCulled = false;
      qScene = new THREE.Scene(); qScene.add(quad);
      qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      P.ok = true;
    } catch (e) { P.ok = false; }
  };

  P.resize = function (renderer) {
    if (!P.ok) return;
    const s = new THREE.Vector2();
    renderer.getDrawingBufferSize(s);
    rt.setSize(Math.max(4, s.x), Math.max(4, s.y));
  };

  P.render = function (renderer, scene, camera) {
    const on = P.ok && G.Settings.get('lensEffects');
    if (!on) { renderer.render(scene, camera); return; }
    mat.uniforms.exposure.value = G.Settings.get('brightness');
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(qScene, qCam);
  };

  G.Post = P;
})(window.Game);
