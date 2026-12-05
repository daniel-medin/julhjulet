const wheel = document.querySelector('#wheel');
const pointer = document.querySelector('.pointer');
const spinLabel = document.querySelector('.spin-label');
const spinComment = document.querySelector('#spin-comment');
const context = wheel.getContext('2d');
const wheelIcons = {};
for (const [category, filename] of Object.entries({
  neutral: 'sparkles.png', good: 'gift.png', bad: 'skull.png', secret: 'julspion.webp',
})) {
  const image = document.createElement('img');
  image.addEventListener('load', drawWheel, { once: true });
  image.src = `wheel-icons/${filename}`;
  wheelIcons[category] = image;
}

function selectField(angle) {
  return Math.floor(((360 - angle % 360) % 360) / (360 / count));
}

let wheelFields = normalWheelFields();
let count = wheelFields.length;
let rotation = 0;
let activeSpin = null;
let spinGeneration = 0;
let spinCommentIndex = 0;

function getWheelSnapshot() {
  return { rotation: activeSpin?.angle ?? rotation, motion: activeSpin ? { ...activeSpin } : null };
}

function setActiveSpin(state) {
  activeSpin = state;
  const spinning = state !== null;
  spinLabel.textContent = spinning ? '...' : 'Snurra';
  spin.setAttribute('aria-busy', String(spinning));
  spin.setAttribute('aria-label', spinning ? 'Hjulet snurrar' : 'Snurra julhjulet');
  if (!spinning) spinComment.textContent = '';
}

function showSpinComment() {
  const random = crypto.getRandomValues(new Uint32Array(1))[0];
  const offset = 1 + random % (spinComments.length - 1);
  spinCommentIndex = (spinCommentIndex + offset) % spinComments.length;
  spinComment.textContent = spinComments[spinCommentIndex];
}

function restoreWheel(snapshot) {
  rotation = snapshot.rotation;
  wheel.style.transform = `rotate(${rotation}deg)`;
  pointer.style.transform = 'rotate(0deg)';
}

function resetWheel() {
  spinGeneration++;
  setActiveSpin(null);
  restoreWheel({ rotation: 0 });
  setWheelFields(normalWheelFields());
}

function normalWheelFields() {
  return Array.from({ length: 12 }, (_, index) => index === 11
    ? { id: 'secret', label: 'Hemligt uppdrag', color: '#080808', icon: '🕵️' }
    : categories[index % categories.length]);
}

function setWheelFields(fields) {
  if (!fields.length) throw new Error('Hjulet behöver minst ett fält.');
  wheelFields = [...fields];
  count = fields.length;
  drawWheel();
}

function drawWheel() {
  const slice = (2 * Math.PI) / count;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, 800, 800);
  context.translate(400, 400);
  for (let index = 0; index < count; index++) {
    const start = -Math.PI / 2 + index * slice;
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, 400, start, start + slice);
    context.closePath();
    const category = wheelFields[index];
    context.fillStyle = category.color;
    context.fill();
    context.strokeStyle = '#fff8e955';
    context.lineWidth = 2;
    context.stroke();

    context.save();
    context.rotate(start + slice / 2);
    context.translate(category.name ? 245 : 300, 0);
    if (!category.name) context.rotate(Math.PI / 2);
    context.fillStyle = category.id === 'neutral' ? '#123c31' : '#fff8e9';
    context.font = '64px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    if (category.name) {
      context.font = 'bold 30px Arial, sans-serif';
      context.fillText(category.name, 0, 0, 255);
    } else {
      context.shadowColor = '#11160f50';
      context.shadowBlur = 7;
      context.shadowOffsetY = 3;
      const icon = wheelIcons[category.id];
      if (icon?.naturalWidth) context.drawImage(icon, -48, -48, 96, 96);
      else context.fillText(category.icon, 0, 0);
    }
    context.restore();
  }

  // Spikarna sitter på gränserna mellan fälten och roterar med hjulet.
  for (let index = 0; index < count; index++) {
    const angle = -Math.PI / 2 + index * slice;
    const x = Math.cos(angle) * 386;
    const y = Math.sin(angle) * 386;
    context.beginPath();
    context.arc(x, y, 9, 0, 2 * Math.PI);
    context.fillStyle = '#53432d';
    context.fill();
    context.beginPath();
    context.arc(x - 2, y - 2, 6, 0, 2 * Math.PI);
    context.fillStyle = '#fff0bf';
    context.fill();
  }
}

