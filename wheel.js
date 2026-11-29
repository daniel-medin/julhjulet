const wheel = document.querySelector('#wheel');
const spin = document.querySelector('#spin');
const result = document.querySelector('#result');
const pointer = document.querySelector('.pointer');
const context = wheel.getContext('2d');
const count = 12;
const slice = (2 * Math.PI) / count;
const colors = ['#b83c3c', '#216149', '#f1d69b'];
let rotation = 0;
let audio;
let tickBuffer;

context.translate(400, 400);
for (let index = 0; index < count; index++) {
  const start = -Math.PI / 2 + index * slice;
  context.beginPath();
  context.moveTo(0, 0);
  context.arc(0, 0, 400, start, start + slice);
  context.closePath();
  context.fillStyle = colors[index % colors.length];
  context.fill();
  context.strokeStyle = '#fff8e955';
  context.lineWidth = 2;
  context.stroke();

  context.save();
  context.rotate(start + slice / 2);
  context.translate(300, 0);
  context.rotate(Math.PI / 2);
  context.fillStyle = index % colors.length === 2 ? '#123c31' : '#fff8e9';
  context.font = 'bold 48px Georgia';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(index + 1, 0, 0);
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

async function prepareSound() {
  try {
    if (!audio) {
      audio = new AudioContext();
      tickBuffer = audio.createBuffer(1, audio.sampleRate * 0.018, audio.sampleRate);
      const samples = tickBuffer.getChannelData(0);
      for (let index = 0; index < samples.length; index++) {
        samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length) ** 4;
      }
    }
    await audio.resume();
    return audio.state === 'running';
  } catch {
    // Hjulet fungerar även om webbläsaren inte kan spela ljud.
    return false;
  }
}

function tick(time, strength = 0.35) {
  const source = audio.createBufferSource();
  const volume = audio.createGain();
  const filter = audio.createBiquadFilter();
  source.buffer = tickBuffer;
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  filter.Q.value = 0.8;
  volume.gain.value = strength;
  source.connect(filter).connect(volume).connect(audio.destination);
  source.start(time);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    volume.disconnect();
  };
}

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

spin.addEventListener('click', async () => {
  if (spin.disabled) return;
  spin.disabled = true;
  result.textContent = 'Hjulet snurrar…';
  const soundReady = await prepareSound();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spacing = 360 / count;
  const [pivotX, pivotY] = getComputedStyle(pointer).transformOrigin.split(' ').map(parseFloat);
  const scale = wheel.clientWidth / wheel.width;
  const geometry = {
    orbit: 386 * scale,
    pegRadius: 9 * scale,
    pivotDistance: wheel.offsetHeight / 2 - pointer.offsetTop - pivotY,
    tipX: pointer.offsetWidth * 0.25 - pivotX,
    tipY: pointer.offsetHeight - pivotY,
    slope: pointer.offsetWidth * 0.25 / pointer.offsetHeight,
  };
  geometry.intercept = -pivotX + geometry.slope * pivotY;
  const tipDistance = Math.hypot(geometry.tipX, geometry.tipY);
  const releasePhase = Math.acos(
    (geometry.orbit ** 2 + geometry.pivotDistance ** 2 - (tipDistance + geometry.pegRadius) ** 2)
      / (2 * geometry.orbit * geometry.pivotDistance),
  );
  const releaseAngle = releasePhase * 180 / Math.PI;
  const releaseBend = flapperContact(releasePhase - 0.000001, geometry);
  const state = { angle: rotation, velocity: 360 + Math.random() * 240, resting: false };
  const step = 1 / 240;
  let previousTime = performance.now();
  let accumulator = 0;
  let lastRelease = -Infinity;

  function frame(now) {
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
          tick(audio.currentTime + 0.005, Math.min(0.35, 0.08 + Math.abs(state.velocity) / 1800));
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
      requestAnimationFrame(frame);
    } else {
      const selected = Math.floor(((360 - rotation % 360) % 360) / spacing) + 1;
      result.textContent = `Det blev nummer ${selected}!`;
      spin.disabled = false;
    }
  }
  requestAnimationFrame(frame);
});
