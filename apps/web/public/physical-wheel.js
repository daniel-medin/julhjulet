function physicalWheelEndpoint(value) {
  const address = value.trim();
  const url = new URL(address.includes('://') ? address : `http://${address}`);
  const host = url.hostname;
  const localHost = /^(localhost|[a-z0-9][a-z0-9.-]*\.local)$/i.test(host);
  const localIP = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(host)
    && /^\d+(\.\d+){3}$/.test(host);
  if (url.origin.length > 193 || !['http:', 'https:'].includes(url.protocol) || (!localHost && !localIP)
    || url.username || url.password || url.search || url.hash || !['/', '/status'].includes(url.pathname)) {
    throw new Error('Ange hjulets lokala IP-adress eller adress som slutar på .local.');
  }
  return `${url.origin}/status`;
}

function validPhysicalWheelEndpoint(address) {
  if (typeof address !== 'string' || address.length > 200) return false;
  try { return physicalWheelEndpoint(address) === address; } catch { return false; }
}

function readPhysicalWheelInput(input, feedback) {
  try { return physicalWheelEndpoint(input.value); } catch {
    feedback.textContent = 'Ange hjulets lokala IP-adress, till exempel 192.168.1.42, eller en adress som slutar på .local.';
    input.focus();
    return null;
  }
}

const wheelDiscoveryAddress = 'http://julhjulet.local/status';
const wheelAddressKey = 'julhjulet.lastWheel';
const wheelSensorMessage = 'Hjulet svarar, men givaren kan inte läsa vinkeln. Kontrollera magnetens läge och kablarna till AS5600.';

async function readPhysicalWheel(address, timeout = 2500) {
  const response = await fetch(address, { cache: 'no-store', credentials: 'omit', redirect: 'error',
    signal: AbortSignal.timeout(timeout) });
  const status = await response.json();
  if (response.status === 503 && status?.error === 'Check the AS5600 wiring and magnet position') {
    return { sensorError: true };
  }
  if (!response.ok || !status || !Number.isSafeInteger(status.spin) || status.spin < 0
    || typeof status.moving !== 'boolean'
    || !Number.isInteger(status.field) || status.field < 1 || status.field > 12
    || !Number.isInteger(status.landedField) || status.landedField < (status.spin ? 1 : 0)
    || status.landedField > 12) throw new Error('Adressen gav inget giltigt svar från Julhjulet.');
  return status;
}

function rememberWheel(address) {
  try { localStorage.setItem(wheelAddressKey, address); } catch { /* Sökning fungerar även utan lagring. */ }
}

async function findPhysicalWheel() {
  const addresses = new Set([wheelDiscoveryAddress]);
  try {
    const saved = localStorage.getItem(wheelAddressKey);
    if (validPhysicalWheelEndpoint(saved) && new URL(saved).origin.length <= 160) addresses.add(saved);
  } catch { /* Webbläsaren kan blockera lagring. */ }
  return Promise.any([...addresses].map(async address => ({
    address, status: await readPhysicalWheel(address, 8000),
  })));
}

function bindWheelConnection(prefix) {
  const input = document.querySelector(`#${prefix}-address`);
  const feedback = document.querySelector(`#${prefix}-feedback`);
  const search = document.querySelector(`#${prefix}-search`);
  const test = document.querySelector(`#${prefix}-test`);
  const calibrate = document.querySelector(`#${prefix}-calibrate`);
  let request = 0;

  function reset() {
    request++;
    feedback.textContent = '';
    search.disabled = false;
    if (test) test.disabled = false;
  }

  async function check(discover) {
    const manual = discover ? null : readPhysicalWheelInput(input, feedback);
    if (!discover && !manual) return;
    const id = ++request;
    search.disabled = true;
    if (test) test.disabled = true;
    feedback.textContent = discover ? 'Söker efter Julhjulet på nätverket …' : 'Testar anslutningen …';
    let result;
    try {
      result = discover ? await findPhysicalWheel() : { address: manual, status: await readPhysicalWheel(manual, 8000) };
    } catch { /* Visa råd för det aktuella steget nedan. */ }
    if (id !== request) return;
    reset();
    if (!result) {
      feedback.textContent = discover
        ? 'Hittade inget Julhjul. Kontrollera Wi-Fi och tillåt lokal nätverksåtkomst. Du kan också ange IP-adressen manuellt.'
        : 'Hjulet svarade inte. Kontrollera adressen och Wi-Fi, och tillåt lokal nätverksåtkomst om webbläsaren frågar.';
      return;
    }
    const { address, status } = result;
    rememberWheel(address);
    if (discover) {
      const url = new URL(address);
      input.value = url.protocol === 'http:' ? url.host : url.origin;
      input.dispatchEvent(new Event('input'));
    }
    const field = calibratedWheelField(readWheelCalibration(address), status.raw, status.field);
    feedback.textContent = status.sensorError ? wheelSensorMessage
      : status.moving ? 'Hjulet snurrar. Testa igen när det har stannat.'
        : `Julhjulet hittat! Fält ${field} står vid flärpen.`;
  }

  search.addEventListener('click', () => check(true));
  test?.addEventListener('click', () => check(false));
  calibrate.addEventListener('click', () => {
    const address = readPhysicalWheelInput(input, feedback);
    if (!address) return;
    reset();
    openWheelCalibration(address, () => { feedback.textContent = 'Hjulets 12 fältgränser har sparats.'; });
  });
  input.addEventListener('input', reset);
  return reset;
}

