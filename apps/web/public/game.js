const game = createGame();
const savedSession = RoomManager.enabled && !RoomManager.code ? null : GameStorage.load();
let physicalWheelAddress = savedSession?.physicalWheelAddress ?? null;
let physicalBuzzerEnabled = savedSession?.physicalBuzzerEnabled === true;
let webWheelForTurn = savedSession?.webWheelForTurn === true;
let restoringSession = false;
const spin = document.querySelector('#spin');
const result = document.querySelector('#result');
const eventReveal = document.querySelector('#event-reveal');
const eventCard = document.querySelector('#event-card');
const next = document.querySelector('#next');
const managePlayers = document.querySelector('#manage-players');
const playersDialog = document.querySelector('#players-dialog');
const packagesDialog = document.querySelector('#packages-dialog');
const eventDetails = document.querySelector('#event-details');
const eventChoiceRow = document.querySelector('#event-choice-row');
const playerSpeech = document.querySelector('#player-speech');
const turnHeading = document.querySelector('#turn-heading');
const playerName = document.querySelector('#player-name');
const secretDialog = document.querySelector('#secret-dialog');
const secretReadyButton = document.querySelector('#secret-ready');
const secretAssessment = document.querySelector('#secret-assessment');
const settingsDialog = document.querySelector('#settings-dialog');
const skipPlayer = document.querySelector('#skip-player');
const finalOpening = document.querySelector('#final-opening');
let secretToReveal = null;
let wheelMode = 'normal';
let resumePending = false;
let draftPlayers = [];
let pendingEvent = null;
let recentlySkipped = [];
let turnHeadingIndex = -1;
let lastEvent = null;
let nextStart = followingPlayer(game);
let nextName = nextTurn(game, nextStart).player;
let turnCompleted = false;
let spinAfterSetup = false;

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function avatarImage(avatar) {
  const image = node('img');
  image.className = 'player-avatar';
  image.src = `avatars/${avatar}.png`;
  image.alt = '';
  return image;
}

function renderPlayers() {
  AudioManager.syncSecretMusic(game.secretMissions.length > 0);
  const displayPlayer = game.secretReward?.owner ?? game.current;
  document.querySelector('#player-avatar').src = `avatars/${playerAvatar(game, displayPlayer)}.png`;
  document.querySelector('#player-name-display').textContent = displayPlayer;
  document.querySelector('#package-status').textContent = game.initialized
    ? `I mitten: ${game.middle} paket`
    : 'Börja med att ange antalet paket under Paket.';
  document.querySelector('#spin-progress').textContent = `Spelsnurr: ${game.spinsPlayed} / ${game.spinLimit}`;
  document.querySelector('#physical-package-count').textContent = game.initialized
    ? `I mitten: ${game.middle}/${game.total}` : 'I mitten: –';
  document.querySelector('#physical-spin-count').textContent = `Spelsnurr: ${game.spinsPlayed}/${game.spinLimit}`;
  renderTurnOrder(displayPlayer);
  updateSkipButton();
}

function renderTurnOrder(activePlayer) {
  const list = document.querySelector('#turn-list');
  const order = JSON.stringify(game.players);
  const changed = list.dataset.order !== order;
  if (changed) {
    list.replaceChildren();
    game.players.forEach(name => {
      const item = node('li');
      item.append(node('span', name), node('small'), avatarImage(playerAvatar(game, name)));
      list.append(item);
    });
    list.dataset.order = order;
  }
  list.dataset.active = activePlayer;
  const turnState = pendingEvent?.state ?? game;
  const skippedThisTurn = new Set(turnState.turnSkipped);
  const missionOwners = new Set(game.secretMissions.map(mission => mission.owner));
  game.players.forEach((name, index) => {
    const item = list.children[index];
    const active = name === activePlayer;
    const standsOver = skippedThisTurn.has(name) || (turnState.skips[name] > 0 && !turnState.skipProtected[name]);
    const stoodOver = !active && recentlySkipped.includes(name);
    const hasMission = missionOwners.has(name);
    item.dataset.active = String(active);
    item.dataset.skipped = String(standsOver || stoodOver);
    item.dataset.secret = String(hasMission);
    item.setAttribute('aria-current', String(active));
    item.children[1].textContent = `📦 ${game.counts[name]}`;
    const skipStatus = standsOver ? ', står över' : stoodOver ? ', stod över' : '';
    const missionStatus = hasMission ? ', hemligt uppdrag' : '';
    item.title = `${name}${skipStatus}${missionStatus}`;
    item.setAttribute('aria-label', `${name}, ${game.counts[name]} paket${active ? ', din tur' : ''}${skipStatus}${missionStatus}`);
  });
  positionTurnOutline();
}