drawWheel();

function flapperContact(phase, geometry) {
  const { orbit, pivotDistance, pegRadius, tipX, tipY, slope, intercept } = geometry;
  const x = orbit * Math.sin(phase);
  const y = pivotDistance - orbit * Math.cos(phase);
  const distance = Math.hypot(x, y);
  const tipDistance = Math.hypot(tipX, tipY);
  if (distance > tipDistance + pegRadius) return null;

  // Tangens mot flärpens synliga, avsmalnande vänsterkant.
  const direction = Math.atan2(x, y);
  const edgeScale = Math.hypot(1, slope);
  let bend = direction - Math.atan(slope)
    + Math.asin((pegRadius * edgeScale - intercept) / (distance * edgeScale));
  if (bend < 0) return null;
  const localX = x * Math.cos(bend) - y * Math.sin(bend);
  const localY = x * Math.sin(bend) + y * Math.cos(bend);
  if ((localX - tipX) * slope + localY - tipY > 0) {
    // När kontakten når spetsen följer spiken hörnet tills den släpper.
    const cosine = (distance ** 2 + tipDistance ** 2 - pegRadius ** 2) / (2 * distance * tipDistance);
    bend = direction - Math.atan2(tipX, tipY) + Math.acos(Math.max(-1, Math.min(1, cosine)));
  }
  return -bend * 180 / Math.PI;
}

function wheelPhase(angle) {
  const spacing = 360 / count;
  return ((angle + spacing / 2) % spacing + spacing) % spacing - spacing / 2;
}

function stepWheel(state, seconds, geometry) {
  const phase = wheelPhase(state.angle) * Math.PI / 180;
  const contact = flapperContact(phase, geometry);
  const energy = state.velocity ** 2 / 2 + 0.075 * (contact ?? 0) ** 2;
  let torque = 0;
  if (contact !== null) {
    const epsilon = 0.001;
    const before = flapperContact(phase - epsilon * Math.PI / 180, geometry) ?? contact;
    const after = flapperContact(phase + epsilon * Math.PI / 180, geometry) ?? contact;
    // Flärpens fjäderkraft beror på böjningen och kontaktens hävarm.
    torque = -0.15 * contact * (after - before) / (2 * epsilon);
  }
  state.velocity += torque * seconds;
  state.velocity *= Math.exp(-(0.16 + (contact === null ? 0 : 0.4)) * seconds);
  const friction = 6;
  state.velocity = Math.sign(state.velocity) * Math.max(0, Math.abs(state.velocity) - friction * seconds);
  const previousAngle = state.angle;
  state.angle += state.velocity * seconds;
  const nextContact = flapperContact(wheelPhase(state.angle) * Math.PI / 180, geometry);
  const potential = 0.075 * (nextContact ?? 0) ** 2;
  let blocked = false;
  // Kontakten får lagra och återge energi, men aldrig tillföra energi i ett beräkningssteg.
  if (potential > energy) {
    let low = previousAngle;
    let high = state.angle;
    for (let iteration = 0; iteration < 16; iteration++) {
      const middle = (low + high) / 2;
      const bend = flapperContact(wheelPhase(middle) * Math.PI / 180, geometry) ?? 0;
      if (0.075 * bend ** 2 > energy) high = middle;
      else low = middle;
    }
    state.angle = low;
    state.velocity = 0;
    blocked = true;
  } else {
    const limit = Math.sqrt(2 * (energy - potential));
    state.velocity = Math.sign(state.velocity) * Math.min(Math.abs(state.velocity), limit);
  }
  state.resting = !blocked && state.velocity === 0 && Math.abs(torque) <= friction;
}

spin.addEventListener('click', () => {
  if (spin.disabled || physicalWheelAddress) return;
  if (!game.initialized) {
    openPackages(true);
    return;
  }
  if (wheelMode === 'normal' && game.spinsPlayed >= game.spinLimit) {
    maybeFinishGame();
    return;
  }
  spinWheel();
});

function startWheelTurn(countTurn) {
  spin.disabled = true;
  playerSpeech.textContent = '';
  recentlySkipped = [];
  managePlayers.disabled = true;
  if (countTurn && wheelMode === 'normal') {
    recordPlayedTurn(game);
    game.spinsPlayed++;
    countStat(game, game.current, 'spins');
  }
  renderPlayers();
}

