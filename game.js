const game = createGame();
const spin = document.querySelector('#spin');
const result = document.querySelector('#result');
const next = document.querySelector('#next');
const managePlayers = document.querySelector('#manage-players');
const playersDialog = document.querySelector('#players-dialog');
const packagesDialog = document.querySelector('#packages-dialog');
const eventDialog = document.querySelector('#event-dialog');
const playerName = document.querySelector('#player-name');
const secretDialog = document.querySelector('#secret-dialog');
const secretAssessment = document.querySelector('#secret-assessment');
let secretCountdownTimer;
let secretRevealDeadline = 0;
let secretToReveal = null;
let secretLastSecond = 10;
let wheelMode = 'normal';
let resumePending = false;
let draftPlayers = [];
let pendingEvent = null;
let nextStart = followingPlayer(game);
let nextName = nextTurn(game, nextStart).player;
let turnCompleted = false;
let spinAfterSetup = false;

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderPlayers() {
  AudioManager.syncSecretMusic(game.secretMissions.length > 0);
  const displayPlayer = game.secretReward?.owner ?? game.current;
  const count = game.counts[displayPlayer];
  document.querySelector('#player-name-display').textContent = displayPlayer;
  const packages = document.querySelector('#player-packages');
  packages.textContent = '📦'.repeat(count);
  packages.hidden = count === 0;
  document.querySelector('#player').setAttribute('aria-label', `${displayPlayer}, ${count} paket`);
  document.querySelector('#next-player').textContent = game.secretReward
    ? 'Belöningssnurr · hjulet väljer givaren'
    : `Näst på tur: ${nextName ?? 'avgörs av händelsen'}`;
  document.querySelector('#package-status').textContent = game.initialized
    ? `I mitten: ${game.middle} paket`
    : 'Börja med att ange antalet paket under Paket.';
}

function renderCounts(container, state) {
  container.replaceChildren();
  const table = node('table');
  const head = node('thead');
  const heading = node('tr');
  heading.append(node('th', 'Plats / spelare'), node('th', 'Paket'));
  head.append(heading);
  const body = node('tbody');
  const middle = node('tr');
  middle.append(node('td', 'Mitten'), node('td', state.middle));
  body.append(middle);
  state.players.forEach((name, index) => {
    const row = node('tr');
    const penalty = state.skips[name] ? ` · står över ${state.skips[name]} tur(er)` : '';
    row.append(node('td', `${index + 1}. ${name}${penalty}`), node('td', state.counts[name]));
    body.append(row);
  });
  const total = node('tr');
  total.append(node('th', 'Totalt'), node('td', state.total));
  body.append(total);
  table.append(head, body);
  container.append(table);
}

function renderPlayerEditor(focusIndex) {
  const list = document.querySelector('#edit-players');
  list.replaceChildren();
  draftPlayers.forEach((name, index) => {
    const item = node('li');
    const penalty = Object.hasOwn(game.skips, name) && game.skips[name] ? ` · står över ${game.skips[name]} tur(er)` : '';
    const label = node('span', `${name} · ${Object.hasOwn(game.counts, name) ? game.counts[name] : 0} paket${penalty}`);
    const controls = node('div');
    controls.className = 'player-controls';
    for (const [text, offset] of [['Upp', -1], ['Ned', 1], ['Ta bort', 0]]) {
      const button = node('button', text);
      button.type = 'button';
      button.setAttribute('aria-label', `${text} ${name}`);
      button.disabled = offset ? index + offset < 0 || index + offset >= draftPlayers.length : draftPlayers.length <= 2;
      button.addEventListener('click', () => {
        if (offset) {
          [draftPlayers[index], draftPlayers[index + offset]] = [draftPlayers[index + offset], draftPlayers[index]];
          AudioManager.play('playerOrderChanged');
        } else {
          draftPlayers.splice(index, 1);
          AudioManager.play('playerRemoved');
        }
        renderPlayerEditor(Math.min(Math.max(0, index + offset), draftPlayers.length - 1));
      });
      controls.append(button);
    }
    item.append(label, controls);
    list.append(item);
  });
  if (focusIndex !== undefined) list.children[focusIndex].querySelector('button:enabled').focus();
}

