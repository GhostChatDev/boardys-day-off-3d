// 36-sprite atlas generator: 3 archetypes x 3 moves x 4 frames = 36 sprites total.
// Every sprite is drawn on pure magenta (#FF00FF) and cut to alpha=0 in code via getImageData.

export const ATLAS_COLS = 12; // 3 moves x 4 frames per row
export const ATLAS_ROWS = 3;  // 3 archetypes: shoto, striker, heavy
export const CELL_W = 128;
export const CELL_H = 128;
export const SPRITE_COUNT = ATLAS_COLS * ATLAS_ROWS; // 36 strictly

const ARCHETYPES = ['shoto', 'striker', 'heavy'];
const MOVES = ['light', 'heavy', 'special'];

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function drawLimb(ctx, x1, y1, x2, y2, width, color) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = width + 5;
  ctx.strokeStyle = '#11161F';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawBoxHead(ctx, cx, cy, arch, tilt) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  const w = arch === 'heavy' ? 36 : 30;
  const h = arch === 'heavy' ? 32 : 28;
  // Base neutral cardboard/steel tone (tinted per fighter in WebGL2 shader)
  ctx.fillStyle = arch === 'heavy' ? '#B9C4D0' : arch === 'striker' ? '#DFB382' : '#D49E66';
  ctx.strokeStyle = '#11161F';
  ctx.lineWidth = 3.2;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 3);

  // Side flap & shading for 3/4 cardboard depth
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-w / 2 + 2, -h / 2 + 2, 7, h - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(-w / 2 + 10, -h / 2 + 2, w - 12, 5);

  // Iconic minimal face markings (original box-head variants)
  ctx.strokeStyle = '#14181F';
  ctx.fillStyle = '#14181F';
  if (arch === 'shoto') {
    // Determined arcade box visor & angled brow
    ctx.fillRect(-4, -5, 4, 4);
    ctx.fillRect(6, -5, 4, 4);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, 5);
    ctx.quadraticCurveTo(3, 9, 10, 4);
    ctx.stroke();
  } else if (arch === 'striker') {
    // Glowing courier visor slit + caution stripe band
    ctx.fillStyle = '#222A38';
    ctx.fillRect(-7, -7, 20, 9);
    ctx.fillStyle = '#FFF078';
    ctx.fillRect(-4, -4, 14, 3);
    ctx.fillStyle = '#14181F';
    ctx.fillRect(-w / 2 + 2, h / 2 - 6, w - 4, 3);
  } else {
    // Heavy cargo grate helmet (Photo 2 dockworker silhouette)
    ctx.fillStyle = '#1E2530';
    ctx.fillRect(-6, -7, 20, 14);
    ctx.fillStyle = '#FFD65A';
    for (let i = -3; i <= 9; i += 4) {
      ctx.fillRect(i, -4, 2.2, 8);
    }
  }
  ctx.restore();
}