let physicalWheelPoll = null;
let physicalBuzzerPoll = null;
let physicalWheelMoving = false;
let physicalWheelTickTimer = null;
const physicalWheelStatus = document.querySelector('#physical-wheel-status');
const physicalSpinPrompt = document.querySelector('#physical-spin-prompt');
const physicalBuzzerStatus = document.querySelector('#physical-buzzer-status');
const physicalWheelNotReady = 'Hjulet är inte redo. Vrid det lite och låt det stanna.';
const physicalWheelLanding = {
  neutral: 'Hjulet stannade på gult!',
  good: 'Hjulet stannade på grönt!',
  bad: 'Hjulet stannade på rött!',
  secret: 'Hemligt uppdrag!',
};

function usesPhysicalWheel() {
  return Boolean(physicalWheelAddress && !webWheelForTurn);
}

function physicalWheelCanRead() {
  return usesPhysicalWheel() && game.initialized && !game.finished && next.disabled && !spin.disabled && !setupDraft
    && !document.querySelector('#play-screen').hidden;
}

function physicalWheelNotice(message, ready = false) {
  const active = document.activeElement;
  if (physicalWheelStatus.textContent !== message) physicalWheelStatus.textContent = message;
  physicalWheelStatus.hidden = !message;
  physicalSpinPrompt.hidden = !ready;
  if (ready && active === physicalWheelStatus) physicalSpinPrompt.focus({ preventScroll: true });
  if (message && active === physicalSpinPrompt) physicalWheelStatus.focus({ preventScroll: true });
}

function updatePhysicalWheelMotion(moving) {
  if (physicalWheelMoving === moving) return;
  physicalWheelMoving = moving;
  if (!moving) {
    clearInterval(physicalWheelTickTimer);
    physicalWheelTickTimer = null;
    spinComment.textContent = '';
    return;
  }

  if (playerSpeech.textContent) spinComment.textContent = playerSpeech.textContent;
  else showSpinComment();

  if (!AudioManager.muted) AudioManager.prepare();
  const tick = () => {
    if (!AudioManager.muted && physicalWheelCanAccept()) AudioManager.tick(0.26);
  };
  tick();
  physicalWheelTickTimer = setInterval(tick, 85);
}

document.addEventListener('click', () => {
  // Ett fysiskt snurr ger ingen klickhändelse som kan låsa upp ljudet i webbläsaren.
  if (physicalWheelAddress && !AudioManager.muted && !AudioManager.events.wheelTick
    && (AudioManager.context?.state !== 'running' || !AudioManager.tickBuffer)) AudioManager.prepare();
});

function stopPhysicalWheelPoll() {
  if (physicalWheelPoll) clearTimeout(physicalWheelPoll.timer);
  physicalWheelPoll = null;
  updatePhysicalWheelMotion(false);
}

