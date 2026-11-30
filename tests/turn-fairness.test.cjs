const assert = require('node:assert/strict');
const { page } = require('./browser.cjs');
let p=page();
p.sandbox.assert=assert;
p.run(`
resetGameSession(['A','B','C','D','E'],20);
function finishForTest(plan) {advancePlayablePlan(plan);assert(plan.done);return plan;}
const penalty={text:'Skip',actions:[{type:'skipTurn',who:'self',count:2}]};
let plan=finishForTest(createEventPlan(game,penalty,'B'));
assert.equal(plan.state.skips.A,1,'Even old double penalties are limited to one');
assert.equal(game.skips.A,0,'Previews cannot add penalties');
assert(!canFinishPlan(createEventPlan(plan.state,penalty,'B')),'Penalties cannot stack');
Object.assign(game,plan.state);
startTurn(game,'A');
assert.equal(game.current,'B');
assert.equal(game.skipProtected.A,true);
game.skips.A=1;
startTurn(game,'A');
assert.equal(game.current,'A','Protected player must get their turn');
assert.equal(game.skips.A,0);
assert(!canFinishPlan(createEventPlan(game,penalty,'B')),'Protection lasts until an actual ordinary spin');
recordPlayedTurn(game);
assert(canFinishPlan(createEventPlan(game,penalty,'B')));
resetGameSession(['A','B','C','D','E'],20);
plan=finishForTest(createEventPlan(game,categories[0].events[27],'B'));
assert.deepEqual(plan.state.turnSkipped,['B','C']);
Object.assign(game,plan.state);startTurn(game,plan.nextStart);recordPlayedTurn(game);
assert.equal(game.current,'D');
assert(game.skipProtected.B && game.skipProtected.C);
assert(!canFinishPlan(createEventPlan(game,categories[0].events[28],'C')),'A jump cannot bypass protected B');
plan=finishForTest(createEventPlan(game,categories[0].events[28],'B'));
assert.deepEqual(plan.state.turnSkipped,['E','A'],'Protected B can be the destination');
Object.assign(game,plan.state);startTurn(game,plan.nextStart);
assert.equal(game.current,'B');
recordPlayedTurn(game);
assert.equal(game.skipProtected.B,false);
assert(game.skipProtected.C,'One player spinning does not clear another player\u2019s protection');

for(const target of ['B','C','D','E']) {
  resetGameSession(['A','B','C','D','E'],20);
  plan=finishForTest(createEventPlan(game,categories[0].events[16],target));
  assert.equal(plan.next,'B','Every seat swap preserves the original next player');
  assert.deepEqual(plan.state.turnSkipped,[]);
}
resetGameSession(['A','B','C','D','E'],20);
game.skips.B=1;
plan=finishForTest(createEventPlan(game,categories[0].events[16],'D'));
assert.equal(plan.next,'C','An already planned next player is kept even with existing penalties');
assert.deepEqual(plan.state.turnSkipped,['B']);
Object.assign(game,plan.state);startTurn(game,plan.nextStart);
assert.equal(game.current,'C');assert.equal(game.skips.B,0);assert(game.skipProtected.B);
resetGameSession(['A','B','C','D','E'],20);
game.counts.A=1;game.middle=19;
plan=finishForTest(createEventPlan(game,categories[2].events[29],'E'));
assert.equal(plan.next,'B','Giving a gift cannot transfer the next turn');
assert.deepEqual(plan.state.turnSkipped,[]);

resetGameSession(['A','B','C'],12);
assignSecretMission(game,()=>0);
plan=finishForTest(createEventPlan(game,categories[0].events[27],'B'));
Object.assign(game,plan.state);
completeSecretRoundProgress(game,plan.nextStart,game.turnSkipped);startTurn(game,plan.nextStart);
assert.equal(readySecretMission(game).owner,'A','A full-table explicit jump completes the spy round');
resetGameSession(['A','B','C','D'],12);
game.current='D';assignSecretMission(game,()=>0);game.current='A';
plan=finishForTest(createEventPlan(game,categories[0].events[16],'D'));
Object.assign(game,plan.state);
completeSecretRoundProgress(game,plan.nextStart,game.turnSkipped);startTurn(game,plan.nextStart);
assert(game.secretMissions[0].remaining.includes('B'),'Seating movement cannot falsely count B as having passed');
assert.equal(game.current,'B');
saveSession();
`);
p=page({storage:p.storage});
assert.equal(p.run('game.current'),'B');
p.run("game.skipProtected.B=true;saveSession()");
p=page({storage:p.storage});
assert.equal(p.run('game.skipProtected.B'),true);
// Restoring a legacy queue preserves the game but reduces old two-turn penalties.
let saved=JSON.parse(p.storage.get(p.run('GameStorage.key')));
delete saved.game.skipProtected;delete saved.game.turnSkipped;saved.game.skips.B=2;
p.storage.set(p.run('GameStorage.key'),JSON.stringify(saved));
p=page({storage:p.storage});
assert.equal(p.run('GameStorage.error'),null);
assert.equal(p.run('game.skips.B'),1);
// A bonus spin does not end protection, an ordinary spin does.
p.run("resetGameSession(['A','B'],12);game.skipProtected.A=true;game.counts.B=1;game.middle=11;game.secretReward={owner:'A',donors:['B']};wheelMode='reward';setWheelFields(rewardWheelFields(game.secretReward))");
p.get('#spin').click();
p.frame(100);
assert.equal(p.run('game.skipProtected.A'),true);
p.get('#next').click();p.get('#spin').click();
assert.equal(p.run('game.skipProtected.A'),false);
// Already saved package-plus-turn-transfer missions receive the new rule too.
p.run("resetGameSession(['A','B','C','D','E'],20);game.counts.A=1;game.middle=19;pendingEvent=createEventPlan(game,{text:'Ge och hoppa',actions:[{type:'move',from:'self',to:'other'}],effect:'target'},'E');advancePlayablePlan(pendingEvent);next.disabled=false;saveSession()");
saved=JSON.parse(p.storage.get(p.run('GameStorage.key')));
for (const state of [saved.game,saved.pendingEvent.state]) {delete state.skipProtected;delete state.turnSkipped;}
delete saved.pendingEvent.normalNext;delete saved.pendingEvent.normalSkipped;
p.storage.set(p.run('GameStorage.key'),JSON.stringify(saved));
p=page({storage:p.storage});
assert.equal(p.run('GameStorage.error'),null);
assert.equal(p.run('pendingEvent.next'),'B');
p.get('#next').click();p.get('#event-confirm').click();p.get('#next').click();
assert.equal(p.run('game.current'),'B');
assert.equal(p.run('game.counts.E'),1,'A legacy preview transfers its gift only once');
console.log('OK: Single automatic skip, protection across penalties/jumps/reloads/rewards, original next player after every seat swap, no gift-related jumps, and correct spy rounds.');
