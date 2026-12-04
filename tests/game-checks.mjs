import assert from 'node:assert/strict';

const results = [];

async function runCheck(name, fn) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, passed: false, error: err?.message || String(err) });
    console.error(`FAIL: ${name} -> ${err?.message || err}`);
  }
}

async function loadEngine() {
  const mod = await import('../src/engine/game.js');
  if (typeof mod.createGame !== 'function') {
    throw new Error('createGame() not exported from src/engine/game.js');
  }
  return mod.createGame;
}

function advanceFrames(game, count) {
  for (let i = 0; i < count; i++) {
    game.step(1 / 60);
  }
}

function positionForHit(game, attackerSide = 0) {
  const s = game.getState();
  const a = s.teams[attackerSide].fighters[s.teams[attackerSide].activeIndex];
  const d = s.teams[1 - attackerSide].fighters[s.teams[1 - attackerSide].activeIndex];
  a.x = attackerSide === 0 ? -0.9 : 0.9;
  d.x = attackerSide === 0 ? 0.45 : -0.45;
  a.y = 0;
  d.y = 0;
  a.facing = attackerSide === 0 ? 1 : -1;
  d.facing = attackerSide === 0 ? -1 : 1;
}

function landHeavyComboUntilKO(game, attackerSide = 0, maxSteps = 2400) {
  const defenderSide = 1 - attackerSide;
  const startActive = game.getState().teams[defenderSide].activeIndex;
  for (let i = 0; i < maxSteps; i++) {
    const s = game.getState();
    if (s.phase === 'match_over') return;
    const defTeam = s.teams[defenderSide];
    const target = defTeam.fighters[startActive];
    if (target.ko) return;
    const atk = s.teams[attackerSide].fighters[s.teams[attackerSide].activeIndex];
    if (atk.state === 'idle' || atk.state === 'walk') {
      positionForHit(game, attackerSide);
      game.triggerMove(attackerSide, 'heavy');
    }
    game.step(1 / 60);
  }
}

// Check 1: A match reaches a winner
await runCheck('1. A match reaches a winner', async () => {
  const createGame = await loadEngine();
  const game = createGame({ seed: 101 });
  game.startMatch([0, 1, 2], [3, 4, 5]);
  for (let k = 0; k < 3; k++) {
    landHeavyComboUntilKO(game, 0);
    advanceFrames(game, 75);
  }
  const s = game.getState();
  assert.equal(s.phase, 'match_over', `Expected phase match_over, got ${s.phase}`);
  assert.equal(s.winner, 0, `Expected winner 0 (Team 1), got ${s.winner}`);
  assert.equal(
    s.teams[1].fighters.every((f) => f.ko),
    true,
    'Expected all 3 defenders to be KO'
  );
});

// Check 2: The winner is declared on screen
await runCheck('2. The winner is declared on screen', async () => {
  const createGame = await loadEngine();
  const game = createGame({ seed: 202 });
  game.startMatch([0, 1, 2], [3, 4, 5]);
  for (let k = 0; k < 3; k++) {
    landHeavyComboUntilKO(game, 0);
    advanceFrames(game, 75);
  }
  const s = game.getState();
  assert.equal(s.phase, 'match_over', 'Match should be over');
  assert.equal(s.ui.winnerVisible, true, 'Winner banner should be visible on screen');
  assert.match(
    s.ui.winnerText,
    /TEAM 1 WINS|P1.*WINS/i,
    `Expected visible winner declaration, got "${s.ui.winnerText}"`
  );
});

// Check 3: Restart returns to character select
await runCheck('3. Restart returns to character select', async () => {
  const createGame = await loadEngine();
  const game = createGame({ seed: 303 });
  game.startMatch([0, 1, 2], [3, 4, 5]);
  for (let k = 0; k < 3; k++) {
    landHeavyComboUntilKO(game, 0);
    advanceFrames(game, 75);
  }
  game.restart();
  const s = game.getState();
  assert.equal(s.screen, 'select', `Expected screen 'select' after restart, got ${s.screen}`);
  assert.equal(s.winner, null, 'Winner should reset to null on restart');
  assert.equal(s.phase, 'select', `Expected phase 'select', got ${s.phase}`);
});

// Check 4: A fighter can be knocked out
await runCheck('4. A fighter can be knocked out', async () => {
  const createGame = await loadEngine();
  const game = createGame({ seed: 404 });
  game.startMatch([0, 1, 2], [3, 4, 5]);
  const firstDefender = game.getState().teams[1].fighters[0];
  assert.equal(firstDefender.ko, false, 'Defender should start alive');
  landHeavyComboUntilKO(game, 0);
  const s = game.getState();
  const afterDefender = s.teams[1].fighters[0];
  assert.equal(afterDefender.hp, 0, `Expected KO fighter HP 0, got ${afterDefender.hp}`);
  assert.equal(afterDefender.ko, true, 'Expected fighter.ko to be true');
  assert.ok(s.koBannerFrames > 0 || s.lastKoName, 'Expected KO banner/event to trigger');
});

// Check 5: Switching fighters keeps the match state
await runCheck('5. Switching fighters keeps the match state', async () => {
  const createGame = await loadEngine();
  const game = createGame({ seed: 505 });
  game.startMatch([0, 1, 2], [3, 4, 5]);
  positionForHit(game, 0);
  game.triggerMove(0, 'light');
  advanceFrames(game, 90);
  const before = game.getState();
  const defHpBefore = before.teams[1].fighters[0].hp;
  const timerBefore = before.timer;
  const scoreBefore = before.teams[0].score;
  assert.ok(defHpBefore < before.teams[1].fighters[0].maxHp, 'Defender should have taken damage before switch');
  assert.ok(timerBefore < 99, 'Match timer should have ticked down before switch');

  const switched = game.switchFighter(0);
  assert.equal(switched, true, 'Expected switchFighter(0) to succeed');
  const after = game.getState();
  assert.equal(after.teams[0].activeIndex, 1, 'Expected P1 active fighter index to switch to 1');
  assert.equal(after.teams[1].fighters[0].hp, defHpBefore, 'Opponent HP must persist across switch');
  assert.equal(after.timer, timerBefore, 'Match timer must persist across switch');
  assert.equal(after.teams[0].score, scoreBefore, 'Team score must persist across switch');
});

const failed = results.filter((r) => !r.passed);
console.log(`\nChecks summary: ${results.length - failed.length}/${results.length} passed.`);
if (failed.length > 0) {
  process.exit(1);
}
