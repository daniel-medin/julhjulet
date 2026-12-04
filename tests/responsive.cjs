// Actual Chromium layout checks, using CDP and Node's built-ins without test dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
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
  document.querySelector('#setup-welcome-next').click(); check('players');
  for (const name of defaultPlayers) {
    input('#setup-player-name', name);
    document.querySelector('#setup-players').requestSubmit();
  }
  check('player roster');
  document.querySelector('#setup-players-next').click(); check('packages');
  input('#setup-package-count', '36'); document.querySelector('#setup-packages').requestSubmit(); check('rounds');
  document.querySelector('#setup-rounds').requestSubmit(); check('summary');
  document.querySelector('#setup-start').click();
  result.textContent = '2 spelare till höger om dig hoppas över: Ylva, Milla. Nästa snurr: Oto. Gör uppdraget runt bordet och bekräfta sedan händelsen.';
  check('board');
  const wheelBox = document.querySelector('.wheel').getBoundingClientRect();
  if (Math.abs(wheelBox.width - wheelBox.height) > 1 || wheelBox.right > innerWidth + 1) throw new Error('Wheel must fit and stay circular');
  const beforeScroll = scrollY;
  document.querySelector('#skip-player').click();
  if (Math.abs(scrollY - beforeScroll) > 1) throw new Error('Turn strip must not scroll the entire page');
  for (const id of ['manage-settings','manage-players','manage-packages']) {
    if(id==='manage-players') {updatePlayers(game,['X'.repeat(30),...game.players.slice(1)]);renderPlayers();}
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
  advancePlayablePlan(pendingEvent); renderEvent(); eventDialog.showModal(); check('event dialog'); eventDialog.close(); pendingEvent = null;
  beginSecretMission(); check('private prompt');
  document.querySelector('#secret-ready').click(); check('private text');
  document.querySelector('#secret-read').click();
  game.secretMissions.forEach(m => {m.remaining=[];});showReadySecret(); check('assessment');
  secretAssessment.close();game.secretMissions=[];
  game.spinsPlayed=game.spinLimit;maybeFinishGame();check('final opening');
  document.querySelector('#confirm-final-opening').click();check('results');
  document.querySelector('#end-wrapped').click();check('wrapped');
  if(document.querySelectorAll('.wrapped-card').length!==5 || document.querySelectorAll('.wrapped-stat-row').length!==25) throw new Error('Wrapped content lost');
  resetGameSession(Array.from({length:20},(_,i)=>'Spelare ' + (i+1)),36);
  game.current=game.players[19]; renderPlayers();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  check('20 players');
  const strip=document.querySelector('#turn-scroll').getBoundingClientRect(), outline=document.querySelector('#turn-outline').getBoundingClientRect();
  if(outline.left<strip.left-2 || outline.right>strip.right+2)throw new Error('Active player must stay visible');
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
        await evaluate("resetGameSession(defaultPlayers,36);window.scrollTo(0,0)");
        const {cssContentSize}=await page('Page.getLayoutMetrics');
        const result=await page('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1}});
        fs.writeFileSync(process.env.RESPONSIVE_SCREENSHOT.replace(/\.png$/,`-${width}.png`),Buffer.from(result.data,'base64'));
      }
      process.stdout.write(`OK: ${width}x${height}, ${count} screens/states, wheel physics unchanged.\n`);
    }
    await page('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await evaluate("resetGameSession(['A','B'],12);const beforeResizeStep=stepWheel;stepWheel=(state,seconds,geometry)=>{window.spinGeometry=geometry;return beforeResizeStep(state,seconds,geometry);};spin.click();window.resizeSpin=activeSpin;new Promise(resolve=>requestAnimationFrame(resolve))");
    await page('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    const duringResize=await evaluate("new Promise(resolve=>requestAnimationFrame(()=>resolve({moving:!!activeSpin,sameSpin:activeSpin===window.resizeSpin,spins:game.spinsPlayed,geometry:window.spinGeometry,markerWidth:document.querySelector('#turn-outline').style.width,playerWidth:document.querySelector('#turn-list').children[0].offsetWidth+'px'})))");
    assert(duringResize.moving);assert.equal(duringResize.spins,1);assert.deepEqual(duringResize.geometry,geometry);
    assert(duringResize.sameSpin);assert.equal(duringResize.markerWidth,duringResize.playerWidth);
    await evaluate('resetWheel()');
    process.stdout.write('OK: Resize during a moving wheel preserves the active spin and physics.\n');
    await send('Browser.close').catch(()=>{});
  } finally {
    ws?.close();browser?.kill();server.close();
    // Only the exact temporary profile created by this process may be removed.
    if(path.resolve(profile).startsWith(path.join(os.tmpdir(),'julhjulet-responsive-'))) fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
  }
}
if (require.main === module) runInBrowser().catch(error=>{console.error(error);process.exitCode=1;});
module.exports = { runInBrowser };
