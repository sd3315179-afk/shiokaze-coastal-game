/* Ultra-lightweight custom 1-pass WebGL post-processing: crisp 5-tap cross bloom, ACES filmic contrast, vignette & mediump-safe micro-grain. */
window.ShiokazePostFX = (() => {
  function createRenderTarget(w, h) {
    try {
      const target = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true,
        stencilBuffer: false,
        generateMipmaps: false
      });
      return target && target.texture ? target : null;
    } catch (_) {
      return null;
    }
  }

  function create(renderer) {
    let targetW = Math.max(1, Math.floor(window.innerWidth || 1));
    let targetH = Math.max(1, Math.floor(window.innerHeight || 1));
    let currentMood = 'afternoon';
    let rt = null;
    let rtFailed = false;
    let fsScene = null;
    let fsCam = null;
    let mat = null;

    function disableFallback() {
      rtFailed = true;
      if (rt) {
        try { rt.dispose(); } catch (_) {}
        rt = null;
      }
      if (mat) {
        try { mat.dispose(); } catch (_) {}
        mat = null;
      }
    }

    function applyMoodUniforms(m) {
      if (!mat) return;
      if (m === 'sunset') { mat.uniforms.uBloomStrength.value = 0.44; mat.uniforms.uWarmth.value = 0.14; mat.uniforms.uExposure.value = 1.09; }
      else if (m === 'twilight') { mat.uniforms.uBloomStrength.value = 0.52; mat.uniforms.uWarmth.value = -0.05; mat.uniforms.uExposure.value = 1.06; }
      else if (m === 'morning') { mat.uniforms.uBloomStrength.value = 0.28; mat.uniforms.uWarmth.value = 0.04; mat.uniforms.uExposure.value = 1.08; }
      else { mat.uniforms.uBloomStrength.value = 0.30; mat.uniforms.uWarmth.value = 0.05; mat.uniforms.uExposure.value = 1.06; }
    }

    function ensureInit() {
      if (rtFailed) return false;
      if (rt && mat && fsScene && fsCam) return true;
      rt = createRenderTarget(targetW, targetH);
      if (!rt) {
        rtFailed = true;
        return false;
      }
      try {
        fsScene = new THREE.Scene();
        fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        mat = new THREE.ShaderMaterial({
          precision: 'mediump',
          depthTest: false,
          depthWrite: false,
          uniforms: {
            tDiffuse: { value: rt.texture },
            uRes: { value: new THREE.Vector2(targetW, targetH) },
            uTime: { value: 0 },
            uBloomStrength: { value: 0.25 },
            uWarmth: { value: 0.04 },
            uExposure: { value: 1.05 }
          },
          vertexShader: [
            'precision mediump float;',
            'varying vec2 vUv;',
            'void main() {',
            '  vUv = uv;',
            '  gl_Position = vec4(position.xy, 0.0, 1.0);',
            '}'
          ].join('\n'),
          fragmentShader: `
            precision mediump float;
            uniform sampler2D tDiffuse;
            uniform vec2 uRes;
            uniform float uTime;
            uniform float uBloomStrength;
            uniform float uWarmth;
            uniform float uExposure;
            varying vec2 vUv;

            const vec3 LUMA = vec3(0.299, 0.587, 0.114);

            vec3 bloomTap(vec2 uv) {
              vec3 c = max(texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb, 0.0);
              float b = smoothstep(0.68, 1.15, dot(c, LUMA));
              return c * b;
            }

            // Crisp 5-tap cross bloom (reuses already-sampled center color)
            vec3 sampleBloom(vec2 uv, vec3 c0, vec2 texel) {
              vec2 off = texel * 4.2;
              vec3 safeC0 = max(c0, 0.0);
              float b0 = smoothstep(0.68, 1.15, dot(safeC0, LUMA));
              vec3 acc = safeC0 * b0 * 0.36;
              acc += bloomTap(uv + vec2( off.x, 0.0)) * 0.16;
              acc += bloomTap(uv + vec2(-off.x, 0.0)) * 0.16;
              acc += bloomTap(uv + vec2(0.0,  off.y)) * 0.16;
              acc += bloomTap(uv + vec2(0.0, -off.y)) * 0.16;
              return acc;
            }

            vec3 aces(vec3 x) {
              vec3 c = clamp(x, 0.0, 8.0);
              return clamp((c * (2.51 * c + 0.03)) / max(c * (2.43 * c + 0.59) + 0.14, vec3(0.001)), 0.0, 1.0);
            }

            // mediump-safe hash (avoids sin() and 43758.5453 overflow on mobile GPUs)
            float grain(vec2 uv, float t) {
              vec2 p = fract(uv * vec2(123.34, 456.21) + fract(t * 0.13));
              p += dot(p, p + 45.32);
              return fract(p.x * p.y) - 0.5;
            }

            void main() {
              vec2 texel = 1.0 / max(uRes, vec2(1.0));
              vec2 d = vUv - 0.5;
              float r2 = dot(d, d);
              vec2 ca = d * r2 * 0.004;

              vec3 centerSample = texture2D(tDiffuse, vUv).rgb;
              vec3 col = vec3(
                texture2D(tDiffuse, clamp(vUv + ca, 0.001, 0.999)).r,
                centerSample.g,
                texture2D(tDiffuse, clamp(vUv - ca, 0.001, 0.999)).b
              );

              col += sampleBloom(vUv, centerSample, texel) * uBloomStrength;
              col *= uExposure;

              float luma = dot(max(col, 0.0), LUMA);
              // GTA 6 signature teal-indigo shadow / warm coral-amber highlight split-tone
              vec3 shadowTint = mix(vec3(0.90, 0.96, 1.08), vec3(0.95, 0.90, 1.06), max(0.0, uWarmth * 3.0));
              vec3 hiTint = vec3(1.06 + uWarmth * 0.9, 1.00 - uWarmth * 0.1, 0.94 - uWarmth * 0.55);
              col = mix(col * shadowTint, col * hiTint, smoothstep(0.20, 0.82, luma));

              // Rich ACES filmic tone curve + crisp micro-contrast
              col = mix(clamp(col, 0.0, 1.0), aces(col * 1.24), 0.72);
              float satL = dot(col, LUMA);
              col = mix(vec3(satL), col, 1.12);
              col *= mix(0.84, 1.0, smoothstep(0.90, 0.22, r2));
              col += grain(vUv, uTime) * 0.008;

              // Guard pow() base >= 1e-4 to prevent log2(0.0) NaN on Adreno/Mali GPUs
              vec3 safeCol = clamp(col, 0.0001, 1.0);
              gl_FragColor = vec4(clamp(pow(safeCol, vec3(0.94)), 0.0, 1.0), 1.0);
            }`
        });
        fsScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
        applyMoodUniforms(currentMood);
        return true;
      } catch (_) {
        disableFallback();
        return false;
      }
    }

    return {
      resize(w, h, pr) {
        const scale = (typeof pr === 'number' && isFinite(pr) && pr > 0) ? pr : 1;
        targetW = Math.max(1, Math.floor((Number(w) || 1) * scale));
        targetH = Math.max(1, Math.floor((Number(h) || 1) * scale));
        if (rtFailed || !rt || !mat) return;
        try {
          rt.setSize(targetW, targetH);
          mat.uniforms.uRes.value.set(targetW, targetH);
        } catch (_) {
          disableFallback();
        }
      },
      setMood(m) {
        currentMood = m || 'afternoon';
        applyMoodUniforms(currentMood);
      },
      render(scene, camera, t, enabled) {
        if (!enabled || !ensureInit()) {
          renderer.setRenderTarget(null);
          renderer.render(scene, camera);
          return;
        }
        mat.uniforms.uTime.value = (typeof t === 'number' && isFinite(t)) ? (t % 3600) : 0;
        try {
          renderer.setRenderTarget(rt);
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          renderer.render(fsScene, fsCam);
        } catch (_) {
          disableFallback();
          renderer.setRenderTarget(null);
          renderer.render(scene, camera);
        }
      }
    };
  }
  return { create };
})();