managePlayers.addEventListener('click', () => {
  if (managePlayers.disabled) return;
  draftPlayers = [...game.players];
  playerName.value = '';
  playerName.setCustomValidity('');
  renderPlayerEditor();
  playersDialog.showModal();
  AudioManager.play('modalOpen');
  playerName.focus();
});
playerName.addEventListener('input', () => playerName.setCustomValidity(''));
document.querySelector('#add-player').addEventListener('submit', event => {
  event.preventDefault();
  const name = playerName.value.trim();
  if (!name || draftPlayers.some(player => player.toLocaleLowerCase('sv') === name.toLocaleLowerCase('sv'))) {
    AudioManager.play('invalidInput');
    playerName.setCustomValidity(name ? 'Namnet finns redan i listan.' : 'Skriv ett namn.');
    playerName.reportValidity();
    return;
  }
  draftPlayers.push(name);
  AudioManager.play('newPlayer');
  renderPlayerEditor();
  playerName.value = '';
  playerName.focus();
});
document.querySelector('#cancel-players').addEventListener('click', () => playersDialog.close());
document.querySelector('#save-players').addEventListener('click', () => {
  updatePlayers(game, draftPlayers);
  AudioManager.play('playersSaved');
  nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  renderPlayers();
  result.textContent = `${game.current}, klicka i mitten för att snurra.`;
  playersDialog.close();
  showReadySecret();
});

function openPackages(startSpin = false) {
  spinAfterSetup = startSpin;
  document.querySelector('#package-setup').hidden = game.initialized;
  document.querySelector('#package-start-note').textContent = game.initialized
    ? `Startantal: ${game.total} paket. ${gamePhase(game) === 'distribution' ? 'Utdelning: grönt ger paket från mitten eller platsbyte.' : 'Mitten är tom: grönt kan nu även ge paket från andra spelare och byten.'}`
    : 'Hur många paket ligger i mitten vid starten? Alla börjar utan paket.';
  renderCounts(document.querySelector('#package-counts'), game);
  packagesDialog.showModal();
  AudioManager.play('modalOpen');
}

document.querySelector('#manage-packages').addEventListener('click', () => openPackages());
document.querySelector('#package-setup').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.querySelector('#package-count');
  const count = Number(input.value);
  if (!Number.isSafeInteger(count) || count < 1 || count > 999) {
    AudioManager.play('invalidInput');
    input.setCustomValidity('Ange ett heltal mellan 1 och 999.');
    input.reportValidity();
    return;
  }
  initializePackages(game, count);
  AudioManager.play('packagesInitialized');
  const shouldSpin = spinAfterSetup;
  spinAfterSetup = false;
  spin.disabled = false;
  renderPlayers();
  packagesDialog.close();
  result.textContent = `${game.current}, klicka i mitten för att snurra.`;
  if (shouldSpin) spin.click();
});
document.querySelector('#package-count').addEventListener('input', event => event.target.setCustomValidity(''));
packagesDialog.addEventListener('cancel', () => { spinAfterSetup = false; });
document.querySelector('#close-packages').addEventListener('click', () => {
  spinAfterSetup = false;
  packagesDialog.close();
});

function resolveEvent(category, random = Math.random) {
  const candidates = availableEvents(game, category);
  if (!candidates.length) {
    return createFallbackPlan(game, random);
  }
  const candidate = candidates[Math.floor(random() * candidates.length)];
  const other = candidate.others[Math.floor(random() * candidate.others.length)];
  return createEventPlan(game, candidate.event, other);
}

function showEvent(category) {
  pendingEvent = resolveEvent(category);
  AudioManager.play('missionReady');
  if (pendingEvent.isFallback) AudioManager.play('fallbackMission');
  AudioManager.playMission(pendingEvent.event);
  nextName = null;
  turnCompleted = false;
  document.querySelector('#event-card').dataset.category = category.id;
  document.querySelector('#category').textContent = `${category.label}${pendingEvent.isFallback ? ' · Juluppdrag' : ''}`;
  result.textContent = pendingEvent.text;
  next.textContent = 'Utför händelsen';
  next.disabled = false;
  renderPlayers();
}

function renderEvent() {
  const plan = pendingEvent;
  const content = document.querySelector('#event-content');
  content.replaceChildren();
  document.querySelector('#event-instruction').textContent = plan.text;
  const waiting = plan.waiting;
  if (waiting) {
    const label = node('label', waiting.type === 'choose' ? 'Välj spelare' : 'Vill ni genomföra bytet?');
    label.htmlFor = 'event-choice';
    const select = node('select');
    select.id = 'event-choice';
    waiting.options.forEach(value => {
      const option = node('option', waiting.type === 'choose' ? `${value} · ${plan.state.counts[value]} paket` : value);
      option.value = value;
      select.append(option);
    });
    content.append(label, select);
    document.querySelector('#event-confirm').textContent = 'Fortsätt';
  } else {
    content.append(node('p', 'Gör detta runt bordet. Bekräfta sedan för att registrera antalen och eventuell ny sittordning.'));
    const list = node('ul');
    plan.log.forEach(line => list.append(node('li', line)));
    content.append(list);
    const counts = node('div');
    renderCounts(counts, plan.state);
    content.append(counts);
    document.querySelector('#event-confirm').textContent = 'Bekräfta händelsen';
  }
  content.scrollTop = 0;
}

