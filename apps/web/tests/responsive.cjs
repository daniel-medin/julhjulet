// Actual Chromium layout checks, using CDP and Node's built-ins without test dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..', 'public');
const chrome = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(file => fs.existsSync(file));
if (!chrome) throw new Error('Set CHROME_PATH to a Chromium browser executable.');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'julhjulet-responsive-'));
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html');
  res.end(fs.readFileSync(file));
});

async function checkScreens() {
  const checks = [];
  const check = label => {
    if (document.documentElement.scrollWidth > innerWidth + 2) throw new Error(`${label}: horizontal page overflow ${document.documentElement.scrollWidth} > ${innerWidth}`);
    checks.push(label);
  };
  const input = (id, value) => {
    const element = document.querySelector(id); element.value = value;
    element.dispatchEvent(new Event('input', {bubbles:true}));
  };
  RoomManager.enabled = false;
  resetGameSession(); showRoomLanding(); check('landing');
  document.querySelector('#room-screen').hidden = true;
  startNewGameWizard(); check('welcome');
  const setup = document.querySelector('#setup-screen');
  const page = document.querySelector('.welcome');
  if (getComputedStyle(setup).backgroundImage !== 'none' || Math.abs(page.clientWidth - document.documentElement.clientWidth) > 1) {
    throw new Error('Setup must use a full-width page background');
  }
  document.querySelector('#setup-welcome-next').click(); check('wheel choice');
  document.querySelector('#setup-wheel-no').click(); check('players');
  for (const name of Array.from({ length: 9 }, (_, i) => 'Spelare ' + (i + 1))) {
    input('#setup-player-name', name);
    document.querySelector('#setup-players').requestSubmit();
  }
  check('player roster');
  document.querySelector('#setup-players-next').click(); check('packages');
  input('#setup-package-count', '36'); document.querySelector('#setup-packages').requestSubmit(); check('rounds');
  document.querySelector('#setup-rounds').requestSubmit(); check('summary');
  document.querySelector('#setup-start').click();
  if (result.getClientRects().length) throw new Error('The task card must be hidden before the first spin');
  result.textContent = '2 spelare till höger om dig hoppas över: Spelare 2, Spelare 3. Nästa snurr: Spelare 4. Gör uppdraget runt bordet och bekräfta sedan händelsen.';
  check('board');
  const wheelBox = document.querySelector('.wheel').getBoundingClientRect();
  if (Math.abs(wheelBox.width - wheelBox.height) > 1 || wheelBox.right > innerWidth + 1) throw new Error('Wheel must fit and stay circular');
  if (innerWidth > 1100 && innerHeight >= 680 && innerWidth > innerHeight) {
    const board = document.querySelector('#play-screen').getBoundingClientRect();
    const card = document.querySelector('#turn-list li').getBoundingClientRect();
    if (board.width !== innerWidth ||
        Math.abs(wheelBox.x + wheelBox.width / 2 - innerWidth / 2) > 1 ||
        Math.abs(wheelBox.y + wheelBox.height / 2 - innerHeight / 2) > 1) {
      throw new Error('The board must have full width and the wheel must be centered in the viewport');
    }
    if (card.width > 220 || Math.abs((card.top - wheelBox.bottom) - (innerHeight - card.bottom)) > 1) {
      throw new Error('The player cards must be compact and centered in the space below the wheel');
    }
  }
  const detailsButton = document.querySelector('#show-event-details');
  const menuToggle = document.querySelector('#header-menu-toggle');
  const compact = innerWidth <= 600;
  const openMenu = () => {
    if (compact && menuToggle.getAttribute('aria-expanded') === 'false') menuToggle.click();
  };
  if (compact) {
    if (!menuToggle.getClientRects().length || detailsButton.getClientRects().length) throw new Error('Small screens must start with a collapsed hamburger menu');
    openMenu();
    menuToggle.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}));
    if (detailsButton.getClientRects().length || document.activeElement !== menuToggle) throw new Error('Escape must close the hamburger menu and restore focus');
    openMenu();
    if (!document.querySelector('#sound-toggle').getClientRects().length) throw new Error('Sound must be accessible in the open hamburger menu');
  } else if (menuToggle.getClientRects().length) throw new Error('Large screens must keep the header buttons visible');
  if (!detailsButton.getClientRects().length || detailsButton.nextElementSibling !== managePlayers
    || !detailsButton.closest('header') || eventDetails.open) throw new Error('Details must be available before Players in the header');
  const beforeScroll = scrollY;
  const firstHeading = turnHeading.textContent;
  if (!skipPlayer.getClientRects().length || skipPlayer.nextElementSibling !== detailsButton) throw new Error('Skip must appear before Details in the header');
  skipPlayer.click();
  const followingHeading = turnHeading.textContent;
  if (!turnHeadings.includes(firstHeading) || !turnHeadings.includes(followingHeading)
    || followingHeading === firstHeading) throw new Error('The turn heading must change when a player is skipped');
  if (Math.abs(scrollY - beforeScroll) > 1) throw new Error('Turn strip must not scroll the entire page');
  for (const id of ['manage-settings','manage-players','manage-packages']) {
    if(id==='manage-players') {updatePlayers(game,['X'.repeat(30),...game.players.slice(1)]);renderPlayers();}
    openMenu();
    document.querySelector('#' + id).click();
    const dialog = document.querySelector('dialog[open]');
    if (id === 'manage-settings') document.querySelector('#reset-game').click();
    const box = dialog.getBoundingClientRect();
    if (box.left < -1 || box.right > innerWidth + 1 || box.top < -1 || box.bottom > innerHeight + 1) throw new Error(`${id}: dialog outside viewport`);
    if(dialog.scrollWidth > dialog.clientWidth + 2) throw new Error(`${id}: dialog content overflows horizontally`);
    dialog.scrollTop = dialog.scrollHeight;
    check(id); dialog.close();
  }
  pendingEvent = createEventPlan(game,categories[1].events[0],followingPlayer(game));
  renderEvent();
  const missionSanta = document.querySelector('.mission-santa');
  await missionSanta.querySelector('img').decode();
  if (!missionSanta.getClientRects().length || result.closest('.event-dialogue') !== document.querySelector('#category').parentElement) throw new Error('Santa must present both the mission title and instructions');
  if (turnHeading.textContent !== followingHeading) throw new Error('The turn heading must remain stable while an event is pending');
  if (document.querySelector('#category').textContent !== pendingEvent.event.title
    || !eventReveal.hidden) throw new Error('Reduced motion must show the mission title and instructions immediately');
  const nextBox = next.getBoundingClientRect();
  if (next.textContent !== 'Nästa' || !nextBox.width || spin.getClientRects().length || eventDetails.open || document.querySelector('dialog[open]')) throw new Error('Normal stops must replace Snurra with Nästa without a dialog');
  if (Math.abs(nextBox.left + nextBox.width / 2 - wheelBox.left - wheelBox.width / 2) > 1) throw new Error('Nästa must be centered on the wheel');
  openMenu();
  detailsButton.focus();
  detailsButton.click(); check('event details');
  const expectedNext = pendingEvent.next;
  const middleBefore = game.middle;
  if (!eventDetails.open) throw new Error('Event details did not open');
  eventDetails.querySelector('button').click();
  if (eventDetails.open || document.activeElement !== (compact ? menuToggle : detailsButton)) throw new Error('Closing details must restore focus to the header button');
  next.click();
  if (pendingEvent || game.current !== expectedNext || game.middle !== middleBefore - 1) throw new Error('Nästa must register the mission and advance the turn');
  if (turnHeading.textContent === followingHeading) throw new Error('Nästa must give the following turn a different heading');
  if (result.getClientRects().length) throw new Error('An ordinary turn handoff must not show a spin reminder');
  if (turnLines.length !== 200 || new Set(turnLines).size !== 200 || !turnLines.includes(playerSpeech.textContent)
    || playerSpeech.previousElementSibling.id !== 'player') throw new Error('Nästa must show one of 200 different lines by the new player');
  check('turn speech');
  if (next.getClientRects().length || !spin.getClientRects().length || document.activeElement !== spin) throw new Error('Snurra must return with focus for the following turn');
  openMenu();
  detailsButton.click();
  if (!eventDetails.open || !eventDetails.querySelector('#event-content').textContent.includes('Senaste vanliga slaget')) throw new Error('The previous event must remain available between turns');
  eventDetails.querySelector('button').click();
  beginSecretMission(); check('private prompt');
  const scene = document.querySelector('.secret-scene');
  const portrait = scene.querySelector('img');
  await portrait.decode();
  const checkSecretFrame = () => {
    const box = scene.getBoundingClientRect();
    if (Math.abs(box.left + box.width / 2 - innerWidth / 2) > 2
      || Math.abs(box.top + box.height / 2 - innerHeight / 2) > 2) throw new Error('Spy scene must be centered');
  };
  checkSecretFrame();
  const secretText = document.querySelector('#secret-description');
  if (!secretText.hidden || secretText.textContent) throw new Error('The task must stay private until revealed');
  document.querySelector('#secret-ready').click(); check('private text');
  checkSecretFrame();
  document.querySelector('#secret-read').click();
  if (!secretText.hidden || secretText.textContent) throw new Error('The task must clear when leaving the spy screen');
  game.secretMissions.forEach(m => {m.remaining=[];});showReadySecret(); check('assessment');
  secretAssessment.close();game.secretMissions=[];
  game.spinsPlayed=game.spinLimit;maybeFinishGame();check('final opening');
  document.querySelector('#confirm-final-opening').click();check('results');
  document.querySelector('#share-results').click();check('share results');
  document.querySelector('#share-dialog').close();
  document.querySelector('#end-wrapped').click();check('wrapped');
  document.querySelector('#share-wrapped').click();check('share wrapped');
  document.querySelector('#share-dialog').close();
  if(document.querySelectorAll('.wrapped-card').length!==5 || document.querySelectorAll('.wrapped-stat-row').length!==25) throw new Error('Wrapped content lost');
  resetGameSession(Array.from({length:20},(_,i)=>'Spelare ' + (i+1)),36);
  game.current=game.players[19]; renderPlayers();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  check('20 players');
  const strip=document.querySelector('#turn-scroll').getBoundingClientRect(), outline=document.querySelector('#turn-outline').getBoundingClientRect();
  if(outline.left<strip.left-2 || outline.right>strip.right+2 || outline.top<strip.top-2 || outline.bottom>strip.bottom+2)throw new Error('Active player must stay visible');
  const playerCards = [...document.querySelectorAll('#turn-list li')];
  const columns = compact ? 2 : innerWidth <= 1100 ? 3 : playerCards.length;
  if (playerCards.filter(card => card.offsetTop === playerCards[0].offsetTop).length !== columns) throw new Error('Player cards must wrap at the correct breakpoint');
  return checks.length;
}