function applyPhysicalWheelResult(fieldNumber) {
  const field = wheelMode === 'reward'
    ? wheelFields[Math.floor(Math.random() * wheelFields.length)]
    : wheelFields[fieldNumber - 1];
  startWheelTurn(true);
  handleWheelResult(field);
  if (!next.disabled) (document.querySelector('#event-choice') ?? next).focus({ preventScroll: true });
}

function spinWheel(resumed = null) {
  const wheelHadFocus = document.activeElement === spin;
  startWheelTurn(!resumed);
  AudioManager.play(wheelMode === 'reward' ? 'rewardSpin' : 'spinStart');
  result.textContent = '';
  let soundReady = false;
  AudioManager.prepare().then(ready => { soundReady = ready; });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spacing = 360 / count;
  // Fysiken använder samma referenshjul på alla skärmar, även vid storleksbyte mitt i ett snurr.
  const pivotX = 6, pivotY = 5;
  const scale = 484 / 800;
  const geometry = {
    orbit: 386 * scale,
    pegRadius: 9 * scale,
    pivotDistance: 250 + 20 - pivotY,
    tipX: 3 - pivotX,
    tipY: 48 - pivotY,
    slope: 3 / 48,
  };
  geometry.intercept = -pivotX + geometry.slope * pivotY;
  const tipDistance = Math.hypot(geometry.tipX, geometry.tipY);
  const releasePhase = Math.acos(
    (geometry.orbit ** 2 + geometry.pivotDistance ** 2 - (tipDistance + geometry.pegRadius) ** 2)
      / (2 * geometry.orbit * geometry.pivotDistance),
  );
  const releaseAngle = releasePhase * 180 / Math.PI;
  const releaseBend = flapperContact(releasePhase - 0.000001, geometry);
  const state = resumed ? { ...resumed } : { angle: rotation, velocity: 360 + Math.random() * 240, resting: false };
  setActiveSpin(state);
  showSpinComment();
  const generation = ++spinGeneration;
  saveSession();
  const step = 1 / 240;
  const commentInterval = 2366;
  let previousTime = performance.now();
  let nextCommentAt = previousTime + commentInterval;
  let accumulator = 0;
  let lastRelease = -Infinity;
  let lastSaveTime = previousTime;

  function frame(now) {
    if (generation !== spinGeneration) return;
    accumulator += Math.min((now - previousTime) / 1000, 0.1);
    previousTime = now;
    // Fasta fysiksteg ger samma rörelse oberoende av skärmens uppdateringsfrekvens.
    while ((reducedMotion || accumulator >= step) && !state.resting) {
      const previousAngle = state.angle;
      stepWheel(state, step, geometry);
      accumulator -= step;
      if (Math.floor((state.angle - releaseAngle) / spacing)
        > Math.floor((previousAngle - releaseAngle) / spacing)) {
        lastRelease = now;
        if (soundReady && !reducedMotion) {
          AudioManager.tick(Math.min(0.35, 0.08 + Math.abs(state.velocity) / 1800));
        }
      }
    }
    rotation = state.angle;
    wheel.style.transform = `rotate(${rotation}deg)`;
    const contact = flapperContact(wheelPhase(rotation) * Math.PI / 180, geometry);
    const age = now - lastRelease;
    const spring = Number.isFinite(age) ? releaseBend * Math.exp(-age / 65) * Math.cos(age / 23) : 0;
    pointer.style.transform = `rotate(${reducedMotion ? 0 : contact ?? spring}deg)`;

    if (!state.resting || (!reducedMotion && Math.abs(spring) > 0.1)) {
      if (now >= nextCommentAt) {
        showSpinComment();
        nextCommentAt = now + commentInterval;
      }
      if (now - lastSaveTime >= 250) {
        saveSession();
        lastSaveTime = now;
      }
      requestAnimationFrame(frame);
    } else {
      setActiveSpin(null);
      handleWheelResult(wheelFields[selectField(rotation)]);
      if (wheelHadFocus && !next.disabled && (document.activeElement === document.body || document.activeElement === spin)) {
        (document.querySelector('#event-choice') ?? next).focus({ preventScroll: true });
      }
    }
  }
  requestAnimationFrame(frame);
}

initializeSession();
