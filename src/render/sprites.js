import { ROSTER, SPRITE_BUDGET } from '../data/moves.js';

// Strict 36-sprite budget: 3 archetypes x 3 moves x 4 frames = 36 sprites.
// Every sprite is drawn onto a flat pure magenta (#FF00FF) canvas first,
// then chroma-keyed to alpha = 0 via ImageData in code.

const MAGENTA = '#FF00FF';
const SPRITE_SIZE = 128;

export function cutMagentaToTransparency(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    if (r > 210 && g < 65 && b > 210) {
      d[i + 3] = 0;
    } else if (r > 175 && g < 95 && b > 175 && r - g > 90 && b - g > 90) {
      // Soft edge spill suppression for crisp cutout silhouette
      d[i + 3] = Math.max(0, Math.min(255, Math.round((g / 95) * 255)));
      d[i] = Math.min(r, g + 40);
      d[i + 2] = Math.min(b, g + 40);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function drawLimb(ctx, x1, y1, x2, y2, width, color, outline = '#11161D') {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width + 4;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawBoxHead(ctx, cx, cy, w, h, archetype, palette) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = palette.box;
  ctx.strokeStyle = '#11161D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fill();
  ctx.stroke();

  // Top flap shading for 3/4 cardboard depth
  ctx.fillStyle = palette.boxDark;
  ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 6);

  // Archetype distinct face / visor detail (original box-head characters, no Boardy IP)
  if (archetype === 'shoto') {
    // Parcel stencil eyes + tape stripe
    ctx.fillStyle = '#11161D';
    ctx.fillRect(-8, -4, 5, 5);
    ctx.fillRect(4, -4, 5, 5);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-9, 6, 18, 3);
  } else if (archetype === 'striker') {
    // Glowing neon visor slit + courier headband tail
    ctx.fillStyle = '#11161D';
    ctx.fillRect(-w / 2 + 4, -5, w - 8, 9);
    ctx.fillStyle = palette.glow;
    ctx.fillRect(-w / 2 + 7, -2, w - 14, 3);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-w / 2 - 9, -6, 9, 4);
  } else {
    // Heavy steel crate grille & industrial bolts
    ctx.fillStyle = '#11161D';
    ctx.fillRect(-10, -5, 20, 11);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-7, -2, 4, 5);
    ctx.fillRect(-1, -2, 4, 5);
    ctx.fillRect(5, -2, 4, 5);
  }
  ctx.restore();
}