async function runInBrowser(task) {
  let browser, ws;
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    browser=spawn(chrome,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check','--disable-extensions','about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
    const address=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Browser startup timed out')),15000);
      let output='';browser.stderr.on('data',data=>{output+=data;const match=output.match(/DevTools listening on (ws:\/\/[^\s]+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
      browser.once('error',reject);
    });
    ws=new WebSocket(address);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
    let serial=0;const pending=new Map();
    ws.addEventListener('message',event=>{const message=JSON.parse(event.data);const task=pending.get(message.id);if(!task)return;pending.delete(message.id);clearTimeout(task.timer);message.error?task.reject(new Error(message.error.message)):task.resolve(message.result);});
    const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++serial;const timer=setTimeout(()=>{pending.delete(id);reject(new Error(method+' timed out'));},15000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params,sessionId}));});
    const {targetId}=await send('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
    const page=(method,params)=>send(method,params,sessionId);
    const evaluate=async expression=>{const answer=await page('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(answer.exceptionDetails)throw new Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);return answer.result?.value;};
    await page('Page.enable');
    await page('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await page('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
    for(let i=0;i<100;i++){if(await evaluate("typeof RoomManager !== 'undefined' && typeof getWheelSnapshot === 'function'"))break;await new Promise(resolve=>setTimeout(resolve,50));}
    if (task) {
      await task({ page, evaluate });
      await send('Browser.close').catch(()=>{});
      return;
    }
    let geometry=null, angle=null;
    for(const [width,height] of [[320,740],[390,844],[768,1024],[844,390],[1024,768],[1280,720],[1920,1080]]){
      await page('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
      const count=await evaluate(`(${checkScreens.toString()})()`);
      const spin=await evaluate(`(async()=>{resetGameSession(['A','B'],12);Math.random=()=>0.5;const original=stepWheel;stepWheel=(state,seconds,geometry)=>{window.spinGeometry=geometry;return original(state,seconds,geometry);};spin.click();await new Promise(resolve=>{function tick(){if(activeSpin)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});stepWheel=original;return {geometry:window.spinGeometry,angle:rotation,spins:game.spinsPlayed};})()`);
      assert.equal(spin.spins,1);
      if(geometry){assert.deepEqual(spin.geometry,geometry,'Viewport must not change wheel physics');assert.equal(spin.angle,angle,'Same start must settle identically on every screen');}
      geometry=spin.geometry;angle=spin.angle;
      if(process.env.RESPONSIVE_SCREENSHOT){
        await evaluate("resetGameSession(Array.from({ length: 9 }, (_, i) => 'Spelare ' + (i + 1)),36);window.scrollTo(0,0)");
        const {cssContentSize}=await page('Page.getLayoutMetrics');
        const result=await page('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1}});
        fs.writeFileSync(process.env.RESPONSIVE_SCREENSHOT.replace(/\.png$/,`-${width}.png`),Buffer.from(result.data,'base64'));
      }
      process.stdout.write(`OK: ${width}x${height}, ${count} screens/states, wheel physics unchanged.\n`);
    }
    await page('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    const speechDuringSpin = await evaluate("resetGameSession(['A','B'],12);const beforeResizeStep=stepWheel;stepWheel=(state,seconds,geometry)=>{window.spinGeometry=geometry;return beforeResizeStep(state,seconds,geometry);};showTurnSpeech();spin.click();window.resizeSpin=activeSpin;new Promise(resolve=>requestAnimationFrame(()=>resolve(playerSpeech.textContent)))");
    assert.equal(speechDuringSpin, '', 'The line goes away as soon as the next spin starts');
    assert.deepEqual(await evaluate("[spinLabel.textContent, result.getClientRects().length]"), ['...', 0], 'The center dots must stay visible and the event card hidden during the spin');
    assert.equal(await evaluate('spinComments.length'),200);
    assert.equal(await evaluate('new Set(spinComments).size'),200);
    const firstComment = await evaluate('spinComment.textContent');
    assert(await evaluate('spinComments.includes(spinComment.textContent) && !!spinComment.getClientRects().length'));
    assert.equal(await evaluate("document.querySelector('.mission-santa').getClientRects().length"), 0, 'Santa only appears after a spin');
    await page('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    const duringResize=await evaluate("new Promise(resolve=>requestAnimationFrame(()=>resolve({moving:!!activeSpin,sameSpin:activeSpin===window.resizeSpin,spins:game.spinsPlayed,geometry:window.spinGeometry,markerWidth:document.querySelector('#turn-outline').style.width,playerWidth:document.querySelector('#turn-list').children[0].offsetWidth+'px'})))");
    assert(duringResize.moving);assert.equal(duringResize.spins,1);assert.deepEqual(duringResize.geometry,geometry);
    assert(duringResize.sameSpin);assert.equal(duringResize.markerWidth,duringResize.playerWidth);
    const nextComment = await evaluate(`new Promise(resolve => {
      const first = ${JSON.stringify(firstComment)};
      function tick() {
        if (!activeSpin || spinComment.textContent !== first) resolve(spinComment.textContent);
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    })`);
    assert(nextComment && nextComment !== firstComment,'A longer spin must rotate to another comment');
    await evaluate('resetWheel()');
    assert.equal(await evaluate('spinLabel.textContent'), 'Snurra', 'The label should return after reset');
    assert.equal(await evaluate('spinComment.textContent'), '', 'Reset must clear the spin comment');
    process.stdout.write('OK: Resize during a moving wheel preserves the active spin and physics.\n');
    const reveal = await evaluate(`(() => {
      resetGameSession(['A','B'],12);
      showEvent(categories[1]);
      return {
        animating: !eventReveal.hidden,
        scrambled: eventReveal.textContent !== result.textContent,
        title: document.querySelector('#category').textContent,
        expectedTitle: pendingEvent.event.title,
        instruction: result.textContent
      };
    })()`);
    assert(reveal.animating && reveal.scrambled);
    assert.equal(reveal.title,reveal.expectedTitle);
    const revealedInstruction = await evaluate(`new Promise(resolve => {
      function tick() {
        if (eventReveal.hidden) resolve(result.textContent);
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    })`);
    assert.equal(revealedInstruction,reveal.instruction,'The scramble must leave the actual instruction intact');
    await send('Browser.close').catch(()=>{});
  } finally {
    ws?.close();browser?.kill();server.close();
    // Only the exact temporary profile created by this process may be removed.
    if(path.resolve(profile).startsWith(path.join(os.tmpdir(),'julhjulet-responsive-'))) fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
  }
}
if (require.main === module) runInBrowser().catch(error=>{console.error(error);process.exitCode=1;});
module.exports = { runInBrowser };
