const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function environment({ audioContext = true, rejectPlayback = false } = {}) {
  const sounds = [];
  const gains = [];
  const sources = [];
  let contexts = 0;
  class Sound {
    constructor(file) { this.file = file; this.paused = true; this.listeners = {}; sounds.push(this); }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    play() { this.paused = false; return rejectPlayback ? Promise.reject(new Error('blocked')) : Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const node = () => ({ connect(target) { return target; }, disconnect() {} });
  class Context {
    constructor() { contexts++; this.state = 'suspended'; this.sampleRate = 1000; this.currentTime = 2; this.destination = {}; }
    async resume() { this.state = 'running'; }
    createBuffer(_, length) { return { getChannelData: () => new Float32Array(Math.floor(length)) }; }
    createBufferSource() { const source = { ...node(), start(time) { this.started = time; } }; sources.push(source); return source; }
    createGain() { const gain = { ...node(), gain: { value: 0 } }; gains.push(gain); return gain; }
    createBiquadFilter() { return { ...node(), frequency: {}, Q: {} }; }
  }
  const sandbox = { Audio: Sound, document: { addEventListener() {}, querySelectorAll: () => [] } };
  if (audioContext) sandbox.AudioContext = Context;
  for (const file of ['events.js', 'audio.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox);
  return { manager: vm.runInNewContext('AudioManager', sandbox), sandbox, sounds, gains, sources, contexts: () => contexts };
}

(async () => {
  const { manager, sandbox, sounds, gains, sources, contexts } = environment();
  const expectedSlots = vm.runInNewContext('categories.reduce((sum, category) => sum + category.events.length, 0) + fallbackEvents.length + secretEvents.length', sandbox);
  assert.equal(Object.keys(manager.events).filter(name => name.startsWith('mission.')).length, expectedSlots);
  assert(Object.values(manager.events).every(file => file === ''), 'All event files start empty');
  assert.equal(manager.play('spinStart'), null);
  assert.equal(sounds.length, 0, 'Empty events must be silent');
  assert(await manager.prepare());
  assert(await manager.prepare());
  assert.equal(contexts(), 1, 'Reuse audio context');
  manager.setVolume(0.5);
  manager.tick(0.4);
  assert.equal(gains[0].gain.value, 0.2);
  assert.equal(sources[0].started, 2.005);
  manager.events.newPlayer = 'sounds/new-player.wav';
  const cue = manager.play('newPlayer');
  assert.equal(cue.file, 'sounds/new-player.wav');
  assert.equal(cue.volume, 0.5);
  cue.listeners.ended();
  assert(!manager.activeSounds.has(cue));
  manager.events['mission.neutral.1'] = 'sounds/mission.wav';
  manager.playMission(vm.runInNewContext('categories[0].events[0]', sandbox));
  assert.equal(sounds.at(-1).file, 'sounds/mission.wav');
  manager.events.secretRoundMusic = 'sounds/spy.mp3';
  manager.syncSecretMusic(true);
  const track = manager.music;
  assert(track.loop);
  manager.syncSecretMusic(true);
  assert.equal(manager.music, track, 'Do not restart spy music on every render');
  manager.setVolume(0.25);
  assert.equal(track.volume, 0.25);
  manager.syncSecretMusic(false);
  assert(track.paused);
  assert.equal(manager.music, null);
  manager.events.wheelTick = 'sounds/tick.wav';
  manager.tick();
  assert.equal(sounds.at(-1).file, 'sounds/tick.wav');
  const count = sounds.length;
  manager.setVolume(0);
  manager.play('newPlayer');
  manager.tick();
  assert.equal(sounds.length, count, 'Mute stops new audio');
  manager.stopAll();
  assert.equal(manager.activeSounds.size, 0);
  const unsupported = environment({ audioContext: false }).manager;
  assert.equal(await unsupported.prepare(), false);
  unsupported.tick();
  const blocked = environment({ rejectPlayback: true }).manager;
  blocked.events.spinStart = 'blocked.wav';
  blocked.play('spinStart');
  await Promise.resolve();
  assert.equal(blocked.activeSounds.size, 0, 'Playback rejection must not leak or throw');
  for (const file of ['game.js', 'wheel.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    for (const match of source.matchAll(/AudioManager\.play\('([^']+)'/g)) assert(Object.hasOwn(manager.events, match[1]), match[1]);
    assert(!source.includes('new Audio(') && !source.includes('AudioContext'), 'Audio APIs belong to the manager');
  }
  console.log('OK: AudioManager event slots for all 150 missions, volume, synthetic/file ticks, persistent spy loop, mute and unavailable/blocked audio.');
})().catch(error => { console.error(error); process.exitCode = 1; });