next.addEventListener('click', () => {
  if (next.disabled) return;
  if (resumePending) {
    resumePending = false;
    resumeNormalTurn();
    return;
  }
  if (pendingEvent) {
    if (!pendingEvent.waiting && !pendingEvent.done) advancePlayablePlan(pendingEvent);
    renderEvent();
    eventDialog.showModal();
    AudioManager.play('modalOpen');
    return;
  }
  if (!turnCompleted) return;
  completeSecretRoundProgress(game, nextStart);
  const skipped = startTurn(game, nextStart);
  skipped.forEach(name => completeSecretTurn(game, name));
  if (skipped.length) AudioManager.play('skippedTurn');
  AudioManager.play('nextPlayer');
  nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  turnCompleted = false;
  renderPlayers();
  next.disabled = true;
  next.textContent = 'Klart – nästa tur';
  spin.disabled = false;
  managePlayers.disabled = false;
  document.querySelector('#category').textContent = 'Dags att snurra';
  const skippedText = skipped.length === 1 ? `${skipped[0]} står över. `
    : skipped.length > 1 ? `${skipped.length} turer hoppas över. ` : '';
  result.textContent = `${skippedText}${game.current}, klicka i mitten för att snurra.`;
  showReadySecret();
});
document.querySelector('#event-confirm').addEventListener('click', () => {
  if (!pendingEvent) return;
  if (pendingEvent.waiting) {
    advancePlayablePlan(pendingEvent, document.querySelector('#event-choice').value);
    renderEvent();
    (document.querySelector('#event-choice') ?? document.querySelector('#event-confirm')).focus();
    return;
  }
  if (!pendingEvent.done) return;
  AudioManager.play('eventConfirmed');
  if (game.middle !== pendingEvent.state.middle || game.players.some(name => game.counts[name] !== pendingEvent.state.counts[name])) {
    AudioManager.play('packagesChanged');
  }
  if (game.players.some((name, index) => name !== pendingEvent.state.players[index])) AudioManager.play('seatsChanged');
  Object.assign(game, pendingEvent.state);
  nextStart = pendingEvent.nextStart;
  nextName = pendingEvent.next;
  pendingEvent = null;
  turnCompleted = true;
  renderPlayers();
  next.textContent = `Klart – ${nextName} snurrar`;
  eventDialog.close();
});
document.querySelector('#close-event').addEventListener('click', () => eventDialog.close());

function handleWheelResult(field) {
  if (wheelMode === 'reward') finishSecretReward(field.name);
  else {
    const cue = { neutral: 'stopNeutral', good: 'stopGood', bad: 'stopBad', secret: 'stopSecret' }[field.id];
    if (cue) AudioManager.play(cue);
    if (field.id === 'secret') beginSecretMission();
    else showEvent(field);
  }
}

function finishSecretTurn(message) {
  pendingEvent = null;
  nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  turnCompleted = true;
  result.textContent = message;
  next.disabled = false;
  next.textContent = `Klart – ${nextName} snurrar`;
  renderPlayers();
}

function beginSecretMission() {
  spin.disabled = true;
  managePlayers.disabled = true;
  next.disabled = true;
  document.querySelector('#event-card').dataset.category = 'secret';
  document.querySelector('#category').textContent = 'Hemligt uppdrag';
  result.textContent = 'HEMLIGT UPPDRAG – alla andra tittar bort!';
  secretToReveal = assignSecretMission(game);
  AudioManager.syncSecretMusic(game.secretMissions.length > 0);
  if (!secretToReveal) {
    AudioManager.play('secretAlreadyActive');
    finishSecretTurn('Du har redan ett hemligt uppdrag. Fortsätt med det tills rundan är klar.');
    return;
  }
  document.querySelector('#secret-prompt').textContent = `${game.current} ska läsa. Alla andra tittar bort!`;
  document.querySelector('#secret-description').textContent = '';
  document.querySelector('#secret-description').hidden = true;
  document.querySelector('#secret-read').hidden = true;
  document.querySelector('#secret-countdown').hidden = false;
  document.querySelector('#secret-countdown').textContent = '10';
  secretRevealDeadline = performance.now() + 10000;
  secretLastSecond = 10;
  secretDialog.showModal();
  AudioManager.play('secretCountdown');
  secretCountdownTimer = setInterval(updateSecretCountdown, 100);
}