function syncPhysicalWheel() {
  const physical = usesPhysicalWheel();
  const stage = document.querySelector('#wheel-stage');
  stage.dataset.source = physical ? 'physical' : 'web';
  const screen = document.querySelector('#play-screen');
  screen.dataset.source = stage.dataset.source;
  document.querySelector('.physical-game-counts').hidden = !physical || screen.hidden;
  spin.hidden = physical;
  const canRead = physicalWheelCanRead();
  const category = eventCard.dataset.category;
  const hasResult = physical && !canRead && !setupDraft && !game.finished && !resumePending
    && (pendingEvent || secretToReveal || (turnCompleted && category === 'secret'));
  const landing = hasResult ? physicalWheelLanding[category] : '';
  if (landing) {
    physicalWheelStatus.dataset.field = category;
    physicalWheelNotice(landing);
  } else {
    delete physicalWheelStatus.dataset.field;
    if (!canRead) physicalWheelNotice('');
  }
  const key = canRead ? JSON.stringify([physicalWheelAddress, game.current, game.spinsPlayed, wheelMode]) : null;
  if ((physicalWheelPoll?.key ?? null) === key) return;
  stopPhysicalWheelPoll();
  updateSkipButton();
  if (!key) return;

  const poll = { key, address: physicalWheelAddress, baseline: null, timer: null };
  physicalWheelPoll = poll;
  physicalWheelNotice('Ansluter till det fysiska hjulet …');
  pollPhysicalWheel(poll);
}

function physicalWheelCanAccept() {
  return physicalWheelCanRead() && !document.hidden && !document.querySelectorAll('dialog[open]').length;
}

async function pollPhysicalWheel(poll) {
  let status = null;
  let disconnected = false;
  if (physicalWheelCanAccept()) {
    try { status = await readPhysicalWheel(poll.address); } catch { disconnected = true; }
  }
  if (poll !== physicalWheelPoll) return;
  if (status && !poll.remembered) {
    rememberWheel(poll.address);
    poll.remembered = true;
  }
  if (!status || status.sensorError || !physicalWheelCanAccept()) {
    poll.baseline = null;
    updatePhysicalWheelMotion(false);
    physicalWheelNotice(status?.sensorError ? `${physicalWheelNotReady} ${wheelSensorMessage}`
      : disconnected ? 'Ingen kontakt med hjulet. Kontrollera Wi-Fi eller adressen under Inställningar.'
      : 'Väntar på att spelet ska fortsätta …');
  } else {
    if (poll.baseline?.boot !== status.boot) poll.baseline = null;
    if (status.moving && !poll.baseline) {
      updatePhysicalWheelMotion(false);
      physicalWheelNotice('Vänta tills hjulet har stannat innan du snurrar.');
    } else if (status.moving) {
      updatePhysicalWheelMotion(true);
      physicalWheelNotice('');
    } else {
      updatePhysicalWheelMotion(false);
      const previous = poll.baseline;
      poll.baseline = status;
      if (previous && status.spin > previous.spin) {
        const raw = validWheelRaw(status.landedRaw) ? status.landedRaw : status.raw;
        const field = calibratedWheelField(readWheelCalibration(poll.address), raw, status.landedField);
        applyPhysicalWheelResult(field);
        return;
      }
      physicalWheelNotice('', true);
    }
  }
  updateSkipButton();
  poll.timer = setTimeout(() => pollPhysicalWheel(poll), disconnected || status?.sensorError ? 1200 : 300);
}

function focusSpinControl() {
  syncPhysicalWheel();
  const control = usesPhysicalWheel() ? (physicalSpinPrompt.hidden ? physicalWheelStatus : physicalSpinPrompt) : spin;
  control.focus({ preventScroll: true });
}

function focusNextControl() {
  const control = document.querySelector('#event-choice') ?? (next.hidden ? physicalBuzzerStatus : next);
  control.focus({ preventScroll: true });
}

function physicalBuzzerUsesNext() {
  return physicalBuzzerEnabled && usesPhysicalWheel() && game.initialized && !game.finished
    && !setupDraft && !next.disabled && !document.querySelector('#play-screen').hidden;
}

function physicalBuzzerAddress() {
  if (!physicalBuzzerUsesNext()) return null;
  const waiting = pendingEvent?.waiting;
  if (waiting && !waiting.options.includes(document.querySelector('#event-choice')?.value)) return null;
  return new URL('buzzer', physicalWheelAddress).href;
}

function physicalBuzzerNotice(message) {
  if (physicalBuzzerStatus.textContent !== message) physicalBuzzerStatus.textContent = message;
}

