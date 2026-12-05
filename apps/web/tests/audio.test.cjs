const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function environment({ audioContext = true, rejectPlayback = false, musicStorage, ownerId } = {}) {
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
  const lifecycle = {};
  const sandbox = {
    Audio: Sound,
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => ({ addEventListener() {}, setAttribute() {} }) },
    window: { addEventListener(type, handler) { lifecycle[type] = handler; } },
  };
  if (musicStorage) {
    sandbox.crypto = { randomUUID: () => ownerId };
    sandbox.localStorage = musicStorage;
  }
  if (audioContext) sandbox.AudioContext = Context;
  for (const file of ['events.js', 'audio.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8'), sandbox);
  return { manager: vm.runInNewContext('AudioManager', sandbox), sandbox, sounds, gains, sources, lifecycle, contexts: () => contexts };
}

(async () => {
  const { manager, sandbox, sounds, gains, sources, contexts, lifecycle } = environment();
  const expectedSlots = vm.runInNewContext('categories.reduce((sum, category) => sum + category.events.length, 0) + fallbackEvents.length + secretEvents.length', sandbox);
  assert.equal(Object.keys(manager.events).filter(name => name.startsWith('mission.')).length, expectedSlots);
  for (const [name, file] of Object.entries(manager.events)) {
    if (name === 'wheelTick') assert.equal(file, '', 'Keep the synthetic wheel tick');
    else {
      assert.match(file, /^sounds\/[\w-]+\.mp3$/);
      assert(fs.statSync(path.join(__dirname, '..', 'public', file)).size > 0, name);
    }
  }
  assert.equal(manager.play('spinStart').file, manager.events.spinStart);
  assert.equal(manager.play('unknown'), null);
  assert(await manager.prepare());
  assert(await manager.prepare());
  assert.equal(contexts(), 1, 'Reuse audio context');
  manager.setVolume(0.5);
  manager.tick(0.4);
  assert.equal(gains.at(-1).gain.value, 0.2);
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
  assert.equal(track.volume, 0.25 * 0.32);
  manager.lobbyMusicPosition = 12;
  manager.syncLobbyMusic(true);
  assert(track.paused, 'Only one music track plays at a time');
  const lobby = manager.music;
  assert.equal(lobby.file, manager.events.lobbyMusic);
  assert.equal(lobby.currentTime, 12, 'Resume Christmas music when the room opens');
  assert(lobby.loop);
  manager.syncLobbyMusic(true);
  assert.equal(manager.music, lobby, 'Guide updates reuse the same track');
  lobby.currentTime = 27;
  lifecycle.pagehide();
  assert(lobby.paused, 'Pause before navigating away or entering the back/forward cache');
  manager.syncLobbyMusic(true);
  assert(lobby.paused, 'Rendering a cached page cannot restart music');
  lifecycle.pageshow();
  lifecycle.pageshow();
  assert.equal(manager.music, lobby, 'Restoring the page reuses the same track');
  assert(!lobby.paused);
  assert.equal(lobby.currentTime, 27);
  sandbox.document.hasFocus = () => false;
  lifecycle.blur();
  manager.syncMusic();
  assert(lobby.paused, 'Background tabs stay quiet even when the game renders');
  sandbox.document.hasFocus = () => true;
  lifecycle.focus();
  assert.equal(manager.music, lobby);
  assert(!lobby.paused);
  const effect = manager.play('newPlayer');
  manager.setMuted(true);
  assert(lobby.paused);
  assert(effect.paused, 'Muting stops effects that are already playing');
  const mutedTicks = sources.length;
  assert.equal(manager.play('newPlayer'), null);
  manager.tick();
  assert.equal(sources.length, mutedTicks, 'Muting suppresses new wheel ticks');
  assert.equal(manager.tickOutput.gain.value, 0, 'Muting cuts off a tick that is already playing');
  manager.setMuted(false);
  assert.equal(manager.music, lobby, 'Unmuting resumes the existing music track');
  assert(!lobby.paused);
  assert.equal(manager.tickOutput.gain.value, 1);
  manager.syncLobbyMusic(false);
  assert.equal(manager.music.file, manager.events.secretRoundMusic, 'Resume spy music when returning to the game');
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
  blocked.syncSecretMusic(true);
  await Promise.resolve();
  assert.equal(blocked.music, null, 'A refused loop can retry on the next gesture');
  assert(blocked.secretMusicActive);
  const shared = new Map();
  const musicStorage = { getItem: key => shared.get(key), setItem: (key, value) => shared.set(key, value), removeItem: key => shared.delete(key) };
  const firstTab = environment({ musicStorage, ownerId: 'first' });
  const secondTab = environment({ musicStorage, ownerId: 'second' });
  firstTab.manager.syncLobbyMusic(true);
  const firstTrack = firstTab.manager.music;
  secondTab.manager.syncLobbyMusic(true);
  assert.equal(secondTab.manager.music, null, 'A second tab cannot start in the background');
  secondTab.lifecycle.focus();
  firstTab.lifecycle.storage({ key: 'julhjulet.music-owner', newValue: 'second' });
  assert(firstTrack.paused, 'Yield to the active tab');
  firstTab.manager.syncLobbyMusic(true);
  assert(firstTrack.paused, 'Rendering a background tab cannot reclaim music');
  secondTab.lifecycle.pagehide();
  firstTab.lifecycle.focus();
  assert.equal(firstTab.manager.music, firstTrack, 'Focus reuses the previously paused track');
  assert(!firstTrack.paused);
  for (const file of ['game.js', 'wheel.js', 'rooms.js', 'experience.js', 'wrapped.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8');
    for (const match of source.matchAll(/AudioManager\.play\('([^']+)'/g)) assert(Object.hasOwn(manager.events, match[1]), match[1]);
    assert(!source.includes('new Audio(') && !source.includes('AudioContext'), 'Audio APIs belong to the manager');
  }
  console.log('OK: AudioManager event slots for all 150 missions, volume, synthetic/file ticks, persistent spy loop, mute and unavailable/blocked audio.');
})().catch(error => { console.error(error); process.exitCode = 1; });
