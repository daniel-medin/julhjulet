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

async function readPhysicalWheel(address) {
  const response = await fetch(address, { cache: 'no-store', credentials: 'omit', redirect: 'error',
    signal: AbortSignal.timeout(2500) });
  if (!response.ok) throw new Error('Hjulet kunde inte läsa av magneten.');
  const status = await response.json();
  if (!status || !Number.isSafeInteger(status.spin) || status.spin < 0
    || typeof status.moving !== 'boolean'
    || !Number.isInteger(status.field) || status.field < 1 || status.field > 12
    || !Number.isInteger(status.landedField) || status.landedField < (status.spin ? 1 : 0)
    || status.landedField > 12) throw new Error('Adressen gav inget giltigt svar från Julhjulet.');
  return status;
}

let physicalWheelPoll = null;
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
  if (!status || !physicalWheelCanAccept()) {
    poll.baseline = null;
    physicalWheelMoving = false;
    physicalWheelNotice(disconnected ? 'Ingen kontakt med hjulet. Kontrollera Wi-Fi eller adressen under Inställningar.'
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
  poll.timer = setTimeout(() => pollPhysicalWheel(poll), disconnected ? 1200 : 300);
}

function focusSpinControl() {
  if (physicalWheelAddress) syncPhysicalWheel();
  (physicalWheelAddress ? physicalWheelStatus : spin).focus({ preventScroll: true });
}