function requestPhysicalBuzzer(address, turn, ready) {
  const url = new URL(address);
  url.searchParams.set('turn', turn);
  url.searchParams.set('ready', ready ? '1' : '0');
  return fetch(url, { method: 'POST', credentials: 'omit', redirect: 'error',
    headers: document.documentElement.dataset.tv === 'tizen' ? { 'X-Julhjulet-TV': '1' } : {},
    signal: AbortSignal.timeout(1500) });
}

function releasePhysicalBuzzer(poll) {
  const turn = poll.turn;
  poll.turn = null;
  if (turn) requestPhysicalBuzzer(poll.address, turn, false).catch(() => {});
}

function syncPhysicalBuzzer() {
  const useBuzzer = Boolean(physicalBuzzerUsesNext());
  next.hidden = useBuzzer;
  physicalBuzzerStatus.hidden = !useBuzzer;
  const address = physicalBuzzerAddress();
  if (!address) physicalBuzzerNotice(useBuzzer ? 'Gör valet på skärmen först.' : '');
  if ((physicalBuzzerPoll?.address ?? null) === address) return;
  if (physicalBuzzerPoll) {
    clearTimeout(physicalBuzzerPoll.timer);
    releasePhysicalBuzzer(physicalBuzzerPoll);
  }
  physicalBuzzerPoll = address ? { address, wheel: physicalWheelAddress, turn: null, timer: null } : null;
  if (physicalBuzzerPoll) {
    physicalBuzzerNotice('Kontrollerar om hjulet är redo …');
    pollPhysicalBuzzer(physicalBuzzerPoll);
  }
}

function physicalBuzzerCanAccept(poll) {
  return physicalBuzzerAddress() === poll.address && !document.hidden && !document.querySelector('dialog[open]');
}

async function pollPhysicalBuzzer(poll) {
  let interval = 300;
  let message = 'Väntar på att spelet ska fortsätta …';
  let ready = false;
  let pressed = false;
  if (physicalBuzzerCanAccept(poll)) {
    try {
      // Läs bara om hjulet är redo för knappen. Spelresultat hanteras av pollPhysicalWheel.
      const status = await readPhysicalWheel(poll.wheel, 1500);
      if (poll !== physicalBuzzerPoll) return;
      if (status.sensorError || status.moving) {
        message = physicalWheelNotReady;
      } else if (physicalBuzzerCanAccept(poll)) {
        const turn = poll.turn ??= Array.from(crypto.getRandomValues(new Uint32Array(2)),
          value => value.toString(16).padStart(8, '0')).join('');
        const response = await requestPhysicalBuzzer(poll.address, turn, true);
        if (poll !== physicalBuzzerPoll || poll.turn !== turn) {
          requestPhysicalBuzzer(poll.address, turn, false).catch(() => {});
          return;
        }
        if (response.status === 404) {
          message = 'Hjulet svarar inte på Nästa-knappen. Kontrollera ESP32-programmet eller stäng av knappen under Inställningar.';
          interval = 1200;
        } else {
          if (!response.ok) throw new Error('Knappen svarade inte.');
          pressed = (await response.json())?.pressed === true;
          ready = true;
          message = pendingEvent?.waiting ? 'Tryck på röda knappen för att bekräfta valet.'
            : resumePending || game.spinsPlayed >= game.spinLimit ? 'Tryck på röda knappen för att fortsätta.'
              : 'Tryck på röda knappen för nästa spelare.';
        }
      }
    } catch {
      message = 'Hjulet är inte redo. Kontrollera Wi-Fi och strömmen, vrid sedan hjulet lite.';
      interval = 1200;
    }
  }
  if (poll !== physicalBuzzerPoll) return;
  if (!physicalBuzzerCanAccept(poll)) {
    ready = false;
    message = 'Väntar på att spelet ska fortsätta …';
  }
  if (!ready) releasePhysicalBuzzer(poll);
  physicalBuzzerNotice(message);
  if (ready && pressed) {
    // Kommande bekräftelse får ett nytt id även om det här valet öppnar ett till val.
    releasePhysicalBuzzer(poll);
    next.click();
    if (poll !== physicalBuzzerPoll) return;
  }
  poll.timer = setTimeout(() => pollPhysicalBuzzer(poll), interval);
}