function updateSecretCountdown() {
  const seconds = Math.max(0, Math.ceil((secretRevealDeadline - performance.now()) / 1000));
  document.querySelector('#secret-countdown').textContent = seconds;
  if (seconds !== secretLastSecond && seconds > 0) AudioManager.play('secretCountdownTick');
  secretLastSecond = seconds;
  if (seconds > 0 || !secretToReveal) return;
  clearInterval(secretCountdownTimer);
  AudioManager.play('secretReveal');
  AudioManager.playMission(secretToReveal.text);
  document.querySelector('#secret-countdown').hidden = true;
  document.querySelector('#secret-prompt').textContent = `Endast ${secretToReveal.owner} läser nu.`;
  const description = document.querySelector('#secret-description');
  description.textContent = `${secretToReveal.text} Du har en runda på dig. Avslöja inte uppdraget!`;
  description.hidden = false;
  document.querySelector('#secret-read').hidden = false;
  document.querySelector('#secret-read').focus();
}

secretDialog.addEventListener('cancel', event => event.preventDefault());
secretAssessment.addEventListener('cancel', event => event.preventDefault());
document.querySelector('#secret-read').addEventListener('click', () => {
  if (document.querySelector('#secret-read').hidden || !secretToReveal) return;
  document.querySelector('#secret-description').textContent = '';
  document.querySelector('#secret-description').hidden = true;
  secretToReveal = null;
  AudioManager.play('secretAccepted');
  secretDialog.close();
  finishSecretTurn('Hemligt uppdrag mottaget. Du har en runda på dig!');
});

function showReadySecret() {
  const mission = readySecretMission(game);
  if (!mission || game.secretReward) return false;
  if (secretAssessment.open) return true;
  spin.disabled = true;
  managePlayers.disabled = true;
  next.disabled = true;
  document.querySelector('#secret-question').textContent = `Klarade ${mission.owner} sitt hemliga uppdrag?`;
  secretAssessment.showModal();
  AudioManager.play('secretAssessment');
  return true;
}

function resumeNormalTurn(message) {
  AudioManager.play('gameResumed');
  wheelMode = 'normal';
  setWheelFields(normalWheelFields());
  next.disabled = true;
  spin.disabled = false;
  managePlayers.disabled = false;
  nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  renderPlayers();
  document.querySelector('#event-card').dataset.category = 'neutral';
  document.querySelector('#category').textContent = 'Dags att snurra';
  result.textContent = message ?? `${game.current}, klicka i mitten för att snurra.`;
  showReadySecret();
}

function assessSecret(success) {
  if (!secretAssessment.open) return;
  const mission = readySecretMission(game);
  if (!mission) return;
  const reward = resolveSecretMission(game, mission.owner, success);
  AudioManager.play(success ? 'secretSuccess' : 'secretFailure');
  secretAssessment.close();
  if (!reward) {
    if (success) AudioManager.play('rewardUnavailable');
    resumeNormalTurn(success ? `${mission.owner} klarade uppdraget, men ingen annan har paket att ge. Spelet fortsätter.`
      : 'Ingen belöningssnurr. Spelet fortsätter.');
    return;
  }
  wheelMode = 'reward';
  AudioManager.play('rewardStart');
  const colors = ['#216149', '#36578a', '#874953', '#78602b'];
  setWheelFields(reward.donors.map((name, index) => ({ id: 'reward', name, color: colors[index % colors.length] })));
  renderPlayers();
  document.querySelector('#category').textContent = 'Belöningssnurr';
  result.textContent = `Snurra! Den som hjulet stannar på ger ett paket till ${reward.owner}.`;
  spin.disabled = false;
}

function finishSecretReward(donor) {
  const owner = awardSecretReward(game, donor);
  AudioManager.play('rewardStop');
  AudioManager.play('packageTransfer');
  wheelMode = 'normal';
  setWheelFields(normalWheelFields());
  renderPlayers();
  document.querySelector('#category').textContent = 'Belöning utdelad';
  result.textContent = `${donor} ger ett paket till ${owner}!`;
  resumePending = true;
  next.disabled = false;
  next.textContent = 'Fortsätt spelet';
}

document.querySelector('#secret-yes').addEventListener('click', () => assessSecret(true));
document.querySelector('#secret-no').addEventListener('click', () => assessSecret(false));
spin.disabled = false;
renderPlayers();
