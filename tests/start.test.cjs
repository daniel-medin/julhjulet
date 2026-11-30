const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page() {
  const elements = new Map();
  const frames = [];
  const drawing = new Proxy({}, { get: () => () => {}, set: () => true });
  function element() {
    return {
      listeners: {}, children: [], dataset: {}, disabled: false, hidden: false, open: false,
      clientWidth: 484, width: 800, offsetHeight: 500, offsetTop: -20, offsetWidth: 12,
      getContext: () => drawing,
      setAttribute() {}, focus() {}, setCustomValidity() {}, reportValidity() {},
      append(...items) { this.children.push(...items); },
      replaceChildren() { this.children = []; },
      addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); },
      emit(type) { this.listeners[type]?.forEach(listener => listener({ target: this, preventDefault() {} })); },
      click() { if (!this.disabled) this.emit('click'); },
      showModal() { this.open = true; },
      close() { this.open = false; this.emit('close'); },
    };
  }
  const sandbox = {
    document: {
      addEventListener() {}, querySelectorAll: () => [], createElement: element,
      querySelector(selector) { if (!elements.has(selector)) elements.set(selector, element()); return elements.get(selector); },
    },
    performance: { now: () => 0 },
    matchMedia: () => ({ matches: true }),
    getComputedStyle: () => ({ transformOrigin: '6px 5px' }),
    requestAnimationFrame: frame => frames.push(frame),
    setInterval: () => 1, clearInterval() {},
  };
  for (const file of ['events.js', 'game-state.js', 'audio.js', 'game.js', 'wheel.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox);
  }
  return { elements, frames, sandbox, get: selector => sandbox.document.querySelector(selector) };
}

const cancelled = page();
assert.equal(cancelled.get('#spin').disabled, false);
cancelled.get('#spin').click();
assert(cancelled.get('#packages-dialog').open, 'First spin must open package setup');
cancelled.get('#close-packages').click();
cancelled.get('#manage-packages').click();
cancelled.get('#package-count').value = '12';
cancelled.get('#package-setup').emit('submit');
assert.equal(cancelled.frames.length, 0, 'Cancelled auto-spin must not start from header setup');
assert.equal(cancelled.get('#spin').disabled, false);

const started = page();
vm.runInNewContext('AudioManager.prepare = () => new Promise(() => {})', started.sandbox);
started.get('.pointer').offsetHeight = 48;
started.get('#spin').click();
assert(started.get('#packages-dialog').open);
started.get('#package-count').value = '12';
started.get('#package-setup').emit('submit');
assert.equal(started.get('#packages-dialog').open, false);
assert.equal(started.frames.length, 1, 'Spin must schedule animation without waiting for audio');
assert.equal(started.get('#spin').disabled, true);
started.get('#wheel').style = {};
started.get('.pointer').style = {};
started.frames.shift()(17);
assert(vm.runInNewContext('pendingEvent !== null || secretDialog.open', started.sandbox), 'Wheel must reach an actual event despite blocked audio');
console.log('OK: First spin opens setup, saving auto-spins, cancellation is respected, and unavailable audio cannot block a complete spin.');
