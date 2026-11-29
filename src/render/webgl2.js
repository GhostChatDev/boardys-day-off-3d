// Raw WebGL2 Fixed 3/4 Camera Renderer — Shipping Warehouse // Sector 7
// No physics library, no post-processing passes. Renders 3D warehouse geometry + magenta-cut fighter billboards + sparks.

import { getSpriteCell } from './sprites.js';

const COLOR_VS = `#version 300 es
precision highp float;
in vec3 aPos;
in vec4 aColor;
uniform mat4 uVP;
out vec4 vColor;
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
  vColor = aColor;
}`;

const COLOR_FS = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
  outColor = vColor;
}`;

const SPRITE_VS = `#version 300 es
precision highp float;
in vec3 aPos;
in vec2 aUv;
uniform mat4 uVP;
out vec2 vUv;
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
  vUv = aUv;
}`;

const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec3 uTint;
uniform float uFlash;
uniform float uAlpha;
out vec4 outColor;
void main() {
  vec4 c = texture(uTex, vUv);
  if (c.a < 0.1) discard;
  vec3 col = mix(c.rgb, c.rgb * uTint, 0.36);
  col = mix(col, vec3(1.0, 0.98, 0.92), uFlash);
  outColor = vec4(col, c.a * uAlpha);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile failed');
  }
  return s;
}

function link(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link failed');
  }
  return p;
}

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, (2 * far * near) * nf, 0,
  ]);
}

function lookAt(eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function hexToRgb(hex) {
  const v = parseInt((hex || '#ffffff').replace('#', ''), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

function pushQuad(arr, p0, p1, p2, p3, col) {
  const [r, g, b, a = 1] = col;
  const pts = [p0, p1, p2, p0, p2, p3];
  for (let i = 0; i < pts.length; i++) {
    arr.push(pts[i][0], pts[i][1], pts[i][2], r, g, b, a);
  }
}

function pushBox(arr, cx, cy, cz, w, h, d, topC, frontC, sideC) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = cy - h / 2, y1 = cy + h / 2;
  const z0 = cz - d / 2, z1 = cz + d / 2;
  pushQuad(arr, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], frontC);
  pushQuad(arr, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], topC);
  pushQuad(arr, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sideC);
  pushQuad(arr, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], sideC);
}

function buildWarehouseGeometry() {
  const v = [];
  // Concrete warehouse floor & aisle lane stripes (Photo 1)
  pushQuad(v, [-9, 0, 4], [9, 0, 4], [9, 0, -9], [-9, 0, -9], [0.22, 0.27, 0.33, 1]);
  pushQuad(v, [-8.5, 0.005, 1.3], [8.5, 0.005, 1.3], [8.5, 0.005, 1.5], [-8.5, 0.005, 1.5], [0.76, 0.78, 0.80, 0.7]);
  pushQuad(v, [-0.12, 0.005, 3.5], [0.12, 0.005, 3.5], [0.12, 0.005, -5.5], [-0.12, 0.005, -5.5], [0.74, 0.75, 0.77, 0.55]);

  // Back wall & dark warehouse steel roof bay
  pushQuad(v, [-10, 0, -6.5], [10, 0, -6.5], [10, 7.2, -6.5], [-10, 7.2, -6.5], [0.06, 0.10, 0.16, 1]);
  // Sector 7 loading bay portal arch in center-right
  pushBox(v, 1.2, 2.2, -6.1, 4.8, 4.4, 0.4, [0.10, 0.16, 0.24, 1], [0.04, 0.08, 0.13, 1], [0.08, 0.13, 0.2, 1]);
  // Cyan neon strips & "SHIPPING WAREHOUSE // SECTOR 7" illuminated sign frame
  pushQuad(v, [-8.2, 4.7, -6.2], [-3.2, 4.7, -6.2], [-3.2, 4.86, -6.2], [-8.2, 4.86, -6.2], [0.16, 0.90, 1.0, 0.95]);
  pushQuad(v, [0.4, 3.65, -5.8], [4.9, 3.65, -5.8], [4.9, 4.65, -5.8], [0.4, 4.65, -5.8], [0.05, 0.24, 0.34, 0.95]);
  pushQuad(v, [0.4, 4.6, -5.78], [4.9, 4.6, -5.78], [4.9, 4.68, -5.78], [0.4, 4.68, -5.78], [0.22, 0.92, 1.0, 1]);
  pushQuad(v, [0.4, 3.62, -5.78], [4.9, 3.62, -5.78], [4.9, 3.70, -5.78], [0.4, 3.70, -5.78], [0.22, 0.92, 1.0, 1]);

  // Left conveyor belt & scanner machine (Photo 1 left side)
  pushBox(v, -4.6, 0.55, -2.5, 4.2, 0.55, 1.2, [0.18, 0.25, 0.33, 1], [0.12, 0.17, 0.24, 1], [0.09, 0.13, 0.19, 1]);
  pushBox(v, -4.8, 1.75, -4.4, 1.6, 3.5, 1.2, [0.14, 0.21, 0.30, 1], [0.10, 0.16, 0.25, 1], [0.08, 0.12, 0.19, 1]);
  pushQuad(v, [-5.3, 2.2, -3.78], [-4.3, 2.2, -3.78], [-4.3, 2.8, -3.78], [-5.3, 2.8, -3.78], [0.18, 0.85, 0.98, 0.9]);

  // Cardboard shipping crates stacked left & right
  const cratePositions = [
    [-5.2, 1.15, -2.5, 0.72, 0.65, 0.72],
    [-3.6, 1.1, -2.5, 0.62, 0.55, 0.62],
    [-6.2, 0.55, -0.8, 0.95, 1.1, 0.95],
    [4.4, 0.52, -1.6, 1.05, 1.04, 1.05],
    [5.6, 0.7, -1.4, 1.25, 1.4, 1.25],
    [5.6, 1.9, -1.4, 0.95, 1.0, 0.95],
    [-0.5, 0.42, -3.6, 1.45, 0.84, 0.9],
  ];
  for (const [x, y, z, w, h, d] of cratePositions) {
    pushBox(v, x, y, z, w, h, d, [0.66, 0.48, 0.29, 1], [0.54, 0.37, 0.21, 1], [0.42, 0.28, 0.16, 1]);
  }

  // Steel shelf racks (left & right orange-blue shelving beams)
  for (const sx of [-6.4, 6.6]) {
    pushBox(v, sx, 2.3, -4.8, 0.16, 4.6, 0.16, [0.76, 0.38, 0.14, 1], [0.76, 0.38, 0.14, 1], [0.56, 0.26, 0.1, 1]);
    for (const sy of [1.4, 2.7, 3.9]) {
      pushBox(v, sx + (sx < 0 ? 1.1 : -1.1), sy, -4.8, 2.2, 0.12, 1.0, [0.78, 0.40, 0.14, 1], [0.68, 0.32, 0.12, 1], [0.5, 0.24, 0.08, 1]);
    }
  }
  return new Float32Array(v);
}

export function createWebGL2Renderer(canvas, atlas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const colorProg = link(gl, COLOR_VS, COLOR_FS);
  const spriteProg = link(gl, SPRITE_VS, SPRITE_FS);

  // Static warehouse buffer
  const staticVerts = buildWarehouseGeometry();
  const staticVao = gl.createVertexArray();
  const staticVbo = gl.createBuffer();
  gl.bindVertexArray(staticVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, staticVbo);
  gl.bufferData(gl.ARRAY_BUFFER, staticVerts, gl.STATIC_DRAW);
  const cPosLoc = gl.getAttribLocation(colorProg, 'aPos');
  const cColLoc = gl.getAttribLocation(colorProg, 'aColor');
  gl.enableVertexAttribArray(cPosLoc);
  gl.vertexAttribPointer(cPosLoc, 3, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(cColLoc);
  gl.vertexAttribPointer(cColLoc, 4, gl.FLOAT, false, 28, 12);

  // Dynamic color buffer for shadows, hit sparks, smears
  const dynVao = gl.createVertexArray();
  const dynVbo = gl.createBuffer();
  gl.bindVertexArray(dynVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, dynVbo);
  gl.enableVertexAttribArray(cPosLoc);
  gl.vertexAttribPointer(cPosLoc, 3, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(cColLoc);
  gl.vertexAttribPointer(cColLoc, 4, gl.FLOAT, false, 28, 12);

  // Sprite billboard VAO
  const sprVao = gl.createVertexArray();
  const sprVbo = gl.createBuffer();
  gl.bindVertexArray(sprVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, sprVbo);
  const sPosLoc = gl.getAttribLocation(spriteProg, 'aPos');
  const sUvLoc = gl.getAttribLocation(spriteProg, 'aUv');
  gl.enableVertexAttribArray(sPosLoc);
  gl.vertexAttribPointer(sPosLoc, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(sUvLoc);
  gl.vertexAttribPointer(sUvLoc, 2, gl.FLOAT, false, 20, 12);

  // Upload magenta-cut 36-sprite atlas texture
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);

  const cVpLoc = gl.getUniformLocation(colorProg, 'uVP');
  const sVpLoc = gl.getUniformLocation(spriteProg, 'uVP');
  const sTexLoc = gl.getUniformLocation(spriteProg, 'uTex');
  const sTintLoc = gl.getUniformLocation(spriteProg, 'uTint');
  const sFlashLoc = gl.getUniformLocation(spriteProg, 'uFlash');
  const sAlphaLoc = gl.getUniformLocation(spriteProg, 'uAlpha');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(200, Math.floor(canvas.clientHeight * dpr));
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
    gl.clearColor(0.04, 0.06, 0.11, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const aspect = canvas.width / Math.max(1, canvas.height);
    const sx = reducedMotion ? 0 : state.shakeX;
    const sy = reducedMotion ? 0 : state.shakeY;

    // Fixed 3/4 camera angled slightly downward onto the warehouse floor
    const proj = perspective(0.68, aspect, 0.1, 45);
    const view = lookAt([sx * 1.4, 2.55 + sy * 1.4, 7.6], [sx * 0.4, 1.25 + sy * 0.4, -0.5], [0, 1, 0]);
    const vp = mulMat4(proj, view);

    // 1. Draw static Shipping Warehouse Sector 7 environment
    gl.useProgram(colorProg);
    gl.uniformMatrix4fv(cVpLoc, false, vp);
    gl.bindVertexArray(staticVao);
    gl.drawArrays(gl.TRIANGLES, 0, staticVerts.length / 7);

    // 2. Build dynamic floor shadows, heavy smear arcs, and contact hit sparks
    const dyn = [];
    const activeFighters = [
      state.teams[0].fighters[state.teams[0].activeIndex],
      state.teams[1].fighters[state.teams[1].activeIndex],
    ];

    for (const f of activeFighters) {
      const r = f.state === 'knockdown' || f.ko ? 0.95 : 0.65;
      pushQuad(dyn, [f.x - r, 0.015, 0.35], [f.x + r, 0.015, 0.35], [f.x + r, 0.015, -0.35], [f.x - r, 0.015, -0.35], [0.02, 0.03, 0.05, 0.52]);
    }

    // Heavy / Special smear trails
    for (const sm of state.smears) {
      const a = 1 - sm.age / sm.maxAge;
      const col = hexToRgb(sm.color);
      const x0 = sm.x - sm.facing * 0.7;
      const x1 = sm.x + sm.facing * 0.95;
      pushQuad(dyn, [x0, sm.y - 0.38, 0.12], [x1, sm.y - 0.16, 0.12], [x1, sm.y + 0.38, 0.12], [x0, sm.y + 0.12, 0.12], [col[0], col[1], col[2], a * 0.78]);
    }

    // Contact-point hit sparks (fire bursts & electric jagged rays)
    for (const sp of state.sparks) {
      const t = sp.age / sp.maxAge;
      const scale = (0.35 + t * 0.85) * (sp.kind === 'jab' ? 0.65 : 1.18);
      const a = Math.max(0, 1 - t);
      const c1 = sp.kind === 'electric' ? [0.30, 0.86, 1.0, a] : sp.kind === 'fire' ? [1.0, 0.48, 0.09, a] : [1.0, 0.92, 0.45, a];
      const c2 = [1.0, 0.98, 0.88, a];
      const rays = sp.kind === 'jab' ? 4 : 6;
      for (let i = 0; i < rays; i++) {
        const ang = sp.angle + (i / rays) * Math.PI * 2;
        const dx = Math.cos(ang) * scale;
        const dy = Math.sin(ang) * scale;
        const px = -Math.sin(ang) * 0.11 * (1 - t * 0.5);
        const py = Math.cos(ang) * 0.11 * (1 - t * 0.5);
        pushQuad(dyn,
          [sp.x - px, sp.y - py, 0.25],
          [sp.x + dx, sp.y + dy, 0.25],
          [sp.x + px, sp.y + py, 0.25],
          [sp.x - dx * 0.2, sp.y - dy * 0.2, 0.25],
          i % 2 === 0 ? c1 : c2
        );
      }
    }

    if (dyn.length > 0) {
      gl.depthMask(false);
      gl.bindVertexArray(dynVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, dynVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dyn), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, dyn.length / 7);
      gl.depthMask(true);
    }

    // 3. Draw active fighters as magenta-cut WebGL2 billboards
    gl.useProgram(spriteProg);
    gl.uniformMatrix4fv(sVpLoc, false, vp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(sTexLoc, 0);
    gl.bindVertexArray(sprVao);
    gl.depthMask(false);

    for (let i = 0; i < activeFighters.length; i++) {
      const f = activeFighters[i];
      const moveId = f.state === 'attack' && f.moveId ? f.moveId : 'light';
      const frameIdx = f.state === 'attack' ? f.moveFrame : f.state === 'knockdown' || f.ko ? 3 : 0;
      const cell = getSpriteCell(f.archetype, moveId, frameIdx);

      const u0 = cell.col / atlas.cols;
      const u1 = (cell.col + 1) / atlas.cols;
      const v0 = cell.row / atlas.rows;
      const v1 = (cell.row + 1) / atlas.rows;
      const leftU = f.facing >= 0 ? u0 : u1;
      const rightU = f.facing >= 0 ? u1 : u0;

      const bob = f.state === 'walk' ? Math.abs(Math.sin(state.frameCount * 0.25)) * 0.08 : 0;
      const knocked = f.state === 'knockdown' || f.ko;
      const hw = (knocked ? 1.35 : 1.08) * f.squashX;
      const hh = (knocked ? 0.85 : 2.15) * f.squashY;
      const y0 = f.y + bob;
      const y1 = y0 + hh;
      const z = i === 0 ? 0.05 : 0.02;

      const quad = new Float32Array([
        f.x - hw, y0, z, leftU, v1,
        f.x + hw, y0, z, rightU, v1,
        f.x + hw, y1, z, rightU, v0,
        f.x - hw, y0, z, leftU, v1,
        f.x + hw, y1, z, rightU, v0,
        f.x - hw, y1, z, leftU, v0,
      ]);

      const tint = hexToRgb(f.palette.box);
      gl.uniform3f(sTintLoc, tint[0], tint[1], tint[2]);
      gl.uniform1f(sFlashLoc, reducedMotion ? 0 : f.flashFrames > 0 ? 0.72 : 0);
      gl.uniform1f(sAlphaLoc, f.ko ? 0.65 : 1.0);
      gl.bindBuffer(gl.ARRAY_BUFFER, sprVbo);
      gl.bufferData(gl.ARRAY_BUFFER, quad, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.depthMask(true);
  }

  return { render, resize, isWebGL2: true };
}
