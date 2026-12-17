const assert = require('node:assert/strict');
const http = require('node:http');
const { runInBrowser } = require('./responsive.cjs');

async function waitFor(evaluate, expression) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await evaluate(expression)) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.fail(`Browser did not reach: ${expression}`);
}

async function main() {
  let wheelStatus = { spin: 8, boot: 1, moving: false, field: 1, landedField: 1 };
  let wheelResponds = true;
  let statusRequests = 0;
  let buzzerSupported = true;
  let buzzerTurn = null;
  let pressedTurn = null;
  const wheelServer = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/buzzer') {
      assert.equal(request.method, 'POST');
      assert.equal(request.headers['x-julhjulet-tv'], undefined);
      const { turn, ready } = Object.fromEntries(url.searchParams);
      assert.match(turn, /^[0-9a-f]{16}$/);
      assert.match(ready, /^[01]$/);
      if (!buzzerSupported) {
        response.writeHead(404, { 'Access-Control-Allow-Origin': request.headers.origin ?? '*' });
        response.end();
        return;
      }
      if (ready === '1') buzzerTurn = turn;
      else if (turn === buzzerTurn) buzzerTurn = null;
      response.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': request.headers.origin ?? '*',
      });
      response.end(JSON.stringify({ pressed: ready === '1' && turn === pressedTurn }));
      return;
    }
    assert.equal(url.pathname, '/status');
    statusRequests++;
    response.writeHead(wheelResponds ? 200 : 503, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': request.headers.origin ?? '*',
    });
    response.end(JSON.stringify(wheelStatus));
  });
  await new Promise(resolve => wheelServer.listen(0, '127.0.0.1', resolve));
  try {
    await runInBrowser(async ({ evaluate, page }) => {
      const address = `127.0.0.1:${wheelServer.address().port}`;
      assert.equal(await evaluate(`(async () => {
        const original = window.fetch;
        try {
          document.documentElement.dataset.tv = 'tizen';
          window.fetch = (url, options) => options.headers['X-Julhjulet-TV'];
          return await requestPhysicalBuzzer('http://julhjulet.local/buzzer', '0000000000000000', false);
        } finally {
          window.fetch = original;
          delete document.documentElement.dataset.tv;
        }
      })()`), '1');
      await page('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await evaluate("document.querySelector('#create-room').click()");
      await waitFor(evaluate, "typeof setupDraft !== 'undefined' && setupDraft?.step === 0");
      await evaluate("document.querySelector('#setup-welcome-next').click()");
      assert(await evaluate("!document.querySelector('#setup-wheel-choice').hidden && document.querySelector('#setup-physical').hidden"));
      await evaluate(`(() => {
        document.querySelector('#setup-wheel-yes').click();
        const fetchLocal = window.fetch;
        window.fetch = (url, options) => url === 'http://julhjulet.local/status'
          ? window.wheelLookup() : fetchLocal(url, options);
        window.wheelLookup = () => Promise.resolve(Response.json({ field: 1 }));
        window.searchWheel = document.querySelector('#setup-physical-search');
        searchWheel.click();
      })()`);
      await waitFor(evaluate, "setupPhysicalFeedback.textContent.includes('Hittade inget')");
      assert.equal(await evaluate('setupPhysicalAddress.value'), '');
      await evaluate(`(() => {
        window.wheelLookup = () => fetch('http://${address}/status');
        searchWheel.click();
      })()`);
      await waitFor(evaluate, "setupPhysicalFeedback.textContent.includes('Fält 1')");
      assert.deepEqual(await evaluate('[setupPhysicalAddress.value, GameStorage.load().setup.physicalWheelInput]'),
        ['julhjulet.local', 'julhjulet.local']);
      await evaluate(`(() => {
        window.wheelLookup = () => new Promise(resolve => { window.completeLookup = resolve; });
        searchWheel.click();
        setupPhysicalAddress.value = '${address}';
        setupPhysicalAddress.dispatchEvent(new Event('input'));
        completeLookup(Response.json(${JSON.stringify(wheelStatus)}));
      })()`);
      assert.deepEqual(await evaluate('[setupPhysicalAddress.value, setupPhysicalFeedback.textContent]'), [address, '']);
      wheelResponds = false;
      wheelStatus = { error: 'Check the AS5600 wiring and magnet position' };
      await evaluate(`(() => {
        document.querySelector('#setup-physical-back').click();
        document.querySelector('#setup-wheel-yes').click();
        document.querySelector('#setup-physical-test').click();
      })()`);
      await waitFor(evaluate, "setupPhysicalFeedback.textContent.includes('AS5600')");
      wheelResponds = true;
      wheelStatus = { spin: 8, boot: 1, moving: false, field: 1, landedField: 1 };
      await evaluate(`(() => {
        window.wheelLookup = () => Promise.reject(new Error('No mDNS'));
        setupPhysicalAddress.value = '';
        setupPhysicalAddress.dispatchEvent(new Event('input'));
        searchWheel.click();
      })()`);
      await waitFor(evaluate, "setupPhysicalFeedback.textContent.includes('Fält 1')");
      assert.equal(await evaluate('setupPhysicalAddress.value'), address);
      assert(await evaluate("!document.querySelector('#setup-physical').hidden && document.documentElement.scrollWidth <= innerWidth"));
      const boundaries = [2408, 2088, 1760, 1300, 880, 651, 413, 76, 3821, 3479, 3135, 2789];
      await evaluate("document.querySelector('#setup-physical-calibrate').click()");
      assert(await evaluate(`wheelCalibrationDialog.open
        && wheelCalibrationInstruction.textContent.includes('svarta fält 12 och gula fält 1')
        && wheelCalibrationDialog.scrollWidth <= wheelCalibrationDialog.clientWidth
        && wheelCalibrationDiagram.getContext('2d').getImageData(240, 240, 1, 1).data[3] === 255`));

      wheelStatus = { ...wheelStatus, raw: boundaries[0], moving: true };
      await evaluate('wheelCalibrationCapture.click()');
      await waitFor(evaluate, "wheelCalibrationFeedback.textContent.includes('Hjulet rör sig')");
      wheelStatus = { ...wheelStatus, moving: false };
      await evaluate('wheelCalibrationCapture.click()');
      await waitFor(evaluate, 'wheelCalibrationSession.readings.length === 1');
      await evaluate('wheelCalibrationCapture.click()');
      await waitFor(evaluate, "wheelCalibrationFeedback.textContent.includes('för nära')");

      for (let index = 1; index < boundaries.length; index++) {
        wheelStatus = { ...wheelStatus, raw: boundaries[index] };
        await evaluate('wheelCalibrationCapture.click()');
        await waitFor(evaluate, `wheelCalibrationSession.readings.length === ${index + 1}`);
      }
      assert.equal(await evaluate('wheelCalibrationCapture.textContent'), 'Spara kalibrering');
      await evaluate('wheelCalibrationBack.click()');
      await evaluate('wheelCalibrationCapture.click()');
      await waitFor(evaluate, 'wheelCalibrationSession.readings.length === 12');
      await evaluate('wheelCalibrationCapture.click()');
      await waitFor(evaluate, '!wheelCalibrationDialog.open');
      assert.deepEqual(await evaluate(`JSON.parse(localStorage.getItem(wheelCalibrationKey('http://${address}/status')))`), boundaries);
      assert.deepEqual(await evaluate(`(() => {
        const samples = ${JSON.stringify(boundaries)};
        const ascending = samples.map(raw => (4096 - raw) % 4096);
        const calibration = wheelCalibrationFromReadings(ascending);
        return [
          ...ascending.map(raw => calibratedWheelField(calibration, raw, 0)),
          calibratedWheelField(calibration, (ascending[0] + 4095) % 4096, 0),
        ];
      })()`), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12]);
      wheelStatus = { ...wheelStatus, raw: 795 };
      await evaluate("document.querySelector('#setup-physical-test').click()");
      await waitFor(evaluate, "setupPhysicalFeedback.textContent.includes('Fält 5')");

      const confirmKey = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32 };
      await evaluate("document.querySelector('#setup-physical-buzzer').focus()");
      await page('Input.dispatchKeyEvent', { ...confirmKey, type: 'rawKeyDown' });
      await page('Input.dispatchKeyEvent', { ...confirmKey, type: 'keyUp' });
      assert.deepEqual(await evaluate('[setupPhysicalBuzzer.checked, GameStorage.load().setup.physicalBuzzerEnabled]'), [true, true]);
      await evaluate(`(() => {
        document.querySelector('#setup-physical-form').requestSubmit();
        for (const name of ['Anna', 'Bo']) {
          document.querySelector('#setup-player-name').value = name;
          document.querySelector('#setup-players').requestSubmit();
        }
        document.querySelector('#setup-players-next').click();
        document.querySelector('#setup-packages').requestSubmit();
        document.querySelector('#setup-rounds').requestSubmit();
        document.querySelector('#setup-start').click();
      })()`);
      await waitFor(evaluate, '!physicalSpinPrompt.hidden');
      assert(await evaluate(`(() => {
        const bounds = physicalSpinPrompt.getBoundingClientRect();
        return physicalSpinPrompt.textContent === 'Snurra Julhjulet' && physicalWheelStatus.hidden
          && parseFloat(getComputedStyle(physicalSpinPrompt).fontSize) >= 32
          && Math.abs((bounds.left + bounds.right) / 2 - innerWidth / 2) < 2;
      })()`));
      assert.equal(await evaluate('GameStorage.load().physicalBuzzerEnabled'), true);
      assert.deepEqual(await evaluate(`({
        spins: game.spinsPlayed, motion: getWheelSnapshot().motion, endpoint: GameStorage.load().physicalWheelAddress,
        wheelVisible: !!wheel.getClientRects().length, spinVisible: !!spin.getClientRects().length,
      })`), { spins: 0, motion: null, endpoint: `http://${address}/status`, wheelVisible: false, spinVisible: false });

      await page('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
      await evaluate(`openSettings(); document.querySelector('#physical-settings-address').value = '';
        document.querySelector('#physical-settings-search').click()`);
      assert(await evaluate("document.querySelector('#physical-settings-buzzer').checked"));
      await waitFor(evaluate, "document.querySelector('#physical-settings-feedback').textContent.includes('Fält 5')");
      assert.equal(await evaluate("document.querySelector('#physical-settings-address').value"), address);
      await evaluate("document.querySelector('#physical-settings-calibrate').click()");
      assert(await evaluate('settingsDialog.open && wheelCalibrationDialog.open'));
      wheelStatus = { ...wheelStatus, raw: boundaries[0] + 30, spin: 9 };
      assert.equal(await evaluate('document.activeElement.id'), 'wheel-calibration-capture');
      await page('Input.dispatchKeyEvent', { ...confirmKey, type: 'rawKeyDown' });
      await page('Input.dispatchKeyEvent', { ...confirmKey, type: 'keyUp' });
      await waitFor(evaluate, 'wheelCalibrationSession.readings.length === 1');
      await evaluate("document.querySelector('#wheel-calibration-cancel').click()");
      assert.deepEqual(await evaluate(`[settingsDialog.open, wheelCalibrationDialog.open, game.spinsPlayed,
        readWheelCalibration('http://${address}/status').origin]`), [true, false, 0, boundaries[0]]);
      await evaluate("document.querySelector('#physical-settings').requestSubmit()");
      await waitFor(evaluate, "physicalWheelPoll?.baseline?.spin === 9");

      await evaluate(`(() => {
        playerSpeech.textContent = turnLines[0];
        window.physicalTestTicks = 0;
        const tick = AudioManager.tick.bind(AudioManager);
        AudioManager.tick = strength => {
          window.physicalTestTicks++;
          tick(strength);
        };
      })()`);
      wheelStatus = { ...wheelStatus, moving: true, field: 2 };
      await waitFor(evaluate, 'physicalWheelMoving');
      assert.deepEqual(await evaluate('[physicalSpinPrompt.hidden, physicalWheelStatus.hidden]'), [true, true]);
      assert.deepEqual(await evaluate('[game.spinsPlayed, skipPlayer.disabled]'), [0, true]);
      assert(await evaluate(`(() => {
        const bounds = spinComment.getBoundingClientRect();
        return spinComment.textContent === turnLines[0] && !playerSpeech.getClientRects().length
          && parseFloat(getComputedStyle(spinComment).fontSize) >= 48
          && Math.abs((bounds.left + bounds.right) / 2 - innerWidth / 2) < 2;
      })()`));
      await waitFor(evaluate, 'window.physicalTestTicks >= 3');
      await evaluate('AudioManager.setMuted(true)');
      const mutedTicks = await evaluate('window.physicalTestTicks');
      await new Promise(resolve => setTimeout(resolve, 2700));
      assert.equal(await evaluate('window.physicalTestTicks'), mutedTicks);
      assert.equal(await evaluate('spinComment.textContent'), await evaluate('turnLines[0]'));
      await evaluate('AudioManager.setMuted(false)');
      await waitFor(evaluate, `window.physicalTestTicks > ${mutedTicks}`);
      buzzerSupported = false;
      wheelStatus = { ...wheelStatus, spin: 10, moving: false, raw: 795, landedRaw: 1938, landedField: 1 };
      await waitFor(evaluate, 'game.spinsPlayed === 1 && !!pendingEvent');
      assert.equal(await evaluate('spinComment.textContent'), '');
      assert.equal(await evaluate('physicalWheelTickTimer'), null);
      assert.equal(await evaluate('eventCard.dataset.category'), 'good');
      assert.deepEqual(await evaluate(`[
        document.querySelector('#mission-player-name').textContent,
        document.querySelector('#mission-player-avatar').getAttribute('src'),
      ]`), ['Anna', 'avatars/1.png']);
      assert.deepEqual(await evaluate('[physicalWheelStatus.hidden, physicalWheelStatus.textContent]'),
        [false, 'Hjulet stannade på grönt!']);
      assert(await evaluate('!next.disabled && next.hidden && !next.getClientRects().length'));
      const readLayout = `() => {
        const rect = id => document.getElementById(id).getBoundingClientRect();
        const player = document.querySelector('.mission-player').getBoundingClientRect();
        const card = document.querySelector('.event-dialogue').getBoundingClientRect();
        return {
          centered: Math.abs((rect('category').left + rect('category').right) / 2 - innerWidth / 2) < 2,
          playerLabel: player.width > 0 && player.left > card.left && player.left < card.left + 50
            && player.bottom < rect('category').top,
          ordered: rect('result').bottom < rect('wheel-stage').top
            && rect('wheel-stage').bottom < rect('turn-scroll').top,
          turnCard: !document.querySelector('.game-info').getClientRects().length
            && document.querySelector('#turn-list [aria-current="true"] span').textContent === 'Anna',
          counts: ['physical-package-count', 'physical-spin-count'].every(id => document.getElementById(id).closest('header')),
          fits: document.documentElement.scrollWidth <= innerWidth,
        };
      }`;
      assert.deepEqual(await evaluate(`(${readLayout})()`),
        { centered: true, playerLabel: true, ordered: true, turnCard: true, counts: true, fits: true });
      await page('Emulation.setDeviceMetricsOverride', { width: 320, height: 740, deviceScaleFactor: 1, mobile: true });
      await waitFor(evaluate, 'innerWidth === 320');
      assert.deepEqual(await evaluate(`(${readLayout})()`),
        { centered: true, playerLabel: true, ordered: true, turnCard: true, counts: true, fits: true });
      await page('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
      await waitFor(evaluate, "physicalBuzzerStatus.textContent.includes('ESP32-programmet')");
      buzzerSupported = true;
      await waitFor(evaluate, "physicalBuzzerStatus.textContent === 'Tryck på röda knappen för nästa spelare.'");
      assert.equal(await evaluate('game.stats.rows.find(row => row.name === game.current).spins'), 1);
      assert(await evaluate(`(() => {
        const waiting = pendingEvent.waiting;
        pendingEvent.waiting = { options: ['Anna'] };
        try { return physicalBuzzerAddress() === null; }
        finally { pendingEvent.waiting = waiting; }
      })()`));

      wheelStatus = { ...wheelStatus, spin: 11, raw: 2600, landedRaw: undefined, landedField: 1 };
      await waitFor(evaluate, 'Boolean(physicalBuzzerPoll?.turn)');
      wheelStatus = { ...wheelStatus, moving: true };
      await waitFor(evaluate, "physicalBuzzerStatus.textContent.includes('Vrid det lite')");
      await waitFor(async () => buzzerTurn === null, 'buzzerlampan släckt när hjulet rör sig');
      assert.deepEqual(await evaluate('[physicalWheelPoll, game.spinsPlayed, spinComment.textContent]'), [null, 1, '']);
      assert.equal(await evaluate('physicalWheelTickTimer'), null);
      wheelStatus = { ...wheelStatus, moving: false, spin: 12 };
      await waitFor(evaluate, "physicalBuzzerStatus.textContent.includes('nästa spelare')");
      assert.deepEqual(await evaluate('[physicalWheelPoll, game.spinsPlayed]'), [null, 1]);
      await evaluate("document.querySelector('#show-event-details').click()");
      await waitFor(evaluate, 'physicalBuzzerPoll?.turn === null');
      await evaluate('eventDetails.close()');
      await waitFor(evaluate, 'Boolean(physicalBuzzerPoll?.turn)');
      pressedTurn = await evaluate('physicalBuzzerPoll.turn');
      await waitFor(evaluate, '!physicalSpinPrompt.hidden');
      assert.deepEqual(await evaluate('[game.spinsPlayed, game.current]'), [1, 'Bo']);
      assert.equal(await evaluate('physicalWheelStatus.dataset.field ?? null'), null);
      await waitFor(evaluate, 'physicalBuzzerPoll === null');
      await waitFor(async () => buzzerTurn === null, 'buzzerlampan släckt efter turbytet');
      await evaluate('location.reload()');
      await waitFor(evaluate, "typeof physicalSpinPrompt !== 'undefined' && !physicalSpinPrompt.hidden");
      assert.deepEqual(await evaluate('[game.spinsPlayed, !!wheel.getClientRects().length]'), [1, false]);
      assert.equal(await evaluate('physicalBuzzerEnabled'), true);
      assert.equal(await evaluate(`readWheelCalibration('http://${address}/status').origin`), boundaries[0]);

      wheelResponds = false;
      wheelStatus = { error: 'Check the AS5600 wiring and magnet position' };
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('AS5600')");
      wheelStatus = {};
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('Ingen kontakt')");
      wheelStatus = { boot: 2, spin: 0, moving: false, field: 1, landedField: 0 };
      wheelResponds = true;
      await waitFor(evaluate, '!physicalSpinPrompt.hidden');
      wheelStatus = { ...wheelStatus, spin: 1, landedField: 12 };
      await waitFor(evaluate, 'game.spinsPlayed === 2 && secretDialog.open');
      assert.equal(await evaluate('physicalWheelStatus.textContent'), 'Hemligt uppdrag!');
      assert.equal(buzzerTurn, null);

      await evaluate(`resetGameSession(['Anna', 'Bo'], 12, 100, undefined, 'http://${address}/status', true);
        openSettings();
        document.querySelector('#physical-settings-buzzer').click();
        document.querySelector('#physical-settings').requestSubmit()`);
      assert.equal(await evaluate('GameStorage.load().physicalBuzzerEnabled'), false);

      await evaluate(`resetGameSession(['Anna', 'Bo', 'Carin'], 12, 100, undefined, 'http://${address}/status', true);
        game.middle = 10;
        game.counts.Bo = 1;
        game.counts.Carin = 1;
        pendingEvent = createEventPlan(game, categories[1].events[6], 'Bo');
        spin.disabled = true;
        renderEvent();
        saveSession();`);
      assert.deepEqual(await evaluate('[next.hidden, physicalBuzzerStatus.textContent, physicalBuzzerPoll]'),
        [true, 'Gör valet på skärmen först.', null]);
      await evaluate(`const choice = document.querySelector('#event-choice');
        choice.value = 'Bo';
        choice.dispatchEvent(new Event('change', { bubbles: true }));`);
      await waitFor(evaluate, "physicalBuzzerStatus.textContent.includes('bekräfta valet')");
      pressedTurn = await evaluate('physicalBuzzerPoll.turn');
      await waitFor(evaluate, "physicalBuzzerStatus.textContent.includes('nästa spelare')");
      assert.equal(await evaluate('pendingEvent.done'), true);
      assert.notEqual(await evaluate('physicalBuzzerPoll.turn'), pressedTurn);

      for (const [field, label] of [[1, 'Hjulet stannade på gult!'], [3, 'Hjulet stannade på rött!']]) {
        wheelStatus = { boot: field + 2, spin: 0, moving: false, field, landedField: 0 };
        await evaluate(`resetGameSession(['Anna', 'Bo'], 12, 100, undefined, 'http://${address}/status')`);
        await waitFor(evaluate, 'physicalWheelPoll?.baseline?.spin === 0');
        await evaluate('window.gameRandom = Math.random; Math.random = () => 0');
        wheelStatus = { ...wheelStatus, spin: 1, landedField: field };
        await waitFor(evaluate, `!physicalWheelStatus.hidden && physicalWheelStatus.textContent === ${JSON.stringify(label)}`);
        await evaluate('Math.random = window.gameRandom; delete window.gameRandom');
        assert(await evaluate('!next.hidden && physicalBuzzerStatus.hidden'));

        if (field === 1) {
          const readsBeforeNext = statusRequests;
          wheelStatus = { ...wheelStatus, spin: 2, landedField: 12, moving: true };
          await new Promise(resolve => setTimeout(resolve, 650));
          assert.equal(statusRequests, readsBeforeNext);
          assert.deepEqual(await evaluate('[physicalWheelPoll, game.spinsPlayed, spinComment.textContent]'), [null, 1, '']);

          await evaluate('next.click()');
          await waitFor(evaluate, "physicalWheelStatus.textContent.includes('Vänta tills hjulet har stannat')");
          assert.deepEqual(await evaluate('[game.spinsPlayed, game.current, spinComment.textContent]'), [1, 'Bo', '']);
          wheelStatus = { ...wheelStatus, spin: 3, moving: false };
          await waitFor(evaluate, 'physicalWheelPoll?.baseline?.spin === 3');
          assert.deepEqual(await evaluate('[game.spinsPlayed, game.current, secretDialog.open]'), [1, 'Bo', false]);
          wheelStatus = { ...wheelStatus, spin: 4 };
          await waitFor(evaluate, 'game.spinsPlayed === 2 && secretDialog.open');
        }
      }

      wheelStatus = { boot: 42, spin: 0, moving: false, field: 1, landedField: 0 };
      await evaluate(`resetGameSession(['Anna', 'Bo'], 12, 100, undefined, 'http://${address}/status', true)`);
      await waitFor(evaluate, '!physicalSpinPrompt.hidden');
      wheelStatus = { ...wheelStatus, moving: true };
      await waitFor(evaluate, 'physicalWheelMoving');
      await evaluate(`window.abortedPoll = physicalWheelPoll; openSettings();
        document.querySelector('#abort-physical-spin').click()`);
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('Vänta tills hjulet har stannat')");
      assert.deepEqual(await evaluate('[physicalWheelPoll === window.abortedPoll, physicalWheelTickTimer, game.spinsPlayed, game.current]'),
        [false, null, 0, 'Anna']);
      wheelStatus = { ...wheelStatus, spin: 1, moving: false, landedField: 12 };
      await waitFor(evaluate, 'physicalWheelPoll?.baseline?.spin === 1');
      assert.deepEqual(await evaluate('[game.spinsPlayed, game.current, secretDialog.open]'), [0, 'Anna', false]);

      await evaluate('window.gameRandom = Math.random; Math.random = () => 0');
      wheelStatus = { ...wheelStatus, spin: 2, landedField: 1 };
      await waitFor(evaluate, 'pendingEvent?.done && next.hidden');
      const currentTask = await evaluate('document.querySelector("#category").textContent');
      await evaluate(`Math.random = window.gameRandom; delete window.gameRandom; openSettings()`);
      assert.deepEqual(await evaluate('[abortPhysicalSpin.disabled, useWebWheelForTurn.disabled, disablePhysicalBuzzer.disabled]'),
        [true, true, false]);
      await evaluate('disablePhysicalBuzzer.click()');
      assert.deepEqual(await evaluate('[physicalBuzzerEnabled, next.hidden, game.spinsPlayed, document.querySelector("#category").textContent]'),
        [false, false, 1, currentTask]);
      await evaluate('next.click()');
      await waitFor(evaluate, 'game.current === "Bo" && !physicalSpinPrompt.hidden');

      wheelResponds = false;
      wheelStatus = {};
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('Ingen kontakt')");
      await evaluate('openSettings(); useWebWheelForTurn.click()');
      assert.deepEqual(await evaluate('[GameStorage.load().webWheelForTurn, usesPhysicalWheel(), spin.hidden, game.spinsPlayed, game.current]'),
        [true, false, false, 1, 'Bo']);
      await evaluate('location.reload()');
      await waitFor(evaluate, "typeof webWheelForTurn !== 'undefined' && webWheelForTurn && !!spin.getClientRects().length");
      await evaluate('spin.click()');
      await waitFor(evaluate, 'game.spinsPlayed === 2 && (!!pendingEvent || secretDialog.open)');
      await evaluate(`(() => {
        if (secretDialog.open) {
          secretReadyButton.click();
          document.querySelector('#secret-read').click();
        }
        while (pendingEvent?.waiting) {
          document.querySelector('#event-choice').value = pendingEvent.waiting.options[0];
          next.click();
        }
        next.click();
      })()`);
      assert.deepEqual(await evaluate('[webWheelForTurn, usesPhysicalWheel(), spin.hidden, game.spinsPlayed]'),
        [false, true, true, 2]);

      await evaluate(`RoomManager.enter(RoomManager.create(), true)`);
      await waitFor(evaluate, "typeof setupDraft !== 'undefined' && setupDraft?.step === 0");
      await evaluate(`(() => {
        document.querySelector('#setup-welcome-next').click();
        document.querySelector('#setup-wheel-no').click();
        for (const name of ['Eva', 'Tor']) {
          document.querySelector('#setup-player-name').value = name;
          document.querySelector('#setup-players').requestSubmit();
        }
        document.querySelector('#setup-players-next').click();
        document.querySelector('#setup-packages').requestSubmit();
        document.querySelector('#setup-rounds').requestSubmit();
        document.querySelector('#setup-start').click();
      })()`);
      assert.deepEqual(await evaluate('[physicalWheelAddress, !!wheel.getClientRects().length]'), [null, true]);
    });
    console.log('Fysiskt hjul: anslutning, kalibrering, snurr, buzzer, återanslutning och reservval mitt i ett spel.');
  } finally {
    await new Promise(resolve => wheelServer.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
