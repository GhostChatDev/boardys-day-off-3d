// WebGL2 Fixed 3/4 Camera Renderer — No physics library, no post-processing.
// Renders Shipping Warehouse // Sector 7 3D stage + billboarded magenta-cut fighter sprites,
// heavy smear frame, and contact hit sparks.

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4LookAt(eye, target, up) {
  const zx = eye[0] - target[0];
  const zy = eye[1] - target[1];
  const zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  const z0 = zx / len, z1 = zy / len, z2 = zz / len;

  const xx = up[1] * z2 - up[2] * z1;
  const xy = up[2] * z0 - up[0] * z2;
  const xz = up[0] * z1 - up[1] * z0;
  len = Math.hypot(xx, xy, xz) || 1;
  const x0 = xx / len, x1 = xy / len, x2 = xz / len;

  const y0 = z1 * x2 - z2 * x1;
  const y1 = z2 * x0 - z0 * x2;
  const y2 = z0 * x1 - z1 * x0;

  return new Float32Array([
    x0, y0, z0, 0,
    x1, y1, z1, 0,
    x2, y2, z2, 0,
    -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]),
    -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]),
    -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]),
    1,
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile failed');
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link failed');
  }
  return p;
}

function pushBox(verts, cx, cy, cz, sx, sy, sz, colorHex) {
  const [r, g, b] = hexToRgb(colorHex);
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const faces = [
    // front (+z)
    [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz], 1.0],
    // top (+y)
    [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz], 1.15],
    // left (-x)
    [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz], 0.78],
    // right (+x)
    [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz], 0.86],
  ];
  for (const [p0, p1, p2, p3, shade] of faces) {
    const cr = Math.min(1, r * shade);
    const cg = Math.min(1, g * shade);
    const cb = Math.min(1, b * shade);
    for (const p of [p0, p1, p2, p0, p2, p3]) {
      verts.push(p[0], p[1], p[2], cr, cg, cb, 1.0);
    }
  }
}