function getPose(arch, move, frame) {
  // Returns joint offsets relative to cell center (64, 98) facing RIGHT.
  const base = {
    bodyX: 60, bodyY: 66, lean: 0.08, headTilt: 0.03,
    lFootX: 46, lFootY: 114, rFootX: 76, rFootY: 114,
    bHandX: 48, bHandY: 64, fHandX: 80, fHandY: 60,
    aura: null, kickHigh: false,
  };

  if (move === 'light') {
    if (frame === 0) return { ...base, lean: 0.06, fHandX: 78, fHandY: 60 };
    if (frame === 1) {
      if (arch === 'striker') {
        return { ...base, bodyX: 64, lean: -0.18, lFootX: 54, lFootY: 114, rFootX: 112, rFootY: 74, fHandX: 82, fHandY: 68, kickHigh: true, aura: 'spark' };
      }
      return { ...base, bodyX: 66, lean: 0.22, fHandX: 110, fHandY: 56, bHandX: 46, bHandY: 68, aura: 'jab' };
    }
    if (frame === 2) return { ...base, bodyX: 63, lean: 0.14, fHandX: 98, fHandY: 59 };
    return { ...base, bodyX: 58, lean: 0.04, fHandX: 74, fHandY: 63 };
  }

  if (move === 'heavy') {
    if (frame === 0) return { ...base, bodyX: 52, bodyY: 70, lean: -0.22, fHandX: 44, fHandY: 64, bHandX: 38, bHandY: 72 };
    if (frame === 1) {
      if (arch === 'striker') {
        return { ...base, bodyX: 64, bodyY: 72, lean: -0.25, lFootX: 54, lFootY: 114, rFootX: 118, rFootY: 64, fHandX: 78, fHandY: 66, kickHigh: true, aura: 'fire' };
      }
      return { ...base, bodyX: 70, bodyY: 62, lean: 0.34, lFootX: 40, lFootY: 114, rFootX: 82, rFootY: 108, fHandX: 118, fHandY: 52, bHandX: 48, bHandY: 74, aura: 'fire' };
    }
    if (frame === 2) return { ...base, bodyX: 72, bodyY: 64, lean: 0.28, fHandX: 112, fHandY: 56, aura: 'fire_fade' };
    return { ...base, bodyX: 60, bodyY: 70, lean: 0.1, fHandX: 82, fHandY: 66 };
  }

  // Special move (electric uppercut / parcel surge / rapid lightning kick)
  if (frame === 0) return { ...base, bodyX: 50, bodyY: 76, lean: -0.16, fHandX: 54, fHandY: 78, bHandX: 44, bHandY: 78, aura: 'charge' };
  if (frame === 1) {
    if (arch === 'striker') {
      return { ...base, bodyX: 62, bodyY: 74, lean: -0.32, lFootX: 52, lFootY: 114, rFootX: 120, rFootY: 58, fHandX: 86, fHandY: 72, kickHigh: true, aura: 'electric' };
    }
    return { ...base, bodyX: 66, bodyY: 54, lean: 0.16, lFootX: 46, lFootY: 108, rFootX: 78, rFootY: 102, fHandX: 102, fHandY: 26, bHandX: 50, bHandY: 68, aura: 'electric' };
  }
  if (frame === 2) {
    return { ...base, bodyX: 70, bodyY: 58, lean: 0.26, fHandX: 118, fHandY: 48, bHandX: 60, bHandY: 60, aura: 'electric' };
  }
  return { ...base, bodyX: 58, bodyY: 68, lean: 0.08, fHandX: 80, fHandY: 62 };
}

