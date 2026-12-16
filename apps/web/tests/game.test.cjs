const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sandbox = { assert };
for (const file of ['events.js', 'game-state.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8'), sandbox);
}
vm.runInNewContext(`
const testPlayers = Array.from({ length: 9 }, (_, i) => 'Spelare ' + (i + 1));
function check(state) {
  assert.equal(new Set(state.players).size, state.players.length);
  assert(state.players.includes(state.current));
  const counts = [state.middle, ...state.players.map(name => state.counts[name])];
  assert(counts.every(count => Number.isSafeInteger(count) && count >= 0));
  assert.equal(counts.reduce((sum, count) => sum + count, 0), state.total);
  assert(state.players.every(name => Number.isSafeInteger(state.skips[name]) && state.skips[name] >= 0));
}
function finish(plan, last = false) {
  let waiting = advancePlayablePlan(plan);
  let attempts = 0;
  while (waiting) {
    assert(++attempts < 10);
    waiting = advancePlayablePlan(plan, waiting.options[last ? waiting.options.length - 1 : 0]);
  }
  assert(plan.done);
  assert(plan.state.players.includes(plan.next));
  check(plan.state);
  return plan;
}
for (const category of categories) {
  assert.equal(category.events.length, 30);
  assert.equal(new Set(category.events.map(event => event.text)).size, 30);
  for (const event of category.events) {
    for (const n of [2, 3, 9]) for (const amount of [0, 1, 2, 7]) for (const last of [false, true]) {
      const state = createGame(testPlayers.slice(0, n));
      initializePackages(state, 100);
      state.players.forEach((name, index) => { state.counts[name] = index % 2 ? amount : amount + 1; });
      state.middle = state.total - Object.values(state.counts).reduce((sum, value) => sum + value, 0);
      state.current = state.players[n - 1];
      const before = JSON.stringify(state);
      const candidate = createEventPlan(state, event, state.players[0]);
      if (!canFinishPlan(candidate)) {
        assert.equal(JSON.stringify(state), before, 'Eligibility must not change live state');
        continue;
      }
      const plan = finish(candidate, last);
      assert.equal(JSON.stringify(state), before, 'Preview must not change live state');
      assert(!plan.text.includes('{'));
    }
  }
}
const state = createGame(['A', 'B', 'C']);
initializePackages(state, 12);
state.counts.A = 5;
state.counts.B = 2;
state.middle = 5;
const swap = finish(createEventPlan(state, { text: 'Byt plats', actions: [{ type: 'seats', with: 'other' }] }, 'C'));
assert.deepEqual(swap.state.players, ['C', 'B', 'A']);
assert.deepEqual(swap.state.counts, { A: 0, B: 2, C: 5 });
assert.equal(swap.next, 'B', 'Next person is preserved across a seat change');
assert.equal(state.counts.A, 5);
const repeated = finish(createEventPlan(state, { text: 'Igen', actions: [], effect: 'repeat' }, 'B'));
assert.equal(repeated.next, 'A');
const targeted = finish(createEventPlan(state, { text: 'Nästa', actions: [], effect: 'target' }, 'C'));
assert.equal(targeted.next, 'C');
const skipped = finish(createEventPlan(state, { text: 'Hoppa', actions: [], effect: 'skip' }, 'C'));
assert.equal(skipped.next, 'A');
const sparse = createGame(['A', 'B', 'C']);
initializePackages(sparse, 1);
sparse.counts.A = 1; sparse.middle = 0;
assert(!canFinishPlan(createEventPlan(sparse, categories[0].events[2], 'B')), 'Everyone passing requires every player to have a package');
assert(!canFinishPlan(createEventPlan(sparse, categories[1].events[1], 'B')), 'Empty middle must exclude taking packages');
const simultaneous = createGame(['A', 'B', 'C']);
initializePackages(simultaneous, 2);
simultaneous.counts.A = 2; simultaneous.middle = 0;
const passed = finish(createEventPlan(simultaneous, { text: 'Pass', actions: [{ type: 'pass', direction: 1, minimum: 2 }] }, 'B'));
assert.deepEqual(passed.state.counts, { A: 1, B: 1, C: 0 });
state.counts.C = 1; state.middle--;
const redistributed = finish(createEventPlan(state, { text: 'Dela', actions: [{ type: 'redistribute' }] }, 'B'));
assert.equal(redistributed.state.middle, 4);
updatePlayers(state, ['C', 'A', 'B']);
assert.equal(state.current, 'A');
assert.equal(state.counts.A, 5, 'Manual order changes keep counts with person');
updatePlayers(state, ['C', 'B', 'Ny']);
assert.equal(state.current, 'B');
assert.equal(state.middle, 9);
assert.equal(state.counts.Ny, 0);
check(state);
assert.throws(() => initializePackages(state, 3));
assert.throws(() => initializePackages(createGame(), -1));
assert.throws(() => initializePackages(createGame(), 1.5));
assert.throws(() => updatePlayers(state, ['A', 'a']));
const unusualNames = createGame(['__proto__', 'constructor']);
initializePackages(unusualNames, 2);
check(finish(createEventPlan(unusualNames, categories[1].events[0], 'constructor')).state);
const start = createGame(['A', 'B', 'C']);
initializePackages(start, 5);
const possible = event => canFinishPlan(createEventPlan(start, event, 'B'));
assert(!possible(categories[0].events[0]), 'Cannot give a package with empty hands');
assert(!possible(categories[0].events[8]), 'Opening requires at least one package');
assert(possible(categories[0].events[7]), 'Taking from middle must be available at start');
assert.equal(availableEvents(start, categories[2]).length, 2, 'Empty players get single-turn penalties instead of impossible gift missions');
assert(availableEvents(start, categories[2]).every(candidate => candidate.event.actions.some(action => action.type === 'skipTurn')));
assert(availableEvents(start, categories[1]).every(candidate => candidate.event.actions.some(action => action.type === 'seats'
  || (action.type === 'move' && action.from === null && action.to === 'self'))), 'Green start is drawing or seating');
assert(!possible(categories[1].events[16]), 'Optional empty exchange is not a possible mission');
start.counts.A = 1; start.middle = 4;
assert(possible(categories[0].events[8]));
assert.equal(finish(createEventPlan(start, categories[0].events[8], 'B')).state.counts.A, 1, 'Opening only affects physical packages');
assert(!possible(categories[2].events[5]), 'Giving two recipients requires two packages');
start.middle = 1; start.counts.C = 3;
assert(!possible(categories[1].events[1]), 'Taking two requires two packages in middle');
assert(!possible(categories[1].events[23]), 'Composite missions must be possible in full');
const validTargets = availableEvents(start, categories[1]).find(candidate => candidate.event === categories[1].events[5]);
assert.equal(validTargets, undefined, 'Do not steal while distributing the middle pile');
start.middle = 0; start.counts.C = 4;
assert.equal(gamePhase(start), 'exchange');
const exchangeTargets = availableEvents(start, categories[1]).find(candidate => candidate.event === categories[1].events[5]);
assert.deepEqual(exchangeTargets.others, ['C'], 'Named source must have packages in exchange phase');
const chooseSource = createEventPlan(start, categories[1].events[6], 'B');
assert.equal(advancePlayablePlan(chooseSource), null);
assert.equal(chooseSource.refs.a, 'C', 'Empty players must be excluded from choices');
const two = createGame(['A', 'B']);
initializePackages(two, 4); two.counts.A = 2; two.counts.B = 2; two.middle = 0;
assert(!canFinishPlan(createEventPlan(two, categories[0].events[18], 'B')), 'Two-seat transfer must not target self');
assert(!canFinishPlan(createEventPlan(two, categories[0].events[17], 'B')), 'Cannot choose two other people with two players');
const penaltyGame = createGame(['A', 'B', 'C']);
initializePackages(penaltyGame, 6);
const penalty = finish(createEventPlan(penaltyGame, categories[2].events[8], 'B'));
assert.equal(penaltyGame.skips.A, 0, 'Preview cannot register a penalty');
assert.equal(penalty.state.skips.A, 1);
assert.equal(penalty.next, 'B');
Object.assign(penaltyGame, penalty.state);
startTurn(penaltyGame, penalty.nextStart);
assert.equal(penaltyGame.current, 'B');
assert.equal(penaltyGame.skips.A, 1, 'Penalty waits for the player to come around');
startTurn(penaltyGame, followingPlayer(penaltyGame));
assert.equal(penaltyGame.current, 'C');
for (let i = 0; i < 5; i++) assert.equal(nextTurn(penaltyGame).player, 'B');
assert.equal(penaltyGame.skips.A, 1, 'Previews must not consume penalties');
assert.deepEqual(startTurn(penaltyGame, followingPlayer(penaltyGame)), ['A']);
assert.equal(penaltyGame.current, 'B');
assert.equal(penaltyGame.skips.A, 0);
penaltyGame.current = 'A';
recordPlayedTurn(penaltyGame);
const doublePenalty = finish(createEventPlan(penaltyGame, {text:'Old double penalty',actions:[{type:'skipTurn',who:'self',count:2}]}, 'B'));
assert.equal(doublePenalty.state.skips.A, 1);
Object.assign(penaltyGame, doublePenalty.state);
startTurn(penaltyGame, 'A');
assert.equal(penaltyGame.skips.A, 0);
startTurn(penaltyGame, 'A');
assert.equal(penaltyGame.skips.A, 0);
startTurn(penaltyGame, 'A');
assert.equal(penaltyGame.current, 'A');
penaltyGame.skips = { A: 1, B: 1, C: 1 };
penaltyGame.skipProtected = { A: false, B: false, C: false };
assert.equal(nextTurn(penaltyGame, 'B').player, 'B', 'All penalized players must eventually become eligible');
startTurn(penaltyGame, 'B');
assert.deepEqual(penaltyGame.skips, { A: 0, B: 0, C: 0 });
penaltyGame.skips.A = 1;
penaltyGame.skipProtected = { A: false, B: false, C: false };
penaltyGame.current = 'B';
const targetedMissions = availableEvents(penaltyGame, categories[0]).find(candidate => candidate.event === categories[0].events[28]);
assert(!targetedMissions.others.includes('A'), 'Named next spinner must not be serving a penalty');
const reseated = finish(createEventPlan(penaltyGame, categories[0].events[16], 'C'));
assert.equal(reseated.state.skips.A, 1, 'Penalty follows the person when seats change');
updatePlayers(penaltyGame, ['C', 'A', 'B']);
assert.equal(penaltyGame.skips.A, 1);
updatePlayers(penaltyGame, ['C', 'B']);
assert(!Object.hasOwn(penaltyGame.skips, 'A'), 'Removed players leave no pending penalty');
const balance = createGame(['A', 'B', 'C']);
initializePackages(balance, 10);
balance.counts.A = 3; balance.counts.B = 1; balance.counts.C = 4; balance.middle = 2;
const goodSeat = availableEvents(balance, categories[1]).find(candidate => candidate.event === categories[1].events[29]);
assert.deepEqual(goodSeat.others, ['C'], 'Green seat swap cannot lose packages');
const badSwap = availableEvents(balance, categories[2]).find(candidate => candidate.event === categories[2].events[26]);
assert(badSwap, 'Red may exchange with a poorer neighbor');
assert(!availableEvents(balance, categories[2]).some(candidate => candidate.event === categories[2].events[27]), 'Red must not exchange into a richer neighbor');
for (const n of [2, 3, 9]) {
  let simulated = createGame(testPlayers.slice(0, n));
  initializePackages(simulated, n * 2);
  for (let turn = 0; turn < 120; turn++) {
    recordPlayedTurn(simulated);
    const category = categories[turn % 3];
    const pool = availableEvents(simulated, category);
    assert(pool.length > 0, 'Each category must keep offering a playable event');
    const candidate = pool[turn % pool.length];
    const originalSkips = JSON.stringify(simulated.skips);
    const eventPlan = finish(createEventPlan(simulated, candidate.event, candidate.others[turn % candidate.others.length]), turn % 2 === 0);
    assert.equal(JSON.stringify(simulated.skips), originalSkips);
    simulated = eventPlan.state;
    startTurn(simulated, eventPlan.nextStart);
    check(simulated);
  }
}
assert.equal(fallbackEvents.length, 30);
assert.equal(new Set(fallbackEvents.map(event => event.text)).size, 30);
for (const n of [2, 9]) {
  const fallbackState = createGame(testPlayers.slice(0, n));
  initializePackages(fallbackState, 1);
  fallbackState.skips[fallbackState.players[1]] = 1;
  for (const current of fallbackState.players) {
    fallbackState.current = current;
    for (let index = 0; index < fallbackEvents.length; index++) {
      const rolls = [(index + 0.5) / 30, 0.99];
      const before = JSON.stringify(fallbackState);
      const plan = createFallbackPlan(fallbackState, () => rolls.shift());
      assert.equal(plan.event, fallbackEvents[index], 'Every fallback must be reachable');
      assert(plan.isFallback);
      assert.notEqual(plan.other, current);
      assert(!plan.text.includes('{'));
      assert.equal(plan.event.actions.length, 0);
      finish(plan);
      assert.equal(JSON.stringify({...plan.state,turnSkipped:[]}), before, 'Social missions change no counts or penalties; only transition metadata may be prepared');
      assert.equal(JSON.stringify(fallbackState), before, 'Fallback preview must not change live state');
    }
  }
}
`, sandbox);
console.log('OK: 90 missions, phase-aware choices, favorable/adverse swaps, future turn penalties, valid recipients and 360 simulated turns with conserved packages.');
console.log('OK: 30 unique fallback missions, all reachable, no package requirements or state changes, named recipient is always another player.');
