import { MOVES, ROSTER, STAGE_BOUNDS } from '../data/moves.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFighter(rosterIndex, side) {
  const def = ROSTER[rosterIndex % ROSTER.length];
  return {
    rosterIndex: rosterIndex % ROSTER.length,
    id: def.id,
    name: def.name,
    title: def.title,
    archetype: def.archetype,
    palette: def.palette,
    side,
    x: side === 0 ? -1.8 : 1.8,
    y: 0,
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: def.maxHp,
    displayHp: def.maxHp,
    maxHp: def.maxHp,
    ko: false,
    state: 'idle', // idle | walk | jump | attack | hitstun | knockdown | wakeup | ko
    stateTimer: 0,
    moveId: null,
    moveFrame: 0,
    moveTick: 0,
    moveHitApplied: false,
    smearActive: false,
    flashFrames: 0,
    squashX: 1,
    squashY: 1,
    inputBuffer: [],
  };
}

export function createGame({ seed = 1337, aiEnabled = true } = {}) {
  const rng = mulberry32(seed);
  const state = {
    screen: 'title', // title | select | fight
    phase: 'title', // title | select | fighting | ko_freeze | match_over
    paused: false,
    aiEnabled,
    frameCount: 0,
    timer: 99,
    timerTicks: 0,
    hitstopFrames: 0,
    trauma: 0,
    shakeX: 0,
    shakeY: 0,
    koBannerFrames: 0,
    lastKoName: '',
    calloutText: '',
    calloutFrames: 0,
    winner: null,
    bestScore: 0,
    selectedP1: [0, 1, 2],
    selectedP2: [3, 4, 5],
    cursorP1: 0,
    teams: [
      { activeIndex: 0, score: 0, superGauge: 35, fighters: [0, 1, 2].map((i) => makeFighter(i, 0)) },
      { activeIndex: 0, score: 0, superGauge: 35, fighters: [3, 4, 5].map((i) => makeFighter(i, 1)) },
    ],
    sparks: [],
    smears: [],
    inputs: [
      { left: false, right: false, jump: false },
      { left: false, right: false, jump: false },
    ],
    aiCooldown: 24,
    ui: {
      winnerVisible: false,
      winnerText: '',
      fanMadeNotice: 'FAN-MADE ARCADE FIGHTER — NOT AN OFFICIAL GAME',
    },
  };

  function getActive(side) {
    const team = state.teams[side];
    return team.fighters[team.activeIndex];
  }

  function resetPositions() {
    const f0 = getActive(0);
    const f1 = getActive(1);
    f0.x = -1.75;
    f0.y = 0;
    f0.vx = 0;
    f0.vy = 0;
    f0.facing = 1;
    f1.x = 1.75;
    f1.y = 0;
    f1.vx = 0;
    f1.vy = 0;
    f1.facing = -1;
  }

  function openSelect() {
    state.screen = 'select';
    state.phase = 'select';
    state.paused = false;
    state.winner = null;
    state.ui.winnerVisible = false;
    state.ui.winnerText = '';
    state.koBannerFrames = 0;
    state.calloutFrames = 0;
    state.hitstopFrames = 0;
    state.trauma = 0;
  }

  function startMatch(p1Ids = state.selectedP1, p2Ids = state.selectedP2) {
    state.selectedP1 = p1Ids.slice(0, 3);
    state.selectedP2 = p2Ids.slice(0, 3);
    while (state.selectedP1.length < 3) state.selectedP1.push(state.selectedP1.length % ROSTER.length);
    while (state.selectedP2.length < 3) state.selectedP2.push((state.selectedP2.length + 3) % ROSTER.length);

    state.teams = [
      { activeIndex: 0, score: 0, superGauge: 35, fighters: state.selectedP1.map((id) => makeFighter(id, 0)) },
      { activeIndex: 0, score: 0, superGauge: 35, fighters: state.selectedP2.map((id) => makeFighter(id, 1)) },
    ];
    state.screen = 'fight';
    state.phase = 'fighting';
    state.paused = false;
    state.timer = 99;
    state.timerTicks = 0;
    state.hitstopFrames = 0;
    state.trauma = 0;
    state.shakeX = 0;
    state.shakeY = 0;
    state.koBannerFrames = 0;
    state.lastKoName = '';
    state.calloutText = 'FIGHT!';
    state.calloutFrames = 45;
    state.winner = null;
    state.sparks = [];
    state.smears = [];
    state.ui.winnerVisible = false;
    state.ui.winnerText = '';
    resetPositions();
  }

  function restart() {
    openSelect();
  }

  function setInput(side, patch) {
    Object.assign(state.inputs[side], patch);
  }

  function triggerJump(side) {
    if (state.phase !== 'fighting' || state.paused) return false;
    const f = getActive(side);
    if (f.ko || f.y > 0.01) return false;
    if (f.state === 'idle' || f.state === 'walk') {
      f.vy = STAGE_BOUNDS.jumpVelocity;
      f.state = 'jump';
      f.squashX = 0.84;
      f.squashY = 1.22;
      return true;
    }
    return false;
  }

  function triggerMove(side, moveId) {
    if (state.phase !== 'fighting' || state.paused) return false;
    const move = MOVES[moveId];
    if (!move) return false;
    const f = getActive(side);
    if (f.ko) return false;
    if (f.state === 'idle' || f.state === 'walk' || f.state === 'jump') {
      f.state = 'attack';
      f.moveId = moveId;
      f.moveFrame = 0;
      f.moveTick = 0;
      f.moveHitApplied = false;
      f.smearActive = false;
      f.vx = f.facing * (moveId === 'special' ? 1.9 : moveId === 'heavy' ? 1.2 : 0.4);
      return true;
    }
    if (f.inputBuffer.length < 2) {
      f.inputBuffer.push(moveId);
    }
    return false;
  }

  function findNextAlive(side) {
    const team = state.teams[side];
    for (let offset = 1; offset <= team.fighters.length; offset++) {
      const idx = (team.activeIndex + offset) % team.fighters.length;
      if (!team.fighters[idx].ko) return idx;
    }
    return -1;
  }

  function switchFighter(side, forced = false) {
    if (state.screen !== 'fight') return false;
    if (!forced && (state.phase !== 'fighting' || state.paused)) return false;
    const team = state.teams[side];
    const current = team.fighters[team.activeIndex];
    const nextIdx = findNextAlive(side);
    if (nextIdx === -1 || nextIdx === team.activeIndex) return false;

    const savedX = current.x;
    const savedFacing = current.facing;
    if (!current.ko) {
      current.state = 'idle';
      current.moveId = null;
      current.vx = 0;
      current.vy = 0;
    }
    team.activeIndex = nextIdx;
    const incoming = team.fighters[nextIdx];
    incoming.x = forced ? (side === 0 ? -2.4 : 2.4) : savedX;
    incoming.y = 0;
    incoming.vx = 0;
    incoming.vy = 0;
    incoming.facing = savedFacing;
    incoming.state = 'idle';
    incoming.moveId = null;
    incoming.moveFrame = 0;
    incoming.moveTick = 0;
    incoming.squashX = 0.85;
    incoming.squashY = 1.18;
    state.calloutText = `${incoming.name} TAG IN!`;
    state.calloutFrames = 42;
    return true;
  }

  function computeHitbox(fighter, move) {
    const hb = move.hitbox;
    const cx = fighter.x + fighter.facing * hb.ox;
    const cy = fighter.y + hb.oy;
    return {
      minX: cx - hb.w * 0.5,
      maxX: cx + hb.w * 0.5,
      minY: cy - hb.h * 0.5,
      maxY: cy + hb.h * 0.5,
      cx,
      cy,
    };
  }

  function computeHurtbox(fighter) {
    const h = fighter.state === 'knockdown' ? 0.55 : STAGE_BOUNDS.fighterHeight;
    return {
      minX: fighter.x - STAGE_BOUNDS.fighterHalfWidth,
      maxX: fighter.x + STAGE_BOUNDS.fighterHalfWidth,
      minY: fighter.y,
      maxY: fighter.y + h,
    };
  }

  function boxesOverlap(a, b) {
    return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
  }

  function spawnSpark(x, y, kind) {
    if (state.sparks.length > 24) state.sparks.shift();
    state.sparks.push({
      x,
      y,
      kind,
      age: 0,
      maxAge: kind === 'jab' ? 12 : 18,
      angle: rng() * Math.PI * 2,
    });
  }

  function resolveAttackHit(attackerSide) {
    const defenderSide = 1 - attackerSide;
    const atk = getActive(attackerSide);
    const def = getActive(defenderSide);
    if (atk.state !== 'attack' || !atk.moveId || atk.moveHitApplied || def.ko) return;
    if (def.state === 'knockdown' || def.state === 'wakeup') return;
    const move = MOVES[atk.moveId];
    if (!move.activeFrames.includes(atk.moveFrame)) return;

    const hb = computeHitbox(atk, move);
    const hurt = computeHurtbox(def);
    if (!boxesOverlap(hb, hurt)) return;

    atk.moveHitApplied = true;
    const dmg = move.damage;
    def.hp = Math.max(0, def.hp - dmg);
    def.flashFrames = 6;
    def.moveId = null;
    def.smearActive = false;
    state.teams[attackerSide].score += dmg * 10;
    state.teams[attackerSide].superGauge = Math.min(100, state.teams[attackerSide].superGauge + move.superGain);
    state.teams[defenderSide].superGauge = Math.min(100, state.teams[defenderSide].superGauge + 10);
    if (state.teams[0].score > state.bestScore) state.bestScore = state.teams[0].score;

    // 4 frames of hitstop on EVERY hit
    state.hitstopFrames = move.hitstop;
    // Screen shake on Heavy and Special
    if (move.shake > 0) {
      state.trauma = Math.min(1, state.trauma + move.shake);
    }

    const contactX = (Math.max(hb.minX, hurt.minX) + Math.min(hb.maxX, hurt.maxX)) * 0.5;
    const contactY = (Math.max(hb.minY, hurt.minY) + Math.min(hb.maxY, hurt.maxY)) * 0.5;
    spawnSpark(contactX, contactY, move.sparkKind);

    if (move.smearFrame >= 0) {
      atk.smearActive = true;
      state.smears.push({
        x: atk.x + atk.facing * 0.85,
        y: atk.y + 1.05,
        facing: atk.facing,
        color: atk.palette.glow,
        age: 0,
        maxAge: 4,
      });
    }

    if (move.id === 'special' || move.id === 'heavy') {
      state.calloutText = `${move.label}!`;
      state.calloutFrames = 32;
    }

    if (def.hp <= 0) {
      def.hp = 0;
      def.ko = true;
      def.state = 'ko';
      def.stateTimer = 55;
      def.vx = atk.facing * 5.2;
      def.vy = 5.4;
      state.koBannerFrames = 65;
      state.lastKoName = def.name;
      state.phase = 'ko_freeze';
      state.trauma = Math.min(1, state.trauma + 0.75);
      return;
    }

    if (move.knockdown) {
      def.state = 'knockdown';
      def.stateTimer = 40;
      def.vx = atk.facing * move.knockbackX;
      def.vy = move.knockbackY;
    } else {
      def.state = 'hitstun';
      def.stateTimer = move.hitstun;
      def.vx = atk.facing * move.knockbackX;
    }
  }

  function updateFighter(f, side, dt) {
    const def = ROSTER[f.rosterIndex];
    const opp = getActive(1 - side);

    // Smooth health drain trail
    if (f.displayHp > f.hp) {
      f.displayHp = Math.max(f.hp, f.displayHp - 18);
    } else {
      f.displayHp = f.hp;
    }

    if (f.flashFrames > 0) f.flashFrames--;
    f.squashX += (1 - f.squashX) * 0.22;
    f.squashY += (1 - f.squashY) * 0.22;

    if (f.state === 'idle' || f.state === 'walk') {
      f.facing = opp.x >= f.x ? 1 : -1;
      const inp = state.inputs[side];
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      f.vx = dir * def.speed;
      f.state = dir !== 0 ? 'walk' : 'idle';
      if (inp.jump) triggerJump(side);
    } else if (f.state === 'attack') {
      const move = MOVES[f.moveId];
      f.vx *= 0.84;
      f.smearActive = move.smearFrame === f.moveFrame;
      f.moveTick++;
      const frameLen = move.frameTicks[f.moveFrame] || 4;
      if (f.moveTick >= frameLen) {
        f.moveTick = 0;
        f.moveFrame++;
        if (f.moveFrame >= move.frames) {
          f.moveId = null;
          f.moveFrame = 0;
          f.smearActive = false;
          f.state = f.y > 0.01 ? 'jump' : 'idle';
          if (f.inputBuffer.length > 0) {
            const nextMove = f.inputBuffer.shift();
            triggerMove(side, nextMove);
          }
        }
      }
    } else if (f.state === 'hitstun') {
      f.vx *= 0.85;
      f.stateTimer--;
      if (f.stateTimer <= 0) {
        f.state = f.y > 0.01 ? 'jump' : 'idle';
      }
    } else if (f.state === 'knockdown') {
      f.vx *= 0.92;
      if (f.y <= 0.01 && f.vy <= 0) {
        f.stateTimer--;
        if (f.stateTimer <= 0) {
          f.state = 'wakeup';
          f.stateTimer = 14;
        }
      }
    } else if (f.state === 'wakeup') {
      f.vx *= 0.8;
      f.stateTimer--;
      if (f.stateTimer <= 0) {
        f.state = 'idle';
      }
    } else if (f.state === 'ko') {
      f.vx *= 0.92;
      if (f.stateTimer > 0) f.stateTimer--;
    }

    // Integrate motion without external physics library
    f.x += f.vx * dt;
    if (f.y > 0 || f.vy > 0) {
      f.vy += STAGE_BOUNDS.gravity * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.squashX = 1.18;
        f.squashY = 0.84;
        if (f.state === 'jump') f.state = 'idle';
      }
    }

    f.x = Math.max(STAGE_BOUNDS.minX, Math.min(STAGE_BOUNDS.maxX, f.x));
  }

  function resolvePushbox() {
    const f0 = getActive(0);
    const f1 = getActive(1);
    if (f0.ko || f1.ko) return;
    const minDist = STAGE_BOUNDS.fighterHalfWidth * 1.9;
    const dx = f1.x - f0.x;
    const dist = Math.abs(dx);
    if (dist < minDist) {
      const push = (minDist - dist) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      f0.x = Math.max(STAGE_BOUNDS.minX, f0.x - sign * push);
      f1.x = Math.min(STAGE_BOUNDS.maxX, f1.x + sign * push);
    }
  }

  function updateAi() {
    if (!state.aiEnabled || state.phase !== 'fighting') return;
    const p1 = getActive(0);
    const p2 = getActive(1);
    if (p2.ko) return;
    const dist = Math.abs(p1.x - p2.x);
    state.inputs[1].left = false;
    state.inputs[1].right = false;
    state.inputs[1].jump = false;

    if (dist > 1.55) {
      if (p1.x < p2.x) state.inputs[1].left = true;
      else state.inputs[1].right = true;
    } else if (dist < 0.9) {
      if (p1.x < p2.x) state.inputs[1].right = true;
      else state.inputs[1].left = true;
    }

    state.aiCooldown--;
    if (state.aiCooldown <= 0 && dist <= 1.75) {
      const r = rng();
      if (r < 0.45) triggerMove(1, 'light');
      else if (r < 0.8) triggerMove(1, 'heavy');
      else triggerMove(1, 'special');
      state.aiCooldown = 36 + Math.floor(rng() * 30);
    }
  }

  function handleKoResolution() {
    if (state.koBannerFrames > 0) {
      state.koBannerFrames--;
    }
    if (state.koBannerFrames > 15) return;

    const t0Alive = state.teams[0].fighters.some((f) => !f.ko);
    const t1Alive = state.teams[1].fighters.some((f) => !f.ko);

    if (!t0Alive || !t1Alive) {
      state.phase = 'match_over';
      state.winner = t0Alive ? 0 : 1;
      state.ui.winnerVisible = true;
      state.ui.winnerText = state.winner === 0 ? 'TEAM 1 WINS!' : 'TEAM 2 WINS!';
      return;
    }

    if (getActive(0).ko) switchFighter(0, true);
    if (getActive(1).ko) switchFighter(1, true);
    state.phase = 'fighting';
  }

  function step(dt = 1 / 60) {
    if (state.paused || state.screen !== 'fight') return;
    state.frameCount++;

    // Update trauma-squared shake
    if (state.trauma > 0) {
      state.trauma = Math.max(0, state.trauma - dt * 2.4);
      const mag = state.trauma * state.trauma * 0.24;
      state.shakeX = (rng() * 2 - 1) * mag;
      state.shakeY = (rng() * 2 - 1) * mag;
    } else {
      state.shakeX = 0;
      state.shakeY = 0;
    }

    // Update visual sparks and smear trails backwards safely
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      state.sparks[i].age++;
      if (state.sparks[i].age >= state.sparks[i].maxAge) state.sparks.splice(i, 1);
    }
    for (let i = state.smears.length - 1; i >= 0; i--) {
      state.smears[i].age++;
      if (state.smears[i].age >= state.smears[i].maxAge) state.smears.splice(i, 1);
    }
    if (state.calloutFrames > 0) state.calloutFrames--;

    if (state.hitstopFrames > 0) {
      state.hitstopFrames--;
      return;
    }

    if (state.phase === 'ko_freeze') {
      updateFighter(getActive(0), 0, dt);
      updateFighter(getActive(1), 1, dt);
      handleKoResolution();
      return;
    }

    if (state.phase !== 'fighting') return;

    updateAi();
    updateFighter(getActive(0), 0, dt);
    updateFighter(getActive(1), 1, dt);
    resolvePushbox();
    resolveAttackHit(0);
    resolveAttackHit(1);

    // Match timer (99 seconds)
    state.timerTicks++;
    if (state.timerTicks >= 60) {
      state.timerTicks = 0;
      if (state.timer > 0) {
        state.timer--;
      } else {
        const hp0 = state.teams[0].fighters.reduce((sum, f) => sum + f.hp, 0);
        const hp1 = state.teams[1].fighters.reduce((sum, f) => sum + f.hp, 0);
        state.phase = 'match_over';
        state.winner = hp0 >= hp1 ? 0 : 1;
        state.ui.winnerVisible = true;
        state.ui.winnerText = state.winner === 0 ? 'TEAM 1 WINS!' : 'TEAM 2 WINS!';
      }
    }
  }

  function togglePause() {
    if (state.screen === 'fight' && state.phase !== 'match_over') {
      state.paused = !state.paused;
    }
    return state.paused;
  }

  function pickTeamSlot(rosterIndex) {
    if (state.screen !== 'select') return;
    const idx = rosterIndex % ROSTER.length;
    const existing = state.selectedP1.indexOf(idx);
    if (existing !== -1) {
      state.selectedP1.splice(existing, 1);
    } else {
      if (state.selectedP1.length >= 3) state.selectedP1.shift();
      state.selectedP1.push(idx);
    }
    state.cursorP1 = idx;
  }

  return {
    getState: () => state,
    openSelect,
    startMatch,
    restart,
    step,
    setInput,
    triggerJump,
    triggerMove,
    switchFighter,
    togglePause,
    pickTeamSlot,
  };
}
