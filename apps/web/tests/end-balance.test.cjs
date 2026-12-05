const assert = require('node:assert/strict');
const { page } = require('./browser.cjs');
let p = page();
p.sandbox.assert=assert;
p.run(`
resetGameSession(['A','B','C'],20);
game.middle=10;game.counts.A=3;game.counts.B=3;game.counts.C=4;
assert(availableEvents(game,categories[1]).some(c=>c.event.actions.some(a=>a.type==='open') && !c.event.actions.some(a=>a.type==='move')),'Green allows standalone opening during distribution');
function drawRateAt(spin) {
  game.spinsPlayed=spin;
  let draws=0;
  for(let i=0;i<1000;i++) {
    let calls=0;
    const plan=resolveEvent(categories[1],()=>calls++===0?(i+0.5)/1000:0.5);
    if(plan.event.actions.some(a=>a.type==='move' && a.from===null && a.to==='self'))draws++;
    assert(canFinishPlan(plan));
  }
  return draws/1000;
}
assert.equal(drawRateAt(90),0.775);
assert.equal(drawRateAt(91),0.98,'Last 10% favors taking remaining gifts');
game.middle=0;game.counts.A=7;game.counts.B=7;game.counts.C=6;
let openings=0;
for(let i=0;i<1000;i++) {
  let calls=0;
  const plan=resolveEvent(categories[0],()=>calls++===0?(i+0.5)/1000:0.5);
  if(plan.event.actions.some(a=>['open','openAll'].includes(a.type)))openings++;
}
assert.equal(openings,450,'Opening gets a deliberate 45% chance after distribution');
game.middle=1;game.counts.A=0;game.counts.B=10;game.counts.C=9;
let calls=0;
const plan=resolveEvent(categories[0],()=>[0.999,0,0.2,0.5][calls++]??0.5);
assert(plan.event.actions.some(a=>['open','openAll'].includes(a.type)),'An empty-handed player can get opening for others');
assert(canFinishPlan(plan));

resetGameSession(['A','B','C'],12);
game.counts.A=5;game.middle=7;
const history=[];
awardConsolation(game,()=>{
  history.push(Math.min(...game.players.map(n=>game.counts[n])));
  return 0;
});
assert.equal(game.middle,0);
assert.equal(game.counts.A,5,'Leader receives no consolation while others have less');
assert.equal(game.counts.B+game.counts.C,7);
assert(Math.abs(game.counts.B-game.counts.C)<=1);
assert.equal(game.consolation.reduce((sum,p)=>sum+p.count,0),7);
const once=JSON.stringify(game);
awardConsolation(game,()=>0.99);
assert.equal(JSON.stringify(game),once,'Consolation is idempotent');
assert(GameStorage.validGame(game));
resetGameSession(['A','B','C'],8,1);
game.spinsPlayed=1;
assignSecretMission(game,()=>0);
maybeFinishGame();
assert.equal(game.middle,8,'Assessments precede consolation');
`);
p.get('#secret-no').click();
p.get('#confirm-final-opening').click();
assert.equal(p.run('game.middle'),0);
assert.equal(p.run('game.finished'),true);
assert.match(p.get('#end-middle').textContent,/Tröstpris/);
const counts=p.run('JSON.stringify(game.counts)');
const stats=p.run('JSON.stringify(game.stats)');
p=page({storage:p.storage});
assert.equal(p.run('JSON.stringify(game.counts)'),counts);
assert.equal(p.run('JSON.stringify(game.stats)'),stats,'Refresh does not duplicate prizes or statistics');
assert.equal(p.run('game.consolation.reduce((s,p)=>s+p.count,0)'),8);
p.get('#end-settings').click();p.get('#spin-limit').value='2';p.get('#spin-settings').emit('submit');
assert.equal(p.run('game.consolation.length'),0,'Continue keeps gifts but clears the previous award announcement');
assert.equal(p.run('JSON.stringify(game.counts)'),counts);
p.run('game.counts.A--;game.middle++;game.spinsPlayed=2;maybeFinishGame()');
p.get('#confirm-final-opening').click();
assert.equal(p.run('game.middle'),0);
assert.equal(p.run('game.consolation.reduce((s,p)=>s+p.count,0)'),1);
const saved=JSON.parse(p.storage.get(p.run('GameStorage.key')));
delete saved.game.consolation;
p.storage.set(p.run('GameStorage.key'),JSON.stringify(saved));
p=page({storage:p.storage});
assert.equal(p.run('GameStorage.error'),null,'Old saves migrate');
assert.equal(p.run('game.middle'),0);
p.run('resetGameSession()');
assert.equal(p.run('game.consolation.length'),0);
console.log('OK: More opening missions, 98% final-phase distribution, valid opening for others, fair consolation lottery, secret ordering, exactly-once reload, continuation and legacy saves.');
