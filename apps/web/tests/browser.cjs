const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page({ storage = new Map(), storageBlocked = false, reducedMotion = true, random = Math.random, rooms = false, hash = '' } = {}) {
  const elements = new Map();
  const frames = [];
  const clock = { value: 0 };
  const windowListeners = {};
  const drawing = new Proxy({}, { get: () => () => {}, set: () => true });
  function element(tagName = '') {
    return {
      tagName, style: {}, textContent: '', value: '', listeners: {}, children: [], dataset: {},
      disabled: false, hidden: false, open: false,
      clientWidth: 484, clientHeight: 64, width: 800, offsetHeight: tagName === 'li' ? 50 : 500,
      offsetTop: 0, offsetWidth: 12, offsetLeft: 0, scrollLeft: 0, scrollTop: 0,
      getContext: () => drawing,
      setAttribute() {}, focus() {}, scrollIntoView() {}, setCustomValidity() {}, reportValidity() {},
      scrollTo({left, top}) { this.scrollLeft = left; this.scrollTop = top; },
      append(...items) { this.children.push(...items); items.forEach(item => { if (item?.id) elements.set('#' + item.id, item); }); },
      removeChild(item) { this.children.splice(this.children.indexOf(item), 1); },
      replaceChildren() { this.children.forEach(item => { if (item?.id && elements.get('#' + item.id) === item) elements.delete('#' + item.id); }); this.children = []; },
      addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); },
      emit(type) { this.listeners[type]?.forEach(listener => listener({ target: this, preventDefault() {} })); },
      click() { if (!this.disabled) this.emit('click'); },
      showModal() { this.open = true; },
      close() { this.open = false; this.emit('close'); },
    };
  }
  const dialogs = ['event-details', 'players-dialog', 'packages-dialog', 'secret-dialog', 'secret-assessment', 'settings-dialog', 'final-opening'];
  const get = selector => {
    if (!elements.has(selector)) {
      const item = element();
      if (selector === '.pointer') item.offsetHeight = 48;
      if (selector === '#event-card') item.dataset.category = 'neutral';
      elements.set(selector, item);
    }
    return elements.get(selector);
  };
  const checkStorage = () => { if (storageBlocked) throw new Error('Storage unavailable'); };
  const sandbox = {
    crypto: require('node:crypto').webcrypto,
    Math: Object.assign(Object.create(Math), { random }),
    document: {
      addEventListener() {}, createElement: element, querySelector: get,
      querySelectorAll(selector) {
        return selector.startsWith('dialog') ? dialogs.map(id => get('#' + id)).filter(item => selector === 'dialog' || item.open) : [];
      },
    },
    window: { scrollTo() {}, addEventListener(type, listener) { (windowListeners[type] ??= []).push(listener); } },
    localStorage: {
      getItem(key) { checkStorage(); return storage.get(key) ?? null; },
      setItem(key, value) { checkStorage(); storage.set(key, value); },
      removeItem(key) { checkStorage(); storage.delete(key); },
    },
    performance: { now: () => clock.value },
    matchMedia: () => ({ matches: reducedMotion }),
    getComputedStyle: () => ({ transformOrigin: '6px 5px' }),
    requestAnimationFrame: frame => frames.push(frame),
    setInterval: () => 1, clearInterval() {},
  };
  if (rooms) sandbox.window.location = { hash, reload() { this.reloaded = true; } };
  const run = source => vm.runInNewContext(source, sandbox);
  for (const file of ['events.js', 'game-state.js', 'storage.js', 'rooms.js', 'physical-wheel.js', 'audio.js', 'turn-lines.js', 'turn-headings.js', 'spin-comments.js', 'game.js', 'experience.js', 'wrapped.js', 'wheel.js']) {
    run(fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8'));
  }
  return { elements, frames, sandbox, get, run, storage, clock,
    emitWindow(type) { windowListeners[type]?.forEach(listener => listener()); },
    frame(time) { clock.value = time; frames.shift()?.(time); },
  };
}
module.exports = { page };