function positionTurnOutline() {
  const list = document.querySelector('#turn-list');
  const item = list.children[game.players.indexOf(list.dataset.active)];
  if (!item) return;
  const outline = document.querySelector('#turn-outline');
  outline.style.width = `${item.offsetWidth}px`;
  outline.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop}px)`;
  const strip = document.querySelector('#turn-scroll');
  const left = Math.min(item.offsetLeft, Math.max(strip.scrollLeft, item.offsetLeft + item.offsetWidth - strip.clientWidth + 8));
  const top = Math.min(item.offsetTop, Math.max(strip.scrollTop, item.offsetTop + item.offsetHeight - strip.clientHeight + 8));
  if (left !== strip.scrollLeft || top !== strip.scrollTop) {
    strip.scrollTo({ left, top,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
}

window.addEventListener('resize', positionTurnOutline);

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
  showTurnNotice();
  playersDialog.close();
  showReadySecret();
  saveSession();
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
  showTurnNotice();
  if (shouldSpin) spin.click();
  else AudioManager.play('spinReady');
  saveSession();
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
  let pool = candidates;
  if (game.middle > 0 && ['good', 'neutral'].includes(category.id)) {
    const draws = candidates.filter(candidate => candidate.event.actions.some(action =>
      action.type === 'move' && action.from === null && action.to === 'self'));
    const others = candidates.filter(candidate => !draws.includes(candidate));
    if (draws.length && others.length) {
      // Prioritera utdelningen tidigt; variationen ökar när mitten töms.
      const drawChance = game.spinsPlayed > game.spinLimit * 0.9 ? 0.98
        : 0.65 + 0.25 * game.middle / game.total + (game.counts[game.current] === 0 ? 0.05 : 0);
      pool = random() < drawChance ? draws : others;
    }
  }
  const openings = pool.filter(candidate => candidate.event.actions.some(action => ['open', 'openAll'].includes(action.type)));
  const otherActions = pool.filter(candidate => !openings.includes(candidate));
  if (openings.length && otherActions.length) {
    pool = random() < (game.middle > 0 ? 0.6 : 0.45) ? openings : otherActions;
  }
  const candidate = pool[Math.floor(random() * pool.length)];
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
  renderEvent();
  revealEventText();
  saveSession();
}

function renderEvent() {
  const plan = pendingEvent;
  eventCard.dataset.mission = 'true';
  document.querySelector('#mission-player-avatar').src = `avatars/${playerAvatar(game, plan.actor)}.png`;
  document.querySelector('#mission-player-name').textContent = plan.actor;
  if (!plan.waiting && !plan.done) advancePlayablePlan(plan);
  const pair = choosesTwoPlayers(plan.event);
  // Båda deltagarna är redan givna när ett av de här uppdragen har två alternativ.
  if (pair && plan.waiting?.key === 'a' && plan.waiting.options.length === 2) {
    advancePlayablePlan(plan, plan.waiting.options[0]);
  }
  eventReveal.hidden = true;
  const eventPool = plan.isFallback ? fallbackEvents : categories.find(category => category.id === document.querySelector('#event-card').dataset.category)?.events;
  document.querySelector('#category').textContent = plan.event.title
    ?? eventPool?.find(event => event.text === plan.event.text)?.title
    ?? 'Juluppdrag';
  eventChoiceRow.replaceChildren();
  eventChoiceRow.hidden = !plan.waiting;
  result.textContent = eventDescription(plan, false);
  next.disabled = false;
  const waiting = plan.waiting;
  if (waiting) {
    let prompt = waiting.type === 'choose' ? 'Välj spelare' : 'Vill ni genomföra bytet?';
    if (pair) prompt = waiting.key === 'a' ? 'Välj första spelaren (1 av 2)' : 'Välj andra spelaren (2 av 2)';
    const label = node('label', prompt);
    label.htmlFor = 'event-choice';
    const select = node('select');
    select.id = 'event-choice';
    select.required = true;
    const placeholder = node('option', waiting.type === 'choose' ? 'Välj en spelare …' : 'Välj ja eller nej …');
    placeholder.disabled = true;
    placeholder.value = '';
    select.append(placeholder);
    waiting.options.forEach(value => {
      const option = node('option', waiting.type === 'choose' ? `${value} · ${plan.state.counts[value]} paket` : value);
      option.value = value;
      select.append(option);
    });
    select.value = '';
    eventChoiceRow.append(label, select);
  }
  renderTurnOrder(game.current);
  renderEventDetails();
}

function revealEventText() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const event = pendingEvent;
  const text = result.textContent;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ';
  const duration = 480;
  const start = performance.now();
  let lastFrame = -1;
  eventReveal.hidden = false;
  AudioManager.play('missionGlitch', { strength: 0.55 });

  function revealFrame(now) {
    const elapsed = Math.max(0, now - start);
    if (pendingEvent !== event || eventReveal.hidden || elapsed >= duration) {
      eventReveal.hidden = true;
      return;
    }
    const frame = Math.floor(elapsed / 40);
    if (frame !== lastFrame) {
      const readable = Math.floor(text.length * elapsed / duration);
      eventReveal.textContent = text.replace(/\p{L}/gu, (letter, index) => {
        if (index < readable) return letter;
        const scrambled = letters[(index * 7 + frame * 11) % letters.length];
        return letter === letter.toUpperCase() ? scrambled : scrambled.toLowerCase();
      });
      lastFrame = frame;
    }
    requestAnimationFrame(revealFrame);
  }
  revealFrame(start);
}

function renderEventDetails() {
  const content = document.querySelector('#event-content');
  content.replaceChildren();
  const event = pendingEvent ?? lastEvent;
  if (!event) {
    content.append(node('p', 'Här visas detaljerna när hjulet har stannat.'));
  } else if (pendingEvent?.waiting) {
    content.append(node('p', 'Gör valet för att se paketantal och sittordning efter slaget.'));
  } else {
    if (pendingEvent) {
      const description = eventDescription(pendingEvent);
      if (description !== result.textContent) content.append(node('p', description));
      content.append(node('p', 'Paket och sittordning efter slaget. Ändringarna sparas när ni trycker på Nästa.'));
    } else {
      content.append(node('p', `Senaste vanliga slaget för ${lastEvent.actor}`), node('p', lastEvent.description));
    }
    const list = node('ul');
    event.log.forEach(line => list.append(node('li', line)));
    content.append(list);
    const counts = node('div');
    renderCounts(counts, event.state);
    content.append(counts);
  }
  content.scrollTop = 0;
}

function showTurnSpeech() {
  playerSpeech.textContent = turnLines[Math.floor(Math.random() * turnLines.length)];
}

function showNextTurnHeading() {
  turnHeadingIndex = (turnHeadingIndex + 1) % turnHeadings.length;
  turnHeading.textContent = turnHeadings[turnHeadingIndex];
}

function showTurnNotice(message = '') {
  eventCard.dataset.mission = 'false';
  document.querySelector('#event-card').dataset.category = 'neutral';
  document.querySelector('#category').textContent = '';
  result.textContent = message;
}

next.addEventListener('click', () => {
  if (next.disabled) return;
  if (resumePending) {
    resumePending = false;
    if (turnCompleted) advanceNormalTurn();
    else {
      resumeNormalTurn();
      if (!spin.disabled) showTurnSpeech();
    }
    return;
  }
  if (pendingEvent) {
    if (pendingEvent.waiting) {
      const choice = document.querySelector('#event-choice');
      if (!pendingEvent.waiting.options.includes(choice.value)) {
        AudioManager.play('invalidInput');
        choice.focus();
        choice.reportValidity();
        return;
      }
      advancePlayablePlan(pendingEvent, choice.value);
      renderEvent();
      saveSession();
      focusNextControl();
    } else {
      commitPendingEvent();
      if (!maybeFinishGame() && !showReadySecret()) advanceNormalTurn();
    }
    return;
  }
  if (!turnCompleted) return;
  advanceNormalTurn();
});

function advanceNormalTurn(manuallySkipped = null) {
  playerSpeech.textContent = '';
  if (maybeFinishGame()) return;
  webWheelForTurn = false;
  const bypassed = game.turnSkipped;
  completeSecretRoundProgress(game, nextStart, game.turnSkipped);
  const skipped = startTurn(game, nextStart);
  recentlySkipped = [...new Set([...recentlySkipped, ...bypassed, ...skipped, manuallySkipped].filter(Boolean))];
  skipped.forEach(name => completeSecretTurn(game, name));
  if (skipped.length) AudioManager.play('skippedTurn');
  nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  turnCompleted = false;
  renderPlayers();
  next.disabled = true;
  spin.disabled = false;
  managePlayers.disabled = false;
  showTurnNotice();
  if (!showReadySecret()) {
    showNextTurnHeading();
    AudioManager.play('spinReady');
    if (!manuallySkipped) {
      showTurnSpeech();
      focusSpinControl();
    }
  }
  saveSession();
}
function commitPendingEvent() {
  if (!pendingEvent?.done) return;
  AudioManager.play('eventConfirmed');
  if (game.middle !== pendingEvent.state.middle || game.players.some(name => game.counts[name] !== pendingEvent.state.counts[name])) {
    AudioManager.play('packagesChanged');
  }
  if (game.players.some((name, index) => name !== pendingEvent.state.players[index])) AudioManager.play('seatsChanged');
  trackInventory(game, pendingEvent.state);
  countStat(pendingEvent.state, pendingEvent.actor, 'missions');
  if (pendingEvent.isFallback) countStat(pendingEvent.state, pendingEvent.actor, 'fallback');
  if (pendingEvent.event.effect === 'repeat') countStat(pendingEvent.state, pendingEvent.actor, 'repeats');
  const actorCount = pendingEvent.state.counts[pendingEvent.actor];
  if (actorCount === 0) countStat(pendingEvent.state, pendingEvent.actor, 'emptyEnds');
  if (actorCount === Math.max(...Object.values(pendingEvent.state.counts)) && actorCount > 0) countStat(pendingEvent.state, pendingEvent.actor, 'richEnds');
  Object.assign(game, pendingEvent.state);
  result.textContent = eventDescription(pendingEvent, false);
  nextStart = pendingEvent.nextStart;
  nextName = pendingEvent.next;
  const { players, counts, skips, middle, total } = pendingEvent.state;
  lastEvent = {
    actor: pendingEvent.actor, description: eventDescription(pendingEvent), log: pendingEvent.log,
    state: { players: [...players], counts: { ...counts }, skips: { ...skips }, middle, total },
  };
  pendingEvent = null;
  eventCard.dataset.mission = 'false';
  turnCompleted = true;
  renderPlayers();
  renderEventDetails();
  eventChoiceRow.hidden = true;
  eventChoiceRow.replaceChildren();
  completeSecretTurn(game, game.current);
}
document.querySelector('#show-event-details').addEventListener('click', () => {
  eventDetails.showModal();
  AudioManager.play('modalOpen');
});
eventChoiceRow.addEventListener('change', () => saveSession());

function handleWheelResult(field) {
  if (wheelMode === 'reward') finishSecretReward(field.name);
  else {
    countStat(game, game.current, field.id === 'secret' ? 'secretHits' : field.id);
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
  renderPlayers();
  completeSecretTurn(game, game.current);
  if (!maybeFinishGame() && !showReadySecret()) {
    syncPhysicalBuzzer();
    focusNextControl();
  }
  saveSession();
}

function beginSecretMission() {
  spin.disabled = true;
  managePlayers.disabled = true;
  next.disabled = true;
  document.querySelector('#event-card').dataset.category = 'secret';
  document.querySelector('#category').textContent = 'Hemligt uppdrag';
  result.textContent = 'HEMLIGT UPPDRAG – alla andra tittar bort!';
  secretToReveal = assignSecretMission(game);
  renderPlayers();
  if (!secretToReveal) {
    AudioManager.play('secretAlreadyActive');
    finishSecretTurn('Du har redan ett hemligt uppdrag. Fortsätt med det tills rundan är klar.');
    return;
  }
  openSecretReading(secretToReveal);
}

function secretReaderName(name, prefix = 'Spelare') {
  return /^\d+$/.test(name) ? `${prefix} ${name}` : name;
}

function openSecretReading(mission) {
  secretToReveal = mission;
  spin.disabled = true;
  managePlayers.disabled = true;
  next.disabled = true;
  document.querySelector('#secret-prompt').textContent = `${secretReaderName(mission.owner)} ska läsa. Alla andra tittar bort!`;
  document.querySelector('#secret-description').textContent = '';
  document.querySelector('#secret-description').hidden = true;
  document.querySelector('#secret-read').hidden = true;
  secretReadyButton.hidden = false;
  secretDialog.showModal();
  saveSession();
}

secretReadyButton.addEventListener('click', () => {
  if (secretReadyButton.hidden || !secretToReveal) return;
  AudioManager.play('secretReveal');
  AudioManager.playMission(secretToReveal.text);
  secretReadyButton.hidden = true;
  document.querySelector('#secret-prompt').textContent = `Endast ${secretReaderName(secretToReveal.owner, 'spelare')} läser nu.`;
  const description = document.querySelector('#secret-description');
  description.textContent = `${secretToReveal.text} Du har en runda på dig. Avslöja inte uppdraget!`;
  description.hidden = false;
  document.querySelector('#secret-read').hidden = false;
  document.querySelector('#secret-read').focus();
});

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
  saveSession();
  return true;
}

function resumeNormalTurn(message) {
  if (maybeFinishGame()) return;
  webWheelForTurn = false;
  showPlayScreen();
  wheelMode = 'normal';
  setWheelFields(normalWheelFields());
  next.disabled = !turnCompleted;
  spin.disabled = turnCompleted;
  managePlayers.disabled = turnCompleted;
  if (!turnCompleted) nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  renderPlayers();
  showTurnNotice(message);
  if (!showReadySecret()) {
    if (!turnCompleted) showNextTurnHeading();
    AudioManager.play(turnCompleted ? 'gameResumed' : 'spinReady');
    if (turnCompleted) {
      syncPhysicalBuzzer();
      focusNextControl();
    }
    else focusSpinControl();
  }
  saveSession();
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
  webWheelForTurn = false;
  setWheelFields(rewardWheelFields(reward));
  renderPlayers();
  document.querySelector('#category').textContent = 'Belöningssnurr';
  result.textContent = physicalWheelAddress
    ? `Ett snurr på det fysiska hjulet lottar vem som ger ett paket till ${reward.owner}.`
    : `Snurra! Den som hjulet stannar på ger ett paket till ${reward.owner}.`;
  spin.disabled = false;
  showNextTurnHeading();
  AudioManager.play('rewardStart');
  focusSpinControl();
  saveSession();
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
  saveSession();
}

document.querySelector('#secret-yes').addEventListener('click', () => assessSecret(true));
document.querySelector('#secret-no').addEventListener('click', () => assessSecret(false));
spin.disabled = false;
renderPlayers();

function updateStorageWarning() {
  const warning = document.querySelector('#storage-warning');
  warning.hidden = !GameStorage.error;
  warning.textContent = GameStorage.error === 'invalid'
    ? 'Det sparade spelet kunde inte läsas. Sparningen finns kvar. Återställ via Inställningar för att börja om.'
    : GameStorage.error ? 'Spelet kan inte sparas i den här webbläsaren just nu.' : '';
}

function saveSession() {
  updateSkipButton();
  if (RoomManager.enabled && !RoomManager.code) return;
  if (restoringSession) return;
  syncPhysicalWheel();
  syncPhysicalBuzzer();
  GameStorage.save({
    version: 1, game, pendingEvent, lastEvent, nextStart, nextName, turnCompleted, wheelMode, resumePending,
    physicalWheelAddress, physicalBuzzerEnabled, webWheelForTurn,
    readingSecret: secretToReveal?.owner ?? null,
    wheel: getWheelSnapshot(), setup: setupDraft,
    ui: {
      categoryId: document.querySelector('#event-card').dataset.category ?? 'neutral',
      category: document.querySelector('#category').textContent ?? '',
      result: result.textContent ?? '', nextLabel: next.textContent ?? '',
      spinDisabled: spin.disabled, nextDisabled: next.disabled, playersDisabled: managePlayers.disabled,
      eventChoice: document.querySelector('#event-choice')?.value ?? null,
      recentlySkipped,
      turnHeading: turnHeadingIndex,
      wrappedPage,
    },
  });
  updateStorageWarning();
}

function initializeSession() {
  if (RoomManager.enabled && !RoomManager.code) { showRoomLanding(); return; }
  document.querySelector('#room-screen').hidden = true;
  document.querySelector('#play-screen').hidden = false;
  if (RoomManager.code) {
    const roomLabel = `Rum: ${RoomManager.code}`;
    document.querySelector('#active-room-code').hidden = false;
    document.querySelector('#active-room-code').textContent = roomLabel;
    document.querySelector('#leave-room').hidden = false;
    try {
      const arrival = JSON.parse(sessionStorage.getItem('julhjulet.room-arrival'));
      if (arrival?.code === RoomManager.code) {
        sessionStorage.removeItem('julhjulet.room-arrival');
        if (Number.isFinite(arrival.musicTime)) AudioManager.lobbyMusicPosition = arrival.musicTime;
        AudioManager.play(arrival.created ? 'roomCreated' : 'roomJoined');
      }
    } catch { /* Ljudet är valfritt. */ }
  }
  if (!savedSession) {
    updateStorageWarning();
    if (RoomManager.code && GameStorage.error !== 'invalid') startNewGameWizard();
    return;
  }
  restoringSession = true;
  Object.assign(game, savedSession.game);
  const ui = savedSession.ui;
  if (Array.isArray(ui.recentlySkipped)) recentlySkipped = game.players.filter(name => ui.recentlySkipped.includes(name));
  pendingEvent = savedSession.pendingEvent;
  lastEvent = savedSession.lastEvent ?? null;
  nextStart = savedSession.nextStart;
  nextName = savedSession.nextName;
  turnCompleted = savedSession.turnCompleted;
  wheelMode = savedSession.wheelMode;
  resumePending = savedSession.resumePending;
  if (turnCompleted) completeSecretTurn(game, game.current);
  setWheelFields(game.secretReward ? rewardWheelFields(game.secretReward) : normalWheelFields());
  restoreWheel(savedSession.wheel);
  renderPlayers();
  if (Number.isInteger(ui.turnHeading) && ui.turnHeading >= 0 && ui.turnHeading < turnHeadings.length) {
    turnHeadingIndex = ui.turnHeading;
    turnHeading.textContent = turnHeadings[turnHeadingIndex];
  }
  document.querySelector('#event-card').dataset.category = ui.categoryId;
  document.querySelector('#category').textContent = ui.category.replace(/(?:🎁|👍) Neutralt/, '✨ Neutralt').replace('👍 Bra', '🎁 Bra');
  result.textContent = pendingEvent ? eventDescription(pendingEvent, false) : ui.result;
  if (!pendingEvent) {
    const oldPrompt = `${game.current}, klicka i mitten för att snurra.`;
    if (ui.result.endsWith(oldPrompt)
      || ui.result.startsWith('Tidigare turstraff: ')
      || game.players.some(name => ui.result.startsWith(`${name} hoppades över.`))
      || ui.result === 'Allt är klart! Första spelaren kan snurra.') showTurnNotice();
  }
  spin.disabled = ui.spinDisabled;
  next.disabled = ui.nextDisabled;
  managePlayers.disabled = ui.playersDisabled;
  if (!pendingEvent) renderEventDetails();
  if (savedSession.readingSecret) {
    openSecretReading(game.secretMissions.find(mission => mission.owner === savedSession.readingSecret));
  } else if (pendingEvent) {
    renderEvent();
    const choice = document.querySelector('#event-choice');
    if (pendingEvent.waiting?.options.includes(ui.eventChoice)) choice.value = ui.eventChoice;
  } else if (!savedSession.wheel.motion && !pendingEvent && !resumePending) {
    if (!maybeFinishGame()) showReadySecret();
  }
  restoringSession = false;
  if (savedSession.wheel.motion) spinWheel(savedSession.wheel.motion);
  AudioManager.play('gameRestored');
  if (savedSession.setup) restoreSetup(savedSession.setup);
  else if (game.finished && Number.isInteger(ui.wrappedPage)) showWrapped(ui.wrappedPage);
  saveSession();
  updateStorageWarning();
}

function rewardWheelFields(reward) {
  const colors = ['#216149', '#36578a', '#874953', '#78602b'];
  return reward.donors.map((name, index) => ({ id: 'reward', name, color: colors[index % colors.length] }));
}

const resetSettingsWheelConnection = bindWheelConnection('physical-settings');
settingsDialog.addEventListener('close', resetSettingsWheelConnection);
const abortPhysicalSpin = document.querySelector('#abort-physical-spin');
const disablePhysicalBuzzer = document.querySelector('#disable-physical-buzzer');
const useWebWheelForTurn = document.querySelector('#use-web-wheel-for-turn');

function openSettings() {
  document.querySelector('#settings-room').hidden = !RoomManager.code;
  document.querySelector('#settings-room').textContent = `Rumskod: ${RoomManager.code} · sparas i den här webbläsaren.`;
  document.querySelector('#reset-confirmation').hidden = true;
  document.querySelector('#spin-limit').value = game.spinLimit;
  document.querySelector('#spin-limit').setCustomValidity('');
  document.querySelector('#physical-settings').hidden = !physicalWheelAddress;
  document.querySelector('#physical-settings-address').value = physicalWheelAddress ?? '';
  document.querySelector('#physical-settings-buzzer').checked = physicalBuzzerEnabled;
  document.querySelector('#physical-recovery').hidden = !physicalWheelAddress || !game.initialized || game.finished;
  abortPhysicalSpin.disabled = useWebWheelForTurn.disabled = !physicalWheelCanRead();
  disablePhysicalBuzzer.disabled = !physicalBuzzerEnabled;
  resetSettingsWheelConnection();
  settingsDialog.showModal();
  AudioManager.play('modalOpen');
  document.querySelector('#new-game').disabled = Boolean(getWheelSnapshot().motion);
}
document.querySelector('#manage-settings').addEventListener('click', openSettings);
document.querySelector('#physical-settings').addEventListener('submit', event => {
  event.preventDefault();
  if (!physicalWheelAddress) return;
  const address = readPhysicalWheelInput(document.querySelector('#physical-settings-address'),
    document.querySelector('#physical-settings-feedback'));
  if (!address) return;
  stopPhysicalWheelPoll();
  physicalWheelAddress = address;
  physicalBuzzerEnabled = document.querySelector('#physical-settings-buzzer').checked;
  settingsDialog.close();
  saveSession();
});
document.querySelector('#close-settings').addEventListener('click', () => settingsDialog.close());
abortPhysicalSpin.addEventListener('click', () => {
  if (!physicalWheelCanRead()) return;
  stopPhysicalWheelPoll();
  settingsDialog.close();
  saveSession();
  focusSpinControl();
});
disablePhysicalBuzzer.addEventListener('click', () => {
  physicalBuzzerEnabled = false;
  settingsDialog.close();
  saveSession();
  if (!next.disabled) focusNextControl();
});
useWebWheelForTurn.addEventListener('click', () => {
  if (!physicalWheelCanRead()) return;
  webWheelForTurn = true;
  if (wheelMode === 'reward') result.textContent = 'Snurra! Den som hjulet stannar på ger ett paket till ' + game.secretReward.owner + '.';
  settingsDialog.close();
  saveSession();
  focusSpinControl();
});
document.querySelector('#reset-game').addEventListener('click', () => {
  document.querySelector('#reset-confirmation').hidden = false;
});
document.querySelector('#cancel-reset').addEventListener('click', () => {
  document.querySelector('#reset-confirmation').hidden = true;
});
function resetGameSession(names, packages, limit = 100, avatars, wheelAddress = null, buzzerEnabled = false) {
  restoringSession = true;
  playerSpeech.textContent = '';
  recentlySkipped = [];
  showNextTurnHeading();
  AudioManager.stopAll();
  AudioManager.play('gameReset');
  physicalWheelAddress = wheelAddress;
  physicalBuzzerEnabled = Boolean(wheelAddress && buzzerEnabled);
  webWheelForTurn = false;
  resetWheel();
  Object.assign(game, createGame(names, avatars));
  game.spinLimit = limit;
  if (packages !== undefined) initializePackages(game, packages);
  setupDraft = null;
  showPlayScreen();
  pendingEvent = null;
  lastEvent = null;
  renderEventDetails();
  eventChoiceRow.hidden = true;
  eventChoiceRow.replaceChildren();
  secretToReveal = null;
  wheelMode = 'normal';
  resumePending = false;
  turnCompleted = false;
  spinAfterSetup = false;
  draftPlayers = [];
  nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  document.querySelector('#secret-description').textContent = '';
  document.querySelector('#secret-description').hidden = true;
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  document.querySelector('#reset-confirmation').hidden = true;
  GameStorage.clear();
  spin.disabled = false;
  managePlayers.disabled = false;
  next.disabled = true;
  showTurnNotice(game.initialized ? '' : 'Klicka på Snurra för att ange antalet paket och börja.');
  renderPlayers();
  restoringSession = false;
  saveSession();
}
document.querySelector('#confirm-reset').addEventListener('click', () => {
  resetGameSession();
  startNewGameWizard();
});

window.addEventListener('pagehide', () => saveSession());
window.addEventListener('beforeunload', () => saveSession());

function canSkipPlayer() {
  return wheelMode === 'normal' && !game.finished && !spin.disabled && !pendingEvent
    && !turnCompleted && !resumePending && !secretToReveal && !game.secretReward && !secretAssessment.open && !physicalWheelMoving;
}

function updateSkipButton() {
  skipPlayer.disabled = !canSkipPlayer();
  skipPlayer.setAttribute('aria-label', `Hoppa över ${game.current}`);
}

skipPlayer.addEventListener('click', () => {
  if (!canSkipPlayer()) return;
  stopPhysicalWheelPoll();
  const name = game.current;
  game.skipProtected[name] = true;
  countStat(game, name, 'manualSkips');
  AudioManager.play('manualSkip');
  nextStart = followingPlayer(game);
  nextName = nextTurn(game, nextStart).player;
  turnCompleted = true;
  advanceNormalTurn(name);
});

function maybeFinishGame() {
  if (!game.initialized || game.spinsPlayed < game.spinLimit || getWheelSnapshot().motion
    || pendingEvent || secretToReveal || game.secretReward || resumePending) return false;
  game.secretMissions.forEach(mission => { mission.remaining = []; });
  if (showReadySecret()) return true;
  if (game.middle > 0) {
    awardConsolation(game);
    AudioManager.play('consolationAwarded');
  }
  if (!game.finalOpeningConfirmed) {
    spin.disabled = true;
    managePlayers.disabled = true;
    next.disabled = true;
    document.querySelector('#category').textContent = 'Dags att öppna alla paket';
    result.textContent = 'Alla paket är utdelade. Öppna dem som fortfarande är inslagna och bekräfta att alla är öppnade.';
    document.querySelector('#final-opening-prizes').textContent = game.consolation.length
      ? `Dela först ut tröstpriserna: ${game.consolation.map(prize => `${prize.name}: ${prize.count} paket`).join(' · ')}`
      : 'Alla paket har redan delats ut.';
    const list = document.querySelector('#final-opening-counts');
    list.replaceChildren();
    game.players.forEach(name => list.append(node('li', `${name}: ${game.counts[name]} paket`)));
    if (!finalOpening.open) { finalOpening.showModal(); AudioManager.play('finalOpening'); }
    renderPlayers();
    saveSession();
    return true;
  }
  if (!game.finished) AudioManager.play('gameEnded');
  game.finished = true;
  spin.disabled = true;
  managePlayers.disabled = true;
  next.disabled = true;
  document.querySelector('#event-card').dataset.category = 'neutral';
  document.querySelector('#category').textContent = 'Spelet är slut';
  result.textContent = `${game.spinsPlayed} spelsnurr är spelade! Se paketen under Paket, eller höj gränsen i Inställningar för att fortsätta.`;
  renderPlayers();
  showGameResults();
  saveSession();
  return true;
}

finalOpening.addEventListener('cancel', event => event.preventDefault());
document.querySelector('#confirm-final-opening').addEventListener('click', () => {
  if (!finalOpening.open) return;
  game.finalOpeningConfirmed = true;
  finalOpening.close();
  AudioManager.play('finalOpeningConfirmed');
  maybeFinishGame();
});

document.querySelector('#spin-limit').addEventListener('input', event => event.target.setCustomValidity(''));
document.querySelector('#spin-settings').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.querySelector('#spin-limit');
  const limit = Number(input.value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000) {
    AudioManager.play('invalidInput');
    input.setCustomValidity('Ange ett heltal mellan 1 och 10000.');
    input.reportValidity();
    return;
  }
  const wasFinished = game.finished;
  if (wasFinished && limit > game.spinsPlayed) { game.consolation = []; game.finalOpeningConfirmed = false; }
  game.spinLimit = limit;
  game.finished = false;
  if (pendingEvent) {
    pendingEvent.state.spinLimit = limit;
    pendingEvent.state.finished = false;
  }
  AudioManager.play('spinLimitChanged');
  settingsDialog.close();
  if (!maybeFinishGame() && wasFinished) resumeNormalTurn();
  renderPlayers();
  saveSession();
});
