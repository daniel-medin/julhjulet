const assert = require('node:assert/strict');
const { page } = require('./browser.cjs');
const p = page();
p.sandbox.assert = assert;
p.run(`
resetGameSession(['A','B','C'],20);
function isDraw(plan) {
  return plan.event.actions.some(action => action.type==='move' && action.from===null && action.to==='self');
}
function drawRate(category) {
  let draws=0;
  for(let i=0;i<1000;i++) {
    let calls=0;
    const plan=resolveEvent(category,()=>calls++===0?(i+0.5)/1000:0.5);
    assert(canFinishPlan(plan));
    if(isDraw(plan))draws++;
  }
  return draws/1000;
}
assert.equal(categories[0].icon,'✨');
assert.equal(categories[1].icon,'🎁');
assert.equal(drawRate(categories[0]),0.95,'Yellow strongly favors distribution at start');
assert.equal(drawRate(categories[1]),0.95,'Green strongly favors distribution at start');
game.middle=10;game.counts.A=3;game.counts.B=3;game.counts.C=4;
assert.equal(drawRate(categories[0]),0.775,'Weight tapers as middle empties');
assert.equal(drawRate(categories[1]),0.775);
game.middle=0;game.counts.A=10;
assert.equal(drawRate(categories[0]),0);
assert.equal(drawRate(categories[1]),0);
game.middle=1;game.counts.A=9;
game.counts.B=5;game.counts.C=5;
assert(Math.abs(drawRate(categories[0])-0.6625)<0.001,'Last package still gets a distribution preference');
for(let i=0;i<100;i++)assert(!isDraw(resolveEvent(categories[2],()=>i/100)),'Red cannot become a draw');
const onlyDraw={id:'neutral',events:[categories[0].events[7]]};
assert(isDraw(resolveEvent(onlyDraw,()=>0.999)),'Only playable draw is always selected');
const onlyOther={id:'neutral',events:[categories[0].events[14]]};
assert(!isDraw(resolveEvent(onlyOther,()=>0)),'Missing draw group does not break selection');
`);
console.log('OK: Distribution favored 95% at start, tapered weights, valid plans, empty middle, single groups and swapped icons.');
