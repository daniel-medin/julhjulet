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
      await waitFor(evaluate, "physicalWheelStatus.textContent === 'Snurra det fysiska Julhjulet!'");
      assert.deepEqual(await evaluate(`({
        spins: game.spinsPlayed, motion: getWheelSnapshot().motion, endpoint: GameStorage.load().physicalWheelAddress,
        wheelVisible: !!wheel.getClientRects().length, spinVisible: !!spin.getClientRects().length,
      })`), { spins: 0, motion: null, endpoint: `http://${address}/status`, wheelVisible: false, spinVisible: false });

      await evaluate(`openSettings(); document.querySelector('#physical-settings-address').value = '';
        document.querySelector('#physical-settings-search').click()`);
      await waitFor(evaluate, "document.querySelector('#physical-settings-feedback').textContent.includes('Fält 1')");
      assert.equal(await evaluate("document.querySelector('#physical-settings-address').value"), address);
      await evaluate("document.querySelector('#physical-settings').requestSubmit()");
      await waitFor(evaluate, "physicalWheelPoll?.baseline?.spin === 8");

      wheelStatus = { ...wheelStatus, moving: true, field: 2 };
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('snurrar')");
      assert.deepEqual(await evaluate('[game.spinsPlayed, skipPlayer.disabled]'), [0, true]);
      wheelStatus = { ...wheelStatus, spin: 9, moving: false, landedField: 2 };
      await waitFor(evaluate, 'game.spinsPlayed === 1 && !!pendingEvent');
      assert.equal(await evaluate('eventCard.dataset.category'), 'good');
      assert(await evaluate('!next.disabled && !!next.getClientRects().length'));
      assert.equal(await evaluate('game.stats.rows.find(row => row.name === game.current).spins'), 1);
      assert(await evaluate(`(() => {
        const waiting = pendingEvent.waiting;
        pendingEvent.waiting = { options: ['Anna'] };
        try { return physicalBuzzerAddress() === null; }
        finally { pendingEvent.waiting = waiting; }
      })()`));

      wheelStatus = { ...wheelStatus, spin: 10, landedField: 12 };
      await waitFor(evaluate, 'Boolean(physicalBuzzerPoll?.turn)');
      await evaluate("document.querySelector('#show-event-details').click()");
      await waitFor(evaluate, 'physicalBuzzerPoll?.turn === null');
      await evaluate('eventDetails.close()');
      await waitFor(evaluate, 'Boolean(physicalBuzzerPoll?.turn)');
      pressedTurn = await evaluate('physicalBuzzerPoll.turn');
      await waitFor(evaluate, "physicalWheelStatus.textContent === 'Snurra det fysiska Julhjulet!'");
      assert.deepEqual(await evaluate('[game.spinsPlayed, game.current]'), [1, 'Bo']);
      await waitFor(evaluate, 'physicalBuzzerPoll === null');
      await waitFor(async () => buzzerTurn === null, 'buzzerlampan släckt efter turbytet');
      await evaluate('location.reload()');
      await waitFor(evaluate, "typeof physicalWheelStatus !== 'undefined' && physicalWheelStatus.textContent === 'Snurra det fysiska Julhjulet!'");
      assert.deepEqual(await evaluate('[game.spinsPlayed, !!wheel.getClientRects().length]'), [1, false]);

      wheelResponds = false;
      wheelStatus = { error: 'Check the AS5600 wiring and magnet position' };
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('AS5600')");
      wheelStatus = {};
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('Ingen kontakt')");
      wheelStatus = { boot: 2, spin: 0, moving: false, field: 1, landedField: 0 };
      wheelResponds = true;
      await waitFor(evaluate, "physicalWheelStatus.textContent === 'Snurra det fysiska Julhjulet!'");
      wheelStatus = { ...wheelStatus, spin: 1, landedField: 12 };
      await waitFor(evaluate, 'game.spinsPlayed === 2 && secretDialog.open');
      assert.equal(buzzerTurn, null);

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
    console.log('Fysiskt hjul: sökning, sparad adress, sensorfel, snurr, buzzer, turbyte, omladdning, återanslutning och separat rum med webbhjul.');
  } finally {
    await new Promise(resolve => wheelServer.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
