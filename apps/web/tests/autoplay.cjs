const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { page } = require('./browser.cjs');

function randomGenerator(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let result = Math.imul(value ^ value >>> 15, value | 1);
    result ^= result + Math.imul(result ^ result >>> 7, result | 61);
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

function autoplay({ spins = 100, seed = 20261130, names = Array.from({ length: 9 }, (_, i) => 'Spelare ' + (i + 1)), packages = 36 } = {}) {
  assert(Number.isInteger(spins) && spins > 0 && spins <= 10000);
  assert(Number.isInteger(seed));
  const random = randomGenerator(seed);
  const decisions = randomGenerator(seed ^ 0x12345678);
  const storage = new Map();
  const report = { seed, requestedSpins: spins, status: 'running', normalSpins: 0, rewardSpins: 0,
    reloads: 0, frames: 0, secretLandings: 0, assessments: 0, success: 0, failure: 0,
    choices: 0, categories: {}, trace: [] };
  const models = new Map();
  const checkpoints = new Set();
  const missedSinceSpin = new Set();
  let p;
  let lastSpinCategory;
  let framesThisSpin = 0;

  function state() {
    return p.run(`({ game: cloneGame(game), mode: wheelMode, completed: turnCompleted,
      resume: resumePending, nextStart, pending: pendingEvent ? {
        done: pendingEvent.done, waiting: pendingEvent.waiting, text: pendingEvent.text, nextStart: pendingEvent.nextStart,
        preview: cloneGame(pendingEvent.state)
      } : null, motion: activeSpin ? {...activeSpin} : null,
      reading: secretToReveal?.owner ?? null, fields: wheelFields.map(field => field.name ?? field.id),
      rotation, spinDisabled: spin.disabled, nextDisabled: next.disabled })`);
  }

  function record(type, details = {}) {
    report.trace.push({ spin: report.normalSpins, type, ...details });
  }

  function attach() {
    p.sandbox.onAutoplayStop = info => {
      const before = state();
      const expected = Math.floor(((360 - before.rotation % 360) % 360) / (360 / before.fields.length));
      assert.equal(info.field, before.fields[expected], 'Outcome must match the resting angle');
      lastSpinCategory = info.mode === 'normal' ? info.field : null;
      if (info.mode === 'normal') missedSinceSpin.delete(before.game.current);
      report.categories[info.mode === 'reward' ? 'reward' : info.field] =
        (report.categories[info.mode === 'reward' ? 'reward' : info.field] ?? 0) + 1;
      if (info.field === 'secret') report.secretLandings++;
      if (info.mode === 'reward') {
        const reward = before.game.secretReward;
        assert(reward.donors.includes(info.field));
        assert.notEqual(reward.owner, info.field);
        assert(before.game.counts[info.field] > 0);
      }
      record('wheel-stop', { actor: before.game.current, mode: info.mode, field: info.field });
    };
    p.run(`{
      const originalStop = handleWheelResult;
      handleWheelResult = field => {
        onAutoplayStop({mode: wheelMode, field: field.name ?? field.id});
        return originalStop(field);
      };
    }`);
  }

  function reload(reason) {
    const before = state();
    p.emitWindow('beforeunload');
    p = page({ storage, reducedMotion: false, random });
    attach();
    const after = state();
    assert.equal(JSON.stringify(after.game), JSON.stringify(before.game), 'Reload must preserve game state');
    if (before.motion) assert.equal(JSON.stringify(after.motion), JSON.stringify(before.motion), 'Reload must preserve speed and angle');
    assert.equal(p.run('GameStorage.error'), null);
    report.reloads++;
    record('reload', { reason });
  }

  function noteCompleted(name) {
    models.forEach(model => model.delete(name));
  }

  function noteAdvance(before) {
    if (!before.completed) return;
    const { game, nextStart } = before;
    noteCompleted(game.current);
    game.turnSkipped.forEach(name => {
      assert(!missedSinceSpin.has(name), name + ' cannot be skipped twice before spinning');
      missedSinceSpin.add(name);
      noteCompleted(name);
    });
    const expectedSkips = { ...game.skips };
    const expectedProtection = { ...game.skipProtected };
    game.turnSkipped.forEach(name => { expectedSkips[name]=0;expectedProtection[name]=true; });
    let index = game.players.indexOf(nextStart);
    while (expectedSkips[game.players[index]] > 0 && !expectedProtection[game.players[index]]) {
      const name = game.players[index];
      expectedSkips[name]=0;
      expectedProtection[name]=true;
      assert(!missedSinceSpin.has(name), name + ' cannot serve consecutive turn penalties');
      missedSinceSpin.add(name);
      noteCompleted(name);
      index = (index + 1) % game.players.length;
    }
    expectedSkips[game.players[index]]=0;
    p.get('#next').click();
    const after = state();
    assert.equal(after.game.current, game.players[index], 'Wrong participant after turn transition');
    assert.equal(JSON.stringify(after.game.skips), JSON.stringify(expectedSkips), 'Wrong turn penalty consumption');
  }

  function check() {
    const current = state();
    assert.equal(current.game.spinsPlayed, report.normalSpins, 'Game spin counter must match actual ordinary spins');
    if (current.game.spinsPlayed >= current.game.spinLimit && !current.motion && !current.pending
      && !current.reading && !current.game.secretReward && !current.resume) {
      models.forEach(model => model.clear());
    }
    assert(p.run('GameStorage.validGame(game)'), 'Invalid package, player, penalty or secret state');
    assert.equal(current.game.total, packages);
    for (const mission of current.game.secretMissions) {
      if (!models.has(mission.owner)) models.set(mission.owner,
        new Set(current.game.players.filter(name => name !== mission.owner)));
      assert.equal([...mission.remaining].sort().join('|'), [...models.get(mission.owner)].sort().join('|'),
        `Secret round progress is wrong for ${mission.owner}`);
    }
    assert.equal(current.game.secretMissions.length, models.size);
    if (current.pending?.done && lastSpinCategory === 'good') {
      assert(current.pending.preview.counts[current.game.current] >= current.game.counts[current.game.current], 'Green must not lose packages');
    }
    if (current.pending?.done && lastSpinCategory === 'bad') {
      assert(current.pending.preview.counts[current.game.current] <= current.game.counts[current.game.current], 'Red must not gain packages');
    }
    const raw = storage.get('julhjulet.session.v1');
    if (raw) assert(p.run('GameStorage.validSession(JSON.parse(localStorage.getItem(GameStorage.key)))'), 'Saved session cannot be reloaded');
    const due = [...models.values()].some(model => model.size === 0);
    if (due && !current.motion && !current.pending && !current.reading && !current.game.secretReward && !current.resume) {
      assert(p.get('#secret-assessment').open, 'Secret assessment prompt is missing after one round');
    }
    return current;
  }

  try {
    p = page({ storage, reducedMotion: false, random });
    attach();
    if (names) p.run(`updatePlayers(game, ${JSON.stringify(names)});nextStart=followingPlayer(game);nextName=nextTurn(game,nextStart).player;renderPlayers();`);
    p.get('#manage-packages').click();
    p.get('#package-count').value = String(packages);
    p.get('#package-setup').emit('submit');
    p.run(`game.spinLimit=${spins};renderPlayers();saveSession();`);
    for (let actions = 0; actions < spins * 1500 + 100; actions++) {
      const current = check();
      if (current.game.finished) {
        assert(current.game.finalOpeningConfirmed, 'The final opening must be confirmed before finishing');
        assert.equal(current.game.middle, 0, 'No gifts may remain in the middle after consolation');
        assert.equal(report.normalSpins, spins, 'Game must finish at the configured number of spins');
        report.status = 'passed';
        report.final = { current: current.game.current, middle: current.game.middle,
          counts: current.game.counts, consolation: current.game.consolation, openingConfirmed: current.game.finalOpeningConfirmed,
          activeSecrets: current.game.secretMissions.length, finished: true };
        return report;
      }
      if (p.get('#final-opening').open) {
        assert.equal(current.game.middle, 0);
        assert.equal(current.game.secretMissions.length, 0);
        p.get('#confirm-final-opening').click();
        record('final-opening-confirmed');
        continue;
      }
      if (current.motion) {
        assert(++framesThisSpin <= 700, 'Wheel did not settle within 70 simulated seconds');
        p.frame(p.clock.value + 100);
        report.frames++;
        if (report.normalSpins % 17 === 0 && framesThisSpin === 20 && !checkpoints.has(`motion-${report.normalSpins}`)) {
          checkpoints.add(`motion-${report.normalSpins}`);
          reload('under snurr');
        }
        continue;
      }
      if (p.get('#secret-dialog').open) {
        p.get('#secret-ready').click();
        assert(!p.get('#secret-read').hidden);
        noteCompleted(current.game.current);
        p.get('#secret-read').click();
        assert.equal(p.get('#secret-description').textContent, '', 'Private mission text must be removed');
        record('secret-read', { actor: current.game.current });
        continue;
      }
      if (p.get('#secret-assessment').open) {
        const owner = current.game.secretMissions.find(mission => mission.remaining.length === 0)?.owner;
        assert(owner && models.get(owner).size === 0, 'Secret assessment appeared too early');
        const success = report.assessments % 2 === 0;
        report.assessments++;
        report[success ? 'success' : 'failure']++;
        models.delete(owner);
        p.get(success ? '#secret-yes' : '#secret-no').click();
        record('secret-assessment', { owner, success });
        continue;
      }
      if (current.pending) {
        if (report.normalSpins % 10 === 0 && !checkpoints.has(`event-${report.normalSpins}`)) {
          checkpoints.add(`event-${report.normalSpins}`);
          reload('väntande uppdrag');
        }
        if (current.pending.waiting) {
          const options = current.pending.waiting.options;
          const choice = options[Math.floor(decisions() * options.length)];
          p.get('#event-choice').value = choice;
          report.choices++;
          record('choice', { actor: current.game.current, choice });
        } else {
          assert(current.pending.done);
          noteCompleted(current.game.current);
          record('mission-confirmed', { actor: current.game.current, mission: current.pending.text });
          const preview = current.pending.preview;
          if (preview.spinsPlayed < preview.spinLimit &&
            !preview.secretMissions.some(mission => mission.remaining.every(name => name === preview.current))) {
            noteAdvance({ game: preview, nextStart: current.pending.nextStart, completed: true });
            continue;
          }
        }
        p.get('#next').click();
        continue;
      }
      if (current.resume || (current.completed && current.mode !== 'reward')) {
        if (current.completed && current.game.spinsPlayed < current.game.spinLimit) noteAdvance(current);
        else p.get('#next').click();
        continue;
      }
      if (!current.spinDisabled) {
        assert(current.mode === 'reward' || report.normalSpins < spins, 'Game must not allow another ordinary spin after the limit');
        if (current.mode === 'reward') report.rewardSpins++;
        else report.normalSpins++;
        framesThisSpin = 0;
        p.get('#spin').click();
        continue;
      }
      throw new Error('Deadlock: no spin, actionable mission, secret dialog or turn transition');
    }
    throw new Error('Test player exceeded the action limit');
  } catch (error) {
    report.status = 'failed';
    report.error = error.message;
    report.lastSave = storage.get('julhjulet.session.v1') ? JSON.parse(storage.get('julhjulet.session.v1')) : null;
    error.report = report;
    throw error;
  }
}

if (require.main === module) {
  const spins = Number(process.argv[2] ?? 100);
  const seed = Number(process.argv[3] ?? 20261130);
  const output = path.join(__dirname, 'autoplay-report.json');
  try {
    const report = autoplay({ spins, seed });
    fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
    const { trace, final, ...summary } = report;
    console.log(JSON.stringify({ ...summary, report: output, final }, null, 2));
  } catch (error) {
    fs.writeFileSync(output, JSON.stringify(error.report ?? { status: 'failed', error: error.message }, null, 2) + '\n');
    console.error(error.stack);
    console.error(`Seed: ${seed}. Report: ${output}`);
    process.exitCode = 1;
  }
}

module.exports = { autoplay };
