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
  const wheelServer = http.createServer((request, response) => {
    assert.equal(request.url, '/status');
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
      await page('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await evaluate("document.querySelector('#create-room').click()");
      await waitFor(evaluate, "typeof setupDraft !== 'undefined' && setupDraft?.step === 0");
      await evaluate("document.querySelector('#setup-welcome-next').click()");
      assert(await evaluate("!document.querySelector('#setup-wheel-choice').hidden && document.querySelector('#setup-physical').hidden"));
      await evaluate(`(() => {
        document.querySelector('#setup-wheel-yes').click();
        setupPhysicalAddress.value = '${address}';
        setupPhysicalAddress.dispatchEvent(new Event('input'));
        document.querySelector('#setup-physical-back').click();
        document.querySelector('#setup-wheel-yes').click();
        document.querySelector('#setup-physical-test').click();
      })()`);
      await waitFor(evaluate, "setupPhysicalFeedback.textContent.includes('Fält 1')");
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

      wheelStatus = { ...wheelStatus, moving: true, field: 2 };
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('snurrar')");
      assert.deepEqual(await evaluate('[game.spinsPlayed, skipPlayer.disabled]'), [0, true]);
      wheelStatus = { ...wheelStatus, spin: 9, moving: false, landedField: 2 };
      await waitFor(evaluate, 'game.spinsPlayed === 1 && !!pendingEvent');
      assert.equal(await evaluate('eventCard.dataset.category'), 'good');
      assert(await evaluate('!next.disabled && !!next.getClientRects().length'));
      assert.equal(await evaluate('game.stats.rows.find(row => row.name === game.current).spins'), 1);

      wheelStatus = { ...wheelStatus, spin: 10, landedField: 12 };
      await evaluate('next.click()');
      await waitFor(evaluate, "physicalWheelStatus.textContent === 'Snurra det fysiska Julhjulet!'");
      assert.deepEqual(await evaluate('[game.spinsPlayed, game.current]'), [1, 'Bo']);
      await evaluate('location.reload()');
      await waitFor(evaluate, "typeof physicalWheelStatus !== 'undefined' && physicalWheelStatus.textContent === 'Snurra det fysiska Julhjulet!'");
      assert.deepEqual(await evaluate('[game.spinsPlayed, !!wheel.getClientRects().length]'), [1, false]);

      wheelResponds = false;
      await waitFor(evaluate, "physicalWheelStatus.textContent.includes('Ingen kontakt')");
      wheelStatus = { ...wheelStatus, boot: 2, spin: 0, landedField: 0 };
      wheelResponds = true;
      await waitFor(evaluate, "physicalWheelStatus.textContent === 'Snurra det fysiska Julhjulet!'");
      wheelStatus = { ...wheelStatus, spin: 1, landedField: 12 };
      await waitFor(evaluate, 'game.spinsPlayed === 2 && secretDialog.open');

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
    console.log('Fysiskt hjul: anslutning, rätt fält, en registrering per snurr, omladdning, återanslutning och separat rum med webbhjul.');
  } finally {
    await new Promise(resolve => wheelServer.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