export function createWebGL2Renderer(canvas, spriteBank) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl) {
    return createFallback2DRenderer(canvas, spriteBank);
  }

  // 1. Solid 3D Stage Shader
  const stageProg = createProgram(
    gl,
    `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec4 aCol;
    uniform mat4 uVP;
    out vec4 vCol;
    void main() {
      gl_Position = uVP * vec4(aPos, 1.0);
      vCol = aCol;
    }`,
    `#version 300 es
    precision mediump float;
    in vec4 vCol;
    out vec4 outCol;
    void main() { outCol = vCol; }`
  );

  // 2. Billboarded Sprite / Spark / Smear Shader
  const spriteProg = createProgram(
    gl,
    `#version 300 es
    layout(location=0) in vec2 aQuad;
    uniform mat4 uVP;
    uniform vec3 uPos;
    uniform vec2 uSize;
    uniform float uFlip;
    out vec2 vUv;
    void main() {
      vec3 world = vec3(uPos.x + aQuad.x * uSize.x, uPos.y + (aQuad.y + 0.5) * uSize.y, uPos.z);
      gl_Position = uVP * vec4(world, 1.0);
      float u = (aQuad.x + 0.5);
      if (uFlip < 0.0) u = 1.0 - u;
      vUv = vec2(u, 1.0 - (aQuad.y + 0.5));
    }`,
    `#version 300 es
    precision mediump float;
    in vec2 vUv;
    uniform sampler2D uTex;
    uniform vec4 uTint;
    uniform float uFlash;
    out vec4 outCol;
    void main() {
      vec4 tex = texture(uTex, vUv);
      if (tex.a < 0.08) discard;
      vec3 col = mix(tex.rgb * uTint.rgb, vec3(1.0, 0.96, 0.86), uFlash);
      outCol = vec4(col, tex.a * uTint.a);
    }`
  );

  // Build Shipping Warehouse // Sector 7 3D stage geometry
  const stageVerts = [];
  // Concrete floor
  pushBox(stageVerts, 0, -0.25, 0, 18, 0.5, 10, '#2A323B');
  // Painted safety lane lines
  pushBox(stageVerts, 0, 0.01, 0.85, 11.5, 0.02, 0.14, '#7E8C9A');
  pushBox(stageVerts, 0, 0.01, -1.05, 11.5, 0.02, 0.12, '#5F6C7A');
  pushBox(stageVerts, 0, 0.01, 0.0, 0.14, 0.02, 2.0, '#7E8C9A');

  // Rear warehouse steel wall
  pushBox(stageVerts, 0, 3.2, -3.4, 18, 7.2, 0.4, '#131D27');
  // Steel structural pillars
  for (const px of [-6.2, -3.0, 0.0, 3.0, 6.2]) {
    pushBox(stageVerts, px, 3.0, -3.0, 0.42, 6.4, 0.45, '#1B2836');
  }
  // Neon cyan overhead & warehouse framing tubes
  pushBox(stageVerts, -4.4, 4.3, -2.75, 4.2, 0.11, 0.11, '#24E6FF');
  pushBox(stageVerts, 3.8, 3.8, -2.75, 3.6, 0.11, 0.11, '#24E6FF');
  pushBox(stageVerts, 0.0, 5.2, -2.6, 13.0, 0.1, 0.1, '#24E6FF');

  // Left side conveyor belt + stacked shipping shelves & boxes (matches Photo 1)
  pushBox(stageVerts, -4.7, 0.65, -1.75, 4.6, 0.45, 1.15, '#1B3B4B');
  pushBox(stageVerts, -5.6, 1.35, -1.75, 0.85, 0.85, 0.85, '#B77E46');
  pushBox(stageVerts, -4.1, 1.25, -1.75, 0.72, 0.72, 0.72, '#A56D39');
  pushBox(stageVerts, -6.1, 2.8, -2.4, 2.1, 0.12, 1.0, '#26384A');
  pushBox(stageVerts, -6.2, 3.3, -2.4, 0.85, 0.85, 0.85, '#C78E54');

  // Right side heavy wooden & olive shipping crates (matches Photo 1)
  pushBox(stageVerts, 4.8, 0.8, -1.5, 1.6, 1.6, 1.5, '#6B4E35');
  pushBox(stageVerts, 5.9, 1.1, -2.1, 1.7, 2.2, 1.5, '#3E5B47');
  pushBox(stageVerts, 3.7, 0.55, -2.0, 1.05, 1.05, 1.05, '#A9733F');
  pushBox(stageVerts, 4.7, 2.0, -1.7, 0.95, 0.95, 0.95, '#C78E54');

  // Center background low pallet crate
  pushBox(stageVerts, -0.5, 0.5, -2.2, 1.5, 0.95, 0.9, '#7A5434');

  const stageVao = gl.createVertexArray();
  gl.bindVertexArray(stageVao);
  const stageBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, stageBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(stageVerts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 7 * 4, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 7 * 4, 3 * 4);
  const stageVertCount = stageVerts.length / 7;

  // Dynamic quad for shadows & contact sparks
  const quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Dynamic color buffer for ground shadows & hit sparks
  const fxVao = gl.createVertexArray();
  gl.bindVertexArray(fxVao);
  const fxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 7 * 4, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 7 * 4, 3 * 4);

  // Upload all 36 magenta-cut sprites into WebGL2 textures
  const textures = new Map();
  for (const [key, sprCanvas] of spriteBank.sprites.entries()) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprCanvas);
    textures.set(key, tex);
  }

  const uStageVP = gl.getUniformLocation(stageProg, 'uVP');
  const uSpriteVP = gl.getUniformLocation(spriteProg, 'uVP');
  const uSpritePos = gl.getUniformLocation(spriteProg, 'uPos');
  const uSpriteSize = gl.getUniformLocation(spriteProg, 'uSize');
  const uSpriteFlip = gl.getUniformLocation(spriteProg, 'uFlip');
  const uSpriteTint = gl.getUniformLocation(spriteProg, 'uTint');
  const uSpriteFlash = gl.getUniformLocation(spriteProg, 'uFlash');

  function getSpriteKey(fighter) {
    const moveId = fighter.state === 'attack' && fighter.moveId ? fighter.moveId : 'light';
    let frame = 0;
    if (fighter.state === 'attack') {
      frame = Math.max(0, Math.min(3, fighter.moveFrame));
    } else if (fighter.state === 'walk') {
      frame = Math.floor(Math.abs(fighter.x * 3)) % 2 === 0 ? 0 : 3;
    } else if (fighter.state === 'jump') {
      frame = 2;
    } else if (fighter.state === 'hitstun' || fighter.state === 'knockdown' || fighter.state === 'ko') {
      frame = 3;
    }
    return `${fighter.archetype}:${moveId}:${frame}`;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function render(state, reducedMotion = false) {
    resize();
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.055, 0.082, 0.114, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const aspect = canvas.width / Math.max(1, canvas.height);
    const sx = reducedMotion ? 0 : state.shakeX || 0;
    const sy = reducedMotion ? 0 : state.shakeY || 0;

    // Fixed 3/4 camera angled slightly downward from elevated front-right perspective
    const eye = [0.25 + sx, 2.55 + sy, 8.6];
    const target = [sx * 0.4, 1.32 + sy * 0.4, -0.35];
    const proj = mat4Perspective((42 * Math.PI) / 180, aspect, 0.1, 45);
    const view = mat4LookAt(eye, target, [0, 1, 0]);
    const vp = mat4Mul(proj, view);

    // Draw 3D Warehouse Stage
    gl.useProgram(stageProg);
    gl.uniformMatrix4fv(uStageVP, false, vp);
    gl.bindVertexArray(stageVao);
    gl.drawArrays(gl.TRIANGLES, 0, stageVertCount);

    if (state.screen !== 'fight') return;

    const p1 = state.teams[0].fighters[state.teams[0].activeIndex];
    const p2 = state.teams[1].fighters[state.teams[1].activeIndex];
    const fighters = [p1, p2].filter(Boolean);

    // Draw grounded contact shadows & dynamic contact sparks
    const fxVerts = [];
    for (const f of fighters) {
      const sw = 0.72 * Math.max(0.45, 1 - f.y * 0.12);
      const sz = 0.28;
      const x = f.x;
      const y = 0.025;
      fxVerts.push(
        x - sw, y, -sz, 0, 0, 0, 0.45,
        x + sw, y, -sz, 0, 0, 0, 0.45,
        x + sw, y, sz, 0, 0, 0, 0.45,
        x - sw, y, -sz, 0, 0, 0, 0.45,
        x + sw, y, sz, 0, 0, 0, 0.45,
        x - sw, y, sz, 0, 0, 0, 0.45
      );
    }

    // Draw fighters + heavy smear ghost frame
    gl.depthMask(false);
    gl.useProgram(spriteProg);
    gl.uniformMatrix4fv(uSpriteVP, false, vp);
    gl.bindVertexArray(quadVao);

    // Heavy smear ghost frames rendered behind active fighter
    for (const sm of state.smears) {
      const tex = textures.get(`${sm.archetype}:${sm.moveId}:${sm.frame}`);
      if (!tex) continue;
      const alpha = Math.max(0.18, 0.68 * (1 - sm.age / sm.maxAge));
      const [r, g, b] = hexToRgb(sm.color || '#FF7A18');
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform3f(uSpritePos, sm.x - sm.facing * 0.34, sm.y, 0.06);
      gl.uniform2f(uSpriteSize, 3.05, 2.25);
      gl.uniform1f(uSpriteFlip, sm.facing);
      gl.uniform4f(uSpriteTint, r, g, b, alpha);
      gl.uniform1f(uSpriteFlash, 0.25);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    for (const f of fighters) {
      const tex = textures.get(getSpriteKey(f));
      if (!tex) continue;
      const knockedFlat = f.state === 'knockdown' || f.state === 'ko';
      const w = (knockedFlat ? 2.8 : 2.55) * f.squashX;
      const h = (knockedFlat ? 1.15 : 2.55) * f.squashY;
      const tintRgb = f.side === 1 ? [0.95, 0.94, 1.0] : [1.0, 0.99, 0.96];
      const flash = !reducedMotion && f.flashFrames > 0 ? 0.85 : 0.0;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform3f(uSpritePos, f.x, f.y, f.side === 0 ? 0.14 : 0.10);
      gl.uniform2f(uSpriteSize, w, h);
      gl.uniform1f(uSpriteFlip, f.facing);
      gl.uniform4f(uSpriteTint, tintRgb[0], tintRgb[1], tintRgb[2], f.ko ? 0.72 : 1.0);
      gl.uniform1f(uSpriteFlash, flash);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // Contact Hit Sparks (starburst spikes drawn right at contact point!)
    for (const sp of state.sparks) {
      const t = sp.age / sp.maxAge;
      const radius = (sp.kind === 'jab' ? 0.48 : sp.kind === 'fire' ? 0.92 : 1.12) * (0.55 + t * 0.85);
      const alpha = Math.max(0, 1 - t);
      const [r, g, b] =
        sp.kind === 'electric'
          ? hexToRgb('#47C9FF')
          : sp.kind === 'fire'
            ? hexToRgb('#FF7A18')
            : hexToRgb('#FFD84D');
      const spikes = sp.kind === 'jab' ? 6 : 10;
      for (let i = 0; i < spikes; i++) {
        const a0 = (i / spikes) * Math.PI * 2 + sp.angle;
        const a1 = a0 + 0.24;
        const len = i % 2 === 0 ? radius : radius * 0.55;
        const cx = sp.x, cy = sp.y, cz = 0.28;
        const p1x = cx + Math.cos(a0) * len;
        const p1y = cy + Math.sin(a0) * len;
        const p2x = cx + Math.cos(a1) * (len * 0.42);
        const p2y = cy + Math.sin(a1) * (len * 0.42);
        fxVerts.push(
          cx, cy, cz, 1, 1, 0.92, alpha,
          p1x, p1y, cz, r, g, b, alpha,
          p2x, p2y, cz, r, g, b, alpha * 0.65
        );
      }
    }

    if (fxVerts.length > 0) {
      gl.useProgram(stageProg);
      gl.uniformMatrix4fv(uStageVP, false, vp);
      gl.bindVertexArray(fxVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fxVerts), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, fxVerts.length / 7);
    }

    gl.depthMask(true);
  }

  return { mode: 'webgl2', spriteCount: textures.size, render };
}

function createFallback2DRenderer(canvas, spriteBank) {
  const ctx = canvas.getContext('2d');
  return {
    mode: 'canvas2d-fallback',
    spriteCount: spriteBank.count,
    render(state) {
      const w = (canvas.width = canvas.clientWidth || 960);
      const h = (canvas.height = canvas.clientHeight || 540);
      ctx.fillStyle = '#0E151D';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2A323B';
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      if (state.screen !== 'fight') return;
      for (const side of [0, 1]) {
        const f = state.teams[side].fighters[state.teams[side].activeIndex];
        const key = `${f.archetype}:${f.moveId || 'light'}:${f.moveFrame || 0}`;
        const spr = spriteBank.sprites.get(key);
        const px = w * 0.5 + f.x * (w * 0.085);
        const py = h * 0.72 - f.y * (h * 0.12);
        if (spr) {
          ctx.save();
          ctx.translate(px, py - 90);
          ctx.scale(f.facing, 1);
          ctx.drawImage(spr, -64, -64, 128, 128);
          ctx.restore();
        }
      }
    },
  };
}
