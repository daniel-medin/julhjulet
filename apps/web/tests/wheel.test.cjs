const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const drawing = new Proxy({}, { get: () => () => {}, set: () => true });
const elements = new Map();
function element() {
  return {
    getContext: () => drawing, dataset: {}, listeners: {},
    addEventListener(type, listener) { this.listeners[type] = listener; },
    replaceChildren() {}, append() {}, close() {},
  };
}
const browser = {
  document: {
    createElement: element,
    querySelector: (selector) => {
      if (!elements.has(selector)) elements.set(selector, element());
      return elements.get(selector);
    },
  },
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'events.js'), 'utf8'), browser);
vm.runInNewContext("const spin = document.querySelector('#spin'); const managePlayers = document.querySelector('#manage-players'); const result = document.querySelector('#result'); function showEvent() {} function initializeSession() {}", browser);
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'wheel.js'), 'utf8'), browser);

const geometry = {
  orbit: 386 * 484 / 800,
  pegRadius: 9 * 484 / 800,
  pivotDistance: 265,
  tipX: -3,
  tipY: 43,
  slope: 3 / 48,
  intercept: -6 + 5 * 3 / 48,
};

function energy(state) {
  const bend = browser.flapperContact(browser.wheelPhase(state.angle) * Math.PI / 180, geometry) ?? 0;
  return state.velocity ** 2 / 2 + 0.075 * bend ** 2;
}

const durations = new Set();
const distances = [];
const results = new Set();
let rebounds = 0;
for (let sample = 0; sample <= 100; sample++) {
  const initialAngle = sample * 3.61;
  const state = { angle: initialAngle, velocity: 360 + sample * 2.4, resting: false };
  let steps = 0;
  let reversed = false;
  while (!state.resting) {
    const previousEnergy = energy(state);
    browser.stepWheel(state, 1 / 240, geometry);
    assert(Number.isFinite(state.angle) && Number.isFinite(state.velocity));
    assert(energy(state) <= previousEnergy + 1e-7, 'Contact must never add energy');
    reversed ||= state.velocity < 0;
    assert(++steps < 240 * 30, 'Wheel must settle through friction');
  }
  assert(state.velocity === 0);
  const restingAngle = state.angle;
  for (let step = 0; step < 240; step++) browser.stepWheel(state, 1 / 240, geometry);
  assert.equal(state.angle, restingAngle, 'Resting wheel must remain at rest');
  const result = Math.floor(((360 - state.angle % 360) % 360) / 30) + 1;
  assert(result >= 1 && result <= 12);
  results.add(result);
  durations.add(steps);
  distances.push((state.angle - initialAngle) / 360);
  if (reversed) rebounds++;
}
assert(durations.size > 20, 'Starting impulse must affect duration');
assert(Math.max(...distances) - Math.min(...distances) > 1, 'Turn count must vary');
assert.equal(results.size, 12, 'Physics must allow every numbered field');
assert(rebounds > 0 && rebounds < 101, 'Rebound must depend on the final contact');
assert.equal(browser.wheelPhase(-361), -1);
console.log('OK: 101 spins settle without added energy; all 12 fields, variable durations and turn counts, optional rebound, stable resting positions.');
for (let field = 0; field < 12; field++) {
  assert.equal(browser.selectField(-(field + 0.5) * 30), field);
  assert.equal(browser.selectField(-(field + 0.5) * 30 + 360 * 5), field);
}
assert.equal(vm.runInNewContext("normalWheelFields().filter(field => field.id === 'secret').length", browser), 1);
assert.equal(vm.runInNewContext("normalWheelFields().filter(field => field.id === 'bad').length", browser), 3);
for (const donors of [1, 2, 3, 5, 9]) {
  vm.runInNewContext(`setWheelFields(Array.from({length: ${donors}}, (_, index) => ({name: 'Spelare ' + index, color: '#216149'})))`, browser);
  for (let sample = 0; sample < 11; sample++) {
    const state = { angle: sample * 33.7, velocity: 360 + sample * 24, resting: false };
    let steps = 0;
    while (!state.resting) {
      const previousEnergy = energy(state);
      browser.stepWheel(state, 1 / 240, geometry);
      assert(energy(state) <= previousEnergy + 1e-7);
      assert(++steps < 240 * 40, 'Reward wheel must settle physically');
    }
    const index = browser.selectField(state.angle);
    assert(index >= 0 && index < donors, 'Resting angle must select an eligible donor');
  }
}
vm.runInNewContext('setWheelFields(normalWheelFields())', browser);
console.log('OK: One black spy field and reward physics with 1, 2, 3, 5 and 9 named fields.');