function drawArchetypeFrame(archetype, moveId, frameIdx) {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');

  // Step 1: Flat pure magenta background (later cut to transparency in code)
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  // Neutral canonical archetype palette (tinted per fighter in WebGL2)
  const pal =
    archetype === 'shoto'
      ? { box: '#D59C62', boxDark: '#9A6938', outfit: '#2B3A62', accent: '#E53935', glow: '#FF8A2B', skin: '#EBC09D' }
      : archetype === 'striker'
        ? { box: '#DFAD76', boxDark: '#A57242', outfit: '#D83434', accent: '#FFE14D', glow: '#47C9FF', skin: '#F0C8A6' }
        : { box: '#9AA8B8', boxDark: '#5E6C7C', outfit: '#445C72', accent: '#F5A623', glow: '#FF7A18', skin: '#CFA078' };

  // Pose kinematics for 4 frames per move (0: anticipation, 1: active peak, 2: follow-through, 3: recovery)
  const lean = moveId === 'light' ? [0, 8, 5, 2][frameIdx] : moveId === 'heavy' ? [-8, 14, 10, 3][frameIdx] : [-10, 12, 16, 4][frameIdx];
  const bob = moveId === 'heavy' && frameIdx === 1 ? -5 : moveId === 'special' && frameIdx >= 1 && frameIdx <= 2 ? -8 : 0;
  const hipX = 56 + lean * 0.45;
  const hipY = 82 + bob;
  const shoulderX = hipX + lean * 0.4;
  const shoulderY = hipY - 26;

  // Legs
  const rearFootX = hipX - 18;
  const frontFootX = moveId === 'striker' && moveId === 'heavy' ? hipX + 34 : hipX + 20 + (frameIdx === 1 ? 6 : 0);
  const frontFootY = moveId === 'special' && frameIdx === 1 && archetype === 'striker' ? hipY - 12 : 114;

  drawLimb(ctx, hipX - 4, hipY, rearFootX, 114, 11, pal.outfit);
  drawLimb(ctx, hipX + 6, hipY, frontFootX, frontFootY, 11, pal.outfit);

  // Boots
  ctx.fillStyle = '#2B221E';
  ctx.strokeStyle = '#11161D';
  ctx.lineWidth = 2.5;
  ctx.fillRect(rearFootX - 7, 110, 16, 8);
  ctx.strokeRect(rearFootX - 7, 110, 16, 8);
  ctx.fillRect(frontFootX - 6, frontFootY - 4, 17, 8);
  ctx.strokeRect(frontFootX - 6, frontFootY - 4, 17, 8);

  // Back arm
  drawLimb(ctx, shoulderX - 5, shoulderY + 3, shoulderX - 18, shoulderY + 18, 9, pal.outfit);

  // Torso jacket / vest
  ctx.fillStyle = pal.outfit;
  ctx.strokeStyle = '#11161D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 13, shoulderY - 3);
  ctx.lineTo(shoulderX + 13, shoulderY - 3);
  ctx.lineTo(hipX + 11, hipY + 4);
  ctx.lineTo(hipX - 11, hipY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accent tie / sash / strap
  ctx.fillStyle = pal.accent;
  ctx.fillRect(shoulderX - 2, shoulderY + 1, 5, 22);

  // Front attacking limb & energy trail
  let handX = shoulderX + 20;
  let handY = shoulderY + 8;
  if (moveId === 'light') {
    handX = shoulderX + [14, 42, 30, 16][frameIdx];
    handY = shoulderY + [6, -2, 2, 7][frameIdx];
  } else if (moveId === 'heavy') {
    handX = shoulderX + [-6, 48, 40, 18][frameIdx];
    handY = shoulderY + [12, -10, 4, 10][frameIdx];
  } else {
    handX = shoulderX + [-8, 44, 52, 20][frameIdx];
    handY = shoulderY + [4, -14, -4, 6][frameIdx];
  }

  // Built-in move energy arc on active frames
  if (frameIdx === 1 || (frameIdx === 2 && moveId !== 'light')) {
    ctx.save();
    ctx.strokeStyle = moveId === 'special' ? '#47C9FF' : pal.glow;
    ctx.lineWidth = moveId === 'light' ? 5 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulderX + 10, shoulderY + 2);
    ctx.quadraticCurveTo(handX - 4, handY - 12, handX + 10, handY);
    ctx.stroke();
    ctx.restore();
  }

  drawLimb(ctx, shoulderX + 5, shoulderY + 2, handX, handY, archetype === 'heavy' ? 12 : 9, pal.outfit);

  // Fist / Glove
  ctx.fillStyle = pal.skin;
  ctx.strokeStyle = '#11161D';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(handX, handY, archetype === 'heavy' ? 7.5 : 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Box Head
  const headW = archetype === 'heavy' ? 32 : 28;
  const headH = archetype === 'heavy' ? 28 : 26;
  drawBoxHead(ctx, shoulderX + 2, shoulderY - 17, headW, headH, archetype, pal);

  // Step 2: Cut flat magenta background to full alpha transparency in code
  return cutMagentaToTransparency(canvas);
}

export function buildSpriteBank() {
  const sprites = new Map();
  let totalCount = 0;

  for (const archetype of SPRITE_BUDGET.archetypes) {
    for (const moveId of SPRITE_BUDGET.moves) {
      for (let f = 0; f < SPRITE_BUDGET.framesPerMove; f++) {
        const key = `${archetype}:${moveId}:${f}`;
        sprites.set(key, drawArchetypeFrame(archetype, moveId, f));
        totalCount++;
      }
    }
  }

  if (totalCount > SPRITE_BUDGET.total) {
    throw new Error(`Sprite budget exceeded: ${totalCount} > ${SPRITE_BUDGET.total}`);
  }

  return { sprites, count: totalCount, size: SPRITE_SIZE };
}

export function renderPortraitToCanvas(targetCanvas, rosterIndex) {
  if (!targetCanvas) return;
  const fighter = ROSTER[rosterIndex % ROSTER.length];
  const ctx = targetCanvas.getContext('2d');
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  ctx.clearRect(0, 0, w, h);

  // Dark arcade steel backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1B2836');
  grad.addColorStop(1, '#0E151D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Glow aura behind fighter
  ctx.fillStyle = fighter.palette.glow;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.52, w * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Shoulders
  ctx.fillStyle = fighter.palette.outfit;
  ctx.strokeStyle = '#11161D';
  ctx.lineWidth = Math.max(2, w * 0.035);
  ctx.beginPath();
  ctx.roundRect(w * 0.2, h * 0.68, w * 0.6, h * 0.36, 8);
  ctx.fill();
  ctx.stroke();

  // Accent tie/collar
  ctx.fillStyle = fighter.palette.accent;
  ctx.fillRect(w * 0.46, h * 0.7, w * 0.08, h * 0.26);

  // Box head centered
  drawBoxHead(ctx, w * 0.5, h * 0.44, w * 0.48, h * 0.42, fighter.archetype, fighter.palette);
}
