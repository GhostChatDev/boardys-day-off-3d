import { ROSTER, SPRITE_BUDGET } from '../data/moves.js';

// Strict 36-sprite budget generator:
// 3 archetypes x 3 moves x 4 frames = 36 sprites.
// Every sprite is painted onto flat pure magenta (#FF00FF), then cut to alpha
// transparency in code via canvas getImageData (magenta chroma key removal).

const MAGENTA_R = 255;
const MAGENTA_G = 0;
const MAGENTA_B = 255;

export function stripMagentaToAlpha(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const dr = Math.abs(d[i] - MAGENTA_R);
    const dg = Math.abs(d[i + 1] - MAGENTA_G);
    const db = Math.abs(d[i + 2] - MAGENTA_B);
    if (dr < 24 && dg < 24 && db < 24) {
      d[i + 3] = 0;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function drawBoxHeadCharacter(ctx, { archetype, move, frame, w, h }) {
  // Fill pure flat magenta backdrop first
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.48, h * 0.92);

  // Neutral grayscale + warm kraft base so WebGL2 tints cleanly per fighter palette
  const bodyColor = archetype === 'heavy' ? '#4C5C6E' : archetype === 'striker' ? '#B93434' : '#263250';
  const boxColor = archetype === 'heavy' ? '#92A2B4' : archetype === 'striker' ? '#DDA56D' : '#CC9257';
  const boxShade = archetype === 'heavy' ? '#617082' : archetype === 'striker' ? '#A46F3F' : '#966332';
  const accentColor = archetype === 'heavy' ? '#F5A623' : archetype === 'striker' ? '#FFE14D' : '#D93030';
  const ink = '#0B0E14';

  // Pose parameters by move + 4-frame progression
  let lean = 0.08;
  let torsoY = -108;
  let punchExtend = 0;
  let kickExtend = 0;
  let uppercut = 0;
  let parcelBlast = 0;

  if (move === 'light') {
    const ext = [0.2, 1.0, 0.72, 0.25][frame];
    punchExtend = ext;
    lean = 0.14 * ext;
  } else if (move === 'heavy') {
    const ext = [0.15, 1.0, 0.85, 0.2][frame];
    if (archetype === 'striker') {
      kickExtend = ext;
      lean = -0.25 * ext;
    } else {
      uppercut = ext;
      lean = 0.22 * ext;
      torsoY = -108 - ext * 16;
    }
  } else if (move === 'special') {
    const ext = [0.2, 1.0, 0.9, 0.3][frame];
    parcelBlast = ext;
    lean = 0.26 * ext;
  }

  ctx.lineWidth = 4;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Back leg
  ctx.fillStyle = '#181E2C';
  ctx.beginPath();
  ctx.moveTo(-16, -54);
  ctx.lineTo(-42 - lean * 30, -8);
  ctx.lineTo(-22 - lean * 20, -4);
  ctx.lineTo(-2, -50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front leg (or rapid kick extension matching Photo 4)
  ctx.beginPath();
  if (kickExtend > 0.2) {
    ctx.moveTo(8, -56);
    ctx.lineTo(30 + kickExtend * 72, -72 - kickExtend * 14);
    ctx.lineTo(26 + kickExtend * 70, -52 - kickExtend * 10);
    ctx.lineTo(4, -40);
  } else {
    ctx.moveTo(4, -54);
    ctx.lineTo(28 + lean * 24, -6);
    ctx.lineTo(46 + lean * 20, -4);
    ctx.lineTo(22, -52);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shoes
  ctx.fillStyle = archetype === 'striker' ? '#C92A2A' : '#3C281E';
  ctx.fillRect(-46 - lean * 24, -12, 26, 12);
  ctx.strokeRect(-46 - lean * 24, -12, 26, 12);
  if (kickExtend <= 0.2) {
    ctx.fillRect(24 + lean * 20, -12, 28, 12);
    ctx.strokeRect(24 + lean * 20, -12, 28, 12);
  }

  // Torso (suit / crimson courier jacket / heavy loader vest)
  ctx.save();
  ctx.translate(lean * 22, torsoY);
  ctx.rotate(lean);

  const torsoW = archetype === 'heavy' ? 68 : 54;
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.roundRect(-torsoW * 0.5, 0, torsoW, 60, 8);
  ctx.fill();
  ctx.stroke();

  // Shirt & tie / courier stripe
  ctx.fillStyle = '#E8EEF5';
  ctx.beginPath();
  ctx.moveTo(-9, 2);
  ctx.lineTo(9, 2);
  ctx.lineTo(4, 34);
  ctx.lineTo(-4, 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.fillRect(-3, 6, 6, 30);

  // Back arm
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.roundRect(-torsoW * 0.5 - 14, 8, 18, 42, 6);
  ctx.fill();
  ctx.stroke();

  // Front attacking arm
  ctx.save();
  ctx.translate(torsoW * 0.35, 14);
  const armLen = 40 + punchExtend * 58 + uppercut * 44 + parcelBlast * 46;
  const armAngle = uppercut > 0.2 ? -0.95 * uppercut : parcelBlast > 0.2 ? -0.15 : -0.08;
  ctx.rotate(armAngle);
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.roundRect(-4, -8, armLen, 18, 7);
  ctx.fill();
  ctx.stroke();

  // Fist
  ctx.fillStyle = '#EAB996';
  ctx.beginPath();
  ctx.arc(armLen + 6, 1, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heavy flame punch / Special energy parcel effect embedded cleanly on attack peak
  if (uppercut > 0.5 || punchExtend > 0.85) {
    ctx.fillStyle = uppercut > 0.5 ? '#FF7A18' : '#FFD84D';
    ctx.beginPath();
    ctx.arc(armLen + 14, 0, uppercut > 0.5 ? 24 : 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF2A6';
    ctx.beginPath();
    ctx.arc(armLen + 14, 0, uppercut > 0.5 ? 12 : 7, 0, Math.PI * 2);
    ctx.fill();
  }

  if (parcelBlast > 0.45) {
    ctx.fillStyle = '#47C9FF';
    ctx.beginPath();
    ctx.arc(armLen + 30, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#D29B63';
    ctx.fillRect(armLen + 14, -14, 28, 28);
    ctx.strokeRect(armLen + 14, -14, 28, 28);
  }
  ctx.restore();

  // Cardboard / Steel Box Head (original box-head style, Photo 1 & 3 silhouette)
  const headW = archetype === 'heavy' ? 60 : 54;
  const headH = 52;
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.rect(-headW * 0.5, -headH + 4, headW, headH);
  ctx.fill();
  ctx.stroke();

  // Side 3/4 shading flap
  ctx.fillStyle = boxShade;
  ctx.fillRect(-headW * 0.5, -headH + 4, 12, headH);
  ctx.strokeRect(-headW * 0.5, -headH + 4, 12, headH);

  // Bottom cardboard flaps
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.moveTo(-headW * 0.5, 4);
  ctx.lineTo(-headW * 0.5 - 6, 12);
  ctx.lineTo(headW * 0.5 + 6, 12);
  ctx.lineTo(headW * 0.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Simple crisp ink eyes + expression (distinct per archetype)
  ctx.fillStyle = ink;
  if (archetype === 'heavy') {
    ctx.fillRect(-6, -34, 10, 6);
    ctx.fillRect(10, -34, 10, 6);
    ctx.fillRect(-2, -18, 18, 5);
  } else if (archetype === 'striker') {
    ctx.fillRect(-4, -34, 7, 7);
    ctx.fillRect(12, -34, 7, 7);
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.lineTo(18, -20);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -30, 3.8, 0, Math.PI * 2);
    ctx.arc(16, -30, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(8, -21, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

export function buildSpriteAtlas() {
  const cellW = 256;
  const cellH = 256;
  const cols = 6;
  const rows = 6;
  const atlas = document.createElement('canvas');
  atlas.width = cellW * cols;
  atlas.height = cellH * rows;
  const atlasCtx = atlas.getContext('2d');

  const map = new Map();
  let count = 0;

  for (const archetype of SPRITE_BUDGET.archetypes) {
    for (const move of SPRITE_BUDGET.moves) {
      for (let frame = 0; frame < SPRITE_BUDGET.framesPerMove; frame++) {
        if (count >= SPRITE_BUDGET.total) break;
        const spriteCanvas = document.createElement('canvas');
        spriteCanvas.width = cellW;
        spriteCanvas.height = cellH;
        const sctx = spriteCanvas.getContext('2d');
        drawBoxHeadCharacter(sctx, { archetype, move, frame, w: cellW, h: cellH });
        // Cut flat magenta (#FF00FF) to alpha transparency in code
        stripMagentaToAlpha(spriteCanvas);

        const col = count % cols;
        const row = Math.floor(count / cols);
        atlasCtx.drawImage(spriteCanvas, col * cellW, row * cellH);

        map.set(`${archetype}:${move}:${frame}`, {
          u0: col / cols,
          v0: row / rows,
          u1: (col + 1) / cols,
          v1: (row + 1) / rows,
          index: count,
        });
        count++;
      }
    }
  }

  return {
    canvas: atlas,
    map,
    spriteCount: count,
  };
}

export function makePortraitDataUrl(rosterIndex) {
  const fighter = ROSTER[rosterIndex % ROSTER.length];
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#121828';
  ctx.fillRect(0, 0, 96, 96);

  // Diagonal neon accent
  ctx.fillStyle = fighter.palette.accent;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(96, 20);
  ctx.lineTo(96, 96);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Shoulders
  ctx.fillStyle = fighter.palette.outfit;
  ctx.strokeStyle = '#090D14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(14, 66, 68, 34, 10);
  ctx.fill();
  ctx.stroke();

  // Tie / stripe
  ctx.fillStyle = fighter.palette.accent;
  ctx.fillRect(44, 68, 8, 28);

  // Box head
  ctx.fillStyle = fighter.palette.box;
  ctx.fillRect(22, 14, 52, 50);
  ctx.strokeRect(22, 14, 52, 50);

  ctx.fillStyle = fighter.palette.boxDark;
  ctx.fillRect(22, 14, 12, 50);
  ctx.strokeRect(22, 14, 12, 50);

  // Eyes & smile
  ctx.fillStyle = '#090D14';
  ctx.beginPath();
  ctx.arc(44, 34, 3.5, 0, Math.PI * 2);
  ctx.arc(60, 34, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(52, 43, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  return c.toDataURL();
}
