const assert = require('node:assert/strict');
const { page } = require('./browser.cjs');
function setup({ limit = 100, reducedMotion = true } = {}) {
  const p = page({ random: () => 0.5, reducedMotion });
  p.run("initializePackages(game,15);updatePlayers(game,['A','B','C']);nextStart=followingPlayer(game);nextName=nextTurn(game,nextStart).player;renderPlayers();saveSession();");
  p.get('#manage-settings').click();
  p.get('#spin-limit').value = String(limit);
  p.get('#spin-settings').emit('submit');
  return p;
}
function drain(p) {
  for (let i = 0; i < 1000; i++) {
    if (p.frames.length) { p.frame(p.clock.value + 100); continue; }
    if (p.get('#final-opening').open) { p.get('#confirm-final-opening').click(); continue; }
    if (p.get('#secret-dialog').open) {
      p.clock.value += 10000; p.run('updateSecretCountdown()'); p.get('#secret-read').click(); continue;
    }
    if (p.get('#secret-assessment').open) { p.get('#secret-no').click(); continue; }
    if (p.get('#event-dialog').open) {
      p.run("if(pendingEvent.waiting)document.querySelector('#event-choice').value=pendingEvent.waiting.options[0]");
      p.get('#event-confirm').click(); continue;
    }
    if (p.run('pendingEvent !== null || resumePending || turnCompleted') && !p.get('#next').disabled) { p.get('#next').click(); continue; }
    return;
  }
  throw new Error('Could not finish pending turn');
}
let p = page();
assert.equal(p.run('game.spinLimit'), 100);
p.get('#skip-player').click();
assert.equal(p.run('game.current'), 'Ylva');
assert.equal(p.run('game.spinsPlayed'), 0);
p = setup();
const before = p.run('JSON.stringify(game.counts)');
p.get('#skip-player').click();
assert.equal(p.run('game.current'), 'B');
assert.equal(p.run('JSON.stringify(game.counts)'), before);
assert.equal(p.run('game.spinsPlayed'), 0);
assert.equal(p.run('game.skips.A'), 0);
p.run('game.skips.A=1');
p.run('game.skipProtected.A=false');
p.get('#skip-player').click();
assert.equal(p.run('game.current'), 'C');
p.get('#skip-player').click();
assert.equal(p.run('game.current'), 'B');
assert.equal(p.run('game.skips.A'), 0);
p = page({storage:p.storage,random:()=>0.5});
assert.equal(p.run('game.current'), 'B');
assert.equal(p.run('game.spinsPlayed'), 0);
p.get('#spin').click();
assert(p.get('#skip-player').disabled);
p.get('#skip-player').emit('click');
assert.equal(p.run('game.current'), 'B', 'Cannot skip mid-spin');
assert.equal(p.run('game.spinsPlayed'), 1);

p = setup({limit:2});
p.get('#spin').click();
drain(p);
assert.equal(p.run('game.spinsPlayed'), 1);
assert(!p.run('game.finished'));
p.get('#spin').click();
drain(p);
assert.equal(p.run('game.spinsPlayed'), 2);
assert(p.run('game.finished'));
assert(p.get('#spin').disabled && p.get('#skip-player').disabled);
p.get('#spin').click();
assert.equal(p.run('game.spinsPlayed'), 2, 'No extra spin after the limit');
p = page({storage:p.storage,random:()=>0.5});
assert(p.run('game.finished'));
p.get('#manage-settings').click();
assert.equal(p.get('#spin-limit').value, 2);
p.get('#spin-limit').value = '1.5';p.get('#spin-settings').emit('submit');
assert.equal(p.run('game.spinLimit'), 2);
p.get('#spin-limit').value = '10001';p.get('#spin-settings').emit('submit');
assert.equal(p.run('game.spinLimit'), 2);
p.get('#spin-limit').value = '4';p.get('#spin-settings').emit('submit');
assert(!p.run('game.finished'));
drain(p);
assert(!p.get('#spin').disabled);
p.get('#spin').click();drain(p);
assert.equal(p.run('game.spinsPlayed'), 3);
p.get('#manage-settings').click();p.get('#spin-limit').value='1';p.get('#spin-settings').emit('submit');
p.get('#confirm-final-opening').click();
assert(p.run('game.finished'));
assert.equal(p.run('game.spinsPlayed'), 3);

p = setup({limit:3,reducedMotion:false});
p.get('#spin').click();p.frame(300);
p = page({storage:p.storage});
assert.equal(p.run('game.spinsPlayed'), 1, 'Resuming a spin does not increment the counter');
drain(p);
assert.equal(p.run('game.spinsPlayed'), 1);

p = setup({limit:1});
p.run('game.spinsPlayed=1;turnCompleted=true;assignSecretMission(game);game.counts.B=1;game.middle=14;maybeFinishGame()');
assert(p.get('#secret-assessment').open, 'Assess unfinished secrets at limit');
p.get('#secret-yes').click();
assert.equal(p.run('wheelMode'), 'reward');
p.get('#spin').click();
assert.equal(p.run('game.spinsPlayed'), 1, 'Reward does not consume a game spin');
p.frame(17);
assert.equal(p.run('game.counts.A'), 1);
p.get('#next').click();
if (p.get('#final-opening').open) p.get('#confirm-final-opening').click();
assert(p.run('game.finished'));
assert.equal(p.run('game.spinsPlayed'), 1);

p = setup({limit:1});
p.run("assignSecretMission(game);game.current='B';assignSecretMission(game);game.current='A';game.spinsPlayed=1;turnCompleted=true;maybeFinishGame()");
assert(p.get('#secret-assessment').open);
p.get('#secret-no').click();
if (p.get('#final-opening').open) p.get('#confirm-final-opening').click();
assert(p.get('#secret-assessment').open, 'Assess every remaining mission');
p.get('#secret-no').click();
if (p.get('#final-opening').open) p.get('#confirm-final-opening').click();
assert(p.run('game.finished'));
assert.equal(p.run('game.secretMissions.length'), 0);

p = setup();
p.run("game.spinsPlayed=1;pendingEvent=createEventPlan(game,categories[1].events[0],'B');spin.disabled=true;managePlayers.disabled=true;next.disabled=false;");
p.get('#next').click();
p.get('#manage-settings').click();p.get('#spin-limit').value='2';p.get('#spin-settings').emit('submit');
p.get('#event-confirm').click();
assert.equal(p.run('game.spinLimit'), 2, 'Pending preview must not overwrite settings');
assert.equal(p.run('game.spinsPlayed'), 1);

p = setup();
const oldSave = JSON.parse(p.storage.get('julhjulet.session.v1'));
for (const field of ['spinLimit','spinsPlayed','finished']) delete oldSave.game[field];
p.storage.set('julhjulet.session.v1', JSON.stringify(oldSave));
p = page({storage:p.storage});
assert.equal(p.run('GameStorage.error'), null);
assert.equal(p.run('game.spinLimit'), 100);
assert.equal(p.run('game.spinsPlayed'), 0);
assert.equal(p.run('game.total'), 15);
p.get('#manage-settings').click();p.get('#reset-game').click();p.get('#confirm-reset').click();
assert.equal(p.run('game.spinLimit'), 100);
assert.equal(p.run('game.spinsPlayed'), 0);
console.log('OK: One-time manual skips preserve gifts/counters, limits persist, ordinary spins count once, reward/resumed spins do not, end-game secrets finish and old saves migrate.');
