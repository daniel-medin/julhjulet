const assert = require('node:assert/strict');
const { page } = require('./browser.cjs');
function setup(names) {
  const p = page();
  p.run(`initializePackages(game,36);updatePlayers(game,${JSON.stringify(names)});nextStart=followingPlayer(game);nextName=nextTurn(game,nextStart).player;renderPlayers();beginSecretMission();secretRevealDeadline=0;updateSecretCountdown();`);
  p.get('#secret-read').click();
  p.get('#next').click();
  return p;
}
function confirmNormal(p) {
  p.run(`pendingEvent=createEventPlan(game,categories[1].events[0],followingPlayer(game));spin.disabled=true;managePlayers.disabled=true;next.disabled=false;`);
  p.get('#next').click();
  p.get('#event-confirm').click();
}
for (const names of [['A','B'], ['A','B','C'], ['Daniel','Ylva','Milla','Oto','Aoi','Inger','Kenth','Joel','Eri']]) {
  let p = setup(names);
  for (let i = 1; i < names.length; i++) {
    assert.equal(p.run('game.current'), names[i]);
    confirmNormal(p);
    if (i < names.length - 1) {
      assert(!p.get('#secret-assessment').open, 'Do not assess early');
      p.get('#next').click();
    }
  }
  assert(p.get('#secret-assessment').open, 'Prompt immediately when last mission is confirmed, before another Next click');
  assert(p.run('turnCompleted'));
  p = page({storage:p.storage});
  assert(p.get('#secret-assessment').open, 'Restore prompt even when last normal turn is complete');
  p.get('#secret-no').click();
  assert(p.run('turnCompleted'), 'Keep last participant completed after NO');
  assert(p.get('#spin').disabled, 'NO must not give last participant another spin');
  p.get('#next').click();
  assert.equal(p.run('game.current'), names[0]);
}
const reward = setup(['A','B','C']);
confirmNormal(reward);reward.get('#next').click();confirmNormal(reward);
assert(reward.get('#secret-assessment').open);
reward.get('#secret-yes').click();
assert.equal(reward.run('wheelMode'), 'reward');
reward.run('handleWheelResult(wheelFields[0])');
reward.get('#next').click();
assert.equal(reward.run('game.current'), 'A', 'After reward continue directly with next ordinary participant');
assert(!reward.get('#spin').disabled);
assert.equal(reward.run('game.counts.A'), 1);
const extra = setup(['A','B','C']);
extra.run("pendingEvent=createEventPlan(game,{text:'Igen',actions:[],effect:'repeat'},'A');next.disabled=false;");
extra.get('#next').click();extra.get('#event-confirm').click();extra.get('#next').click();
assert.equal(extra.run('game.current'), 'B');
assert(!extra.get('#secret-assessment').open, 'Extra spin must not skip the remaining participant');
confirmNormal(extra);extra.get('#next').click();confirmNormal(extra);
assert(extra.get('#secret-assessment').open);
const skipped = setup(['A','B','C']);
skipped.run('game.skips.C=1');
confirmNormal(skipped);
assert(!skipped.get('#secret-assessment').open);
skipped.get('#next').click();
assert(skipped.get('#secret-assessment').open, 'Skipped last participant completes round');
const jumped = setup(['A','B','C','D']);
jumped.run("pendingEvent=createEventPlan(game,categories[0].events[27],'A');next.disabled=false;");
jumped.get('#next').click();jumped.get('#event-confirm').click();jumped.get('#next').click();
assert(jumped.get('#secret-assessment').open, 'Explicit jump completes bypassed participants');
const simultaneous = setup(['A','B']);
simultaneous.run('beginSecretMission();secretRevealDeadline=0;updateSecretCountdown()');
simultaneous.get('#secret-read').click();
assert(simultaneous.get('#secret-assessment').open, 'Reading a new secret also completes the older round');
assert.equal(simultaneous.run('readySecretMission(game).owner'), 'A');
simultaneous.get('#secret-no').click();
assert.equal(simultaneous.run('game.secretMissions[0].owner'), 'B');
const legacy = setup(['A','B']);
legacy.run("turnCompleted=true;next.disabled=false;saveSession()");
const migrated = page({storage:legacy.storage});
assert(migrated.get('#secret-assessment').open, 'Existing completed turns must prompt after upgrading and reloading');
console.log('OK: Secret assessment appears on final confirmation with 2, 3 and 9 players, survives reload, and YES/NO resume the correct turn.');
