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
    feedback.textContent = status.sensorError ? wheelSensorMessage
      : status.moving ? 'Hjulet snurrar. Testa igen när det har stannat.'
        : `Julhjulet hittat! Fält ${status.field} står vid flärpen.`;
  }

  search.addEventListener('click', () => check(true));
  test?.addEventListener('click', () => check(false));
  input.addEventListener('input', reset);
  return reset;
}

let physicalWheelPoll = null;
let physicalBuzzerPoll = null;
let physicalWheelMoving = false;
const physicalWheelStatus = document.querySelector('#physical-wheel-status');

function physicalWheelCanRead() {
  return game.initialized && !game.finished && !spin.disabled && !setupDraft
    && !document.querySelector('#play-screen').hidden;
}

function physicalWheelNotice(message) {
  if (physicalWheelStatus.textContent !== message) physicalWheelStatus.textContent = message;
}

function stopPhysicalWheelPoll() {
  if (physicalWheelPoll) clearTimeout(physicalWheelPoll.timer);
  physicalWheelPoll = null;
  physicalWheelMoving = false;
}

function syncPhysicalWheel() {
  const stage = document.querySelector('#wheel-stage');
  stage.dataset.source = physicalWheelAddress ? 'physical' : 'web';
  spin.hidden = Boolean(physicalWheelAddress);
  physicalWheelStatus.hidden = !physicalWheelAddress || !physicalWheelCanRead();
  const key = physicalWheelStatus.hidden ? null
    : JSON.stringify([physicalWheelAddress, game.current, game.spinsPlayed, wheelMode]);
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
    physicalWheelMoving = false;
    physicalWheelNotice(status?.sensorError ? wheelSensorMessage
      : disconnected ? 'Ingen kontakt med hjulet. Kontrollera Wi-Fi eller adressen under Inställningar.'
      : 'Väntar på att spelet ska fortsätta …');
  } else {
    physicalWheelMoving = status.moving;
    const previous = poll.baseline;
    if (!status.moving) {
      poll.baseline = status;
      if (previous && previous.boot === status.boot && status.spin > previous.spin) {
        applyPhysicalWheelResult(status.landedField);
        return;
      }
    }
    physicalWheelNotice(status.moving ? 'Det fysiska hjulet snurrar …'
      : wheelMode === 'reward' ? 'Snurra det fysiska hjulet för att lotta vem som ger ett paket.'
        : 'Snurra det fysiska Julhjulet!');
  }
  updateSkipButton();
  poll.timer = setTimeout(() => pollPhysicalWheel(poll), disconnected || status?.sensorError ? 1200 : 300);
}

function focusSpinControl() {
  if (physicalWheelAddress) syncPhysicalWheel();
  (physicalWheelAddress ? physicalWheelStatus : spin).focus({ preventScroll: true });
}

function physicalBuzzerAddress() {
  if (!physicalWheelAddress || !game.initialized || game.finished || setupDraft || next.disabled
    || document.querySelector('#play-screen').hidden) return null;
  if (pendingEvent ? !pendingEvent.done || pendingEvent.waiting : !turnCompleted) return null;
  return new URL('buzzer', physicalWheelAddress).href;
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
  const address = physicalBuzzerAddress();
  if ((physicalBuzzerPoll?.address ?? null) === address) return;
  if (physicalBuzzerPoll) {
    clearTimeout(physicalBuzzerPoll.timer);
    releasePhysicalBuzzer(physicalBuzzerPoll);
  }
  physicalBuzzerPoll = address ? { address, turn: null, timer: null } : null;
  if (physicalBuzzerPoll) pollPhysicalBuzzer(physicalBuzzerPoll);
}

function physicalBuzzerCanAccept(poll) {
  return physicalBuzzerAddress() === poll.address && !document.hidden && !document.querySelector('dialog[open]');
}

async function pollPhysicalBuzzer(poll) {
  let interval = 300;
  if (physicalBuzzerCanAccept(poll)) {
    poll.turn ??= Array.from(crypto.getRandomValues(new Uint32Array(2)),
      value => value.toString(16).padStart(8, '0')).join('');
    let pressed = false;
    try {
      const response = await requestPhysicalBuzzer(poll.address, poll.turn, true);
      if (response.status === 404) return; // Äldre firmware stöder endast hjulet.
      if (response.ok) pressed = (await response.json())?.pressed === true;
      else interval = 1200;
    } catch { interval = 1200; }
    if (poll !== physicalBuzzerPoll) return;
    if (pressed && physicalBuzzerCanAccept(poll)) {
      next.click();
      return;
    }
  }
  if (!physicalBuzzerCanAccept(poll)) releasePhysicalBuzzer(poll);
  poll.timer = setTimeout(() => pollPhysicalBuzzer(poll), interval);
}
