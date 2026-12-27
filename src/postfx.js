/* Ultra-lightweight custom 1-pass WebGL post-processing: soft bloom, ACES filmic contrast, lens vignette & micro-grain. */
window.ShiokazePostFX = (() => {
  function create(renderer) {
    let rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat
    });
    const fsScene = new THREE.Scene();
    const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tDiffuse: { value: rt.texture },
        uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uTime: { value: 0 },
        uBloomStrength: { value: 0.25 },
        uWarmth: { value: 0.04 },
        uExposure: { value: 1.05 }
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime;
        uniform float uBloomStrength; uniform float uWarmth; uniform float uExposure;
        varying vec2 vUv;
        vec3 sampleBloom(vec2 uv) {
          vec2 t = 2.6 / uRes; vec3 a = vec3(0.0);
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
            vec3 c = texture2D(tDiffuse, uv + vec2(float(x), float(y)) * t * 1.8).rgb;
            float b = smoothstep(0.68, 1.15, dot(c, vec3(0.299, 0.587, 0.114)));
            a += c * b * ((x == 0 && y == 0) ? 0.24 : 0.095);
          }
          return a;
        }
        vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        float grain(vec2 uv, float t) { return fract(sin(dot(uv + fract(t * 0.13), vec2(12.9898, 78.233))) * 43758.5453) - 0.5; }
        void main() {
          vec2 d = vUv - 0.5; float r2 = dot(d, d);
          vec2 ca = d * r2 * 0.004;
          vec3 col = vec3(texture2D(tDiffuse, vUv + ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - ca).b);
          col += sampleBloom(vUv) * uBloomStrength;
          col *= uExposure;
          col = mix(col * vec3(0.96, 0.98, 1.04), col * vec3(1.04 + uWarmth, 1.01, 0.96 - uWarmth * 0.5), smoothstep(0.25, 0.85, dot(col, vec3(0.3, 0.59, 0.11))));
          col = mix(col, aces(col * 1.16), 0.5);
          col *= mix(0.86, 1.0, smoothstep(0.92, 0.24, r2));
          col += grain(vUv, uTime) * 0.01;
          gl_FragColor = vec4(clamp(pow(max(col, 0.0), vec3(0.95)), 0.0, 1.0), 1.0);
        }`
    });
    fsScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    return {
      resize(w, h, pr) {
        const rw = Math.max(1, Math.floor(w * pr)), rh = Math.max(1, Math.floor(h * pr));
        rt.setSize(rw, rh); mat.uniforms.uRes.value.set(rw, rh);
      },
      setMood(m) {
        if (m === 'sunset') { mat.uniforms.uBloomStrength.value = 0.34; mat.uniforms.uWarmth.value = 0.09; mat.uniforms.uExposure.value = 1.07; }
        else if (m === 'twilight') { mat.uniforms.uBloomStrength.value = 0.42; mat.uniforms.uWarmth.value = -0.04; mat.uniforms.uExposure.value = 1.04; }
        else if (m === 'morning') { mat.uniforms.uBloomStrength.value = 0.22; mat.uniforms.uWarmth.value = 0.02; mat.uniforms.uExposure.value = 1.09; }
        else { mat.uniforms.uBloomStrength.value = 0.25; mat.uniforms.uWarmth.value = 0.04; mat.uniforms.uExposure.value = 1.05; }
      },
      render(scene, camera, t, enabled) {
        if (!enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
        mat.uniforms.uTime.value = t;
        renderer.setRenderTarget(rt); renderer.render(scene, camera);
        renderer.setRenderTarget(null); renderer.render(fsScene, fsCam);
      }
    };
  }
  return { create };
})();