function drawAura(ctx, pose) {
  if (!pose.aura) return;
  ctx.save();
  if (pose.aura === 'fire' || pose.aura === 'fire_fade') {
    const alpha = pose.aura === 'fire' ? 0.92 : 0.45;
    const grad = ctx.createRadialGradient(pose.fHandX - 4, pose.fHandY, 3, pose.fHandX - 10, pose.fHandY, 30);
    grad.addColorStop(0, `rgba(255,250,180,${alpha})`);
    grad.addColorStop(0.5, `rgba(255,122,24,${alpha})`);
    grad.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(pose.fHandX - 12, pose.fHandY, 30, 14, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose.aura === 'electric' || pose.aura === 'charge') {
    ctx.strokeStyle = '#7CE8FF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const tx = pose.kickHigh ? pose.rFootX : pose.fHandX;
    const ty = pose.kickHigh ? pose.rFootY : pose.fHandY;
    ctx.moveTo(pose.bodyX, pose.bodyY);
    ctx.lineTo((pose.bodyX + tx) * 0.5 - 6, (pose.bodyY + ty) * 0.5 - 10);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(71,201,255,0.45)';
    ctx.beginPath();
    ctx.arc(tx, ty, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose.aura === 'jab' || pose.aura === 'spark') {
    ctx.fillStyle = 'rgba(255,235,140,0.75)';
    ctx.beginPath();
    ctx.arc(pose.kickHigh ? pose.rFootX : pose.fHandX, pose.kickHigh ? pose.rFootY : pose.fHandY, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFighterCell(ctx, ox, oy, arch, move, frame) {
  ctx.save();
  ctx.translate(ox, oy);
  const p = getPose(arch, move, frame);

  const suit = arch === 'heavy' ? '#495F74' : arch === 'striker' ? '#D63838' : '#263458';
  const pants = arch === 'striker' ? '#1E242E' : '#1E2942';
  const accent = arch === 'heavy' ? '#F5A623' : arch === 'striker' ? '#FFE14D' : '#D93838';
  const limbW = arch === 'heavy' ? 13 : 9;

  // Back arm & back leg
  drawLimb(ctx, p.bodyX - 4, p.bodyY + 14, p.lFootX, p.lFootY, limbW, pants);
  drawLimb(ctx, p.bodyX - 6, p.bodyY - 4, p.bHandX, p.bHandY, limbW - 1, suit);

  // Torso
  ctx.save();
  ctx.translate(p.bodyX, p.bodyY);
  ctx.rotate(p.lean);
  const tw = arch === 'heavy' ? 32 : 24;
  const th = arch === 'heavy' ? 36 : 32;
  ctx.fillStyle = suit;
  ctx.strokeStyle = '#11161F';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -tw / 2, -th / 2, tw, th, 6);
  // Tie / harness / jacket stripe accent
  ctx.fillStyle = accent;
  ctx.fillRect(2, -th / 2 + 4, 5, th - 10);
  ctx.restore();

  // Front leg & boot
  drawLimb(ctx, p.bodyX + 4, p.bodyY + 14, p.rFootX, p.rFootY, limbW, pants);
  ctx.fillStyle = arch === 'striker' ? '#D63838' : '#3A281E';
  ctx.strokeStyle = '#11161F';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, p.rFootX - 7, p.rFootY - 6, 16, 9, 3);
  drawRoundedRect(ctx, p.lFootX - 7, p.lFootY - 6, 15, 9, 3);

  // Box head
  drawBoxHead(ctx, p.bodyX + p.lean * 18, p.bodyY - 26, arch, p.headTilt + p.lean * 0.4);

  // Front arm & fist
  drawLimb(ctx, p.bodyX + 6, p.bodyY - 4, p.fHandX, p.fHandY, limbW - 1, suit);
  ctx.fillStyle = '#E8BE9A';
  ctx.strokeStyle = '#11161F';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.fHandX, p.fHandY, arch === 'heavy' ? 8 : 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawAura(ctx, p);
  ctx.restore();
}

export function buildSpriteAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * CELL_W;
  canvas.height = ATLAS_ROWS * CELL_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // 1. Fill entire sheet with pure flat magenta (#FF00FF)
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. Draw all 36 sprites (3 archetypes x 3 moves x 4 frames)
  for (let r = 0; r < ATLAS_ROWS; r++) {
    for (let m = 0; m < MOVES.length; m++) {
      for (let f = 0; f < 4; f++) {
        const col = m * 4 + f;
        drawFighterCell(ctx, col * CELL_W, r * CELL_H, ARCHETYPES[r], MOVES[m], f);
      }
    }
  }

  // 3. Cut flat magenta (#FF00FF) to alpha = 0 in code via getImageData
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  let keyedPixels = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    if (r > 215 && b > 215 && g < 65) {
      d[i + 3] = 0;
      keyedPixels++;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    canvas,
    cols: ATLAS_COLS,
    rows: ATLAS_ROWS,
    spriteCount: SPRITE_COUNT,
    keyedPixels,
  };
}

export function getSpriteCell(archetype, moveId, moveFrame) {
  const row = Math.max(0, ARCHETYPES.indexOf(archetype));
  const mIdx = Math.max(0, MOVES.indexOf(moveId || 'light'));
  const fIdx = Math.max(0, Math.min(3, moveFrame || 0));
  return { col: mIdx * 4 + fIdx, row };
}
