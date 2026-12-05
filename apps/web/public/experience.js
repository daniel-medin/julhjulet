let setupDraft = null;
const headerMenuToggle = document.querySelector('#header-menu-toggle');
let headerMenuOpen = false;

function setHeaderMenu(open) {
  headerMenuOpen = open;
  headerMenuToggle.setAttribute('aria-expanded', String(open));
}

headerMenuToggle.addEventListener('click', () => setHeaderMenu(!headerMenuOpen));
document.querySelector('.header-actions').addEventListener('click', event => {
  if (!headerMenuOpen || !event.target.closest('button')) return;
  setHeaderMenu(false);
  headerMenuToggle.focus({ preventScroll: true });
}, true);
document.addEventListener('click', event => {
  if (headerMenuOpen && !event.target.closest('#header-menu-toggle, #game-header-menu')) setHeaderMenu(false);
});
document.addEventListener('keydown', event => {
  if (!headerMenuOpen || event.key !== 'Escape') return;
  event.preventDefault();
  setHeaderMenu(false);
  headerMenuToggle.focus({ preventScroll: true });
});
matchMedia('(max-width: 600px)').addEventListener?.('change', () => setHeaderMenu(false));

// De tidigare stegens id:n används i sparade guider.
const setupWheelChoiceStep = 5;
const setupPhysicalStep = 6;
const setupPanels = ['welcome', 'players', 'packages', 'rounds', 'summary', 'wheel-choice', 'physical'];
const setupTitles = ['Välkommen till Julhjulet!', 'Vilka firar jul med oss?', 'Fram med julklapparna!',
  'Hur många rundor?', 'Är alla redo?', 'Har ni ett fysiskt Julhjul?', 'Anslut det fysiska hjulet'];
const santaFlight = document.querySelector('#santa-flight');
const santaMotion = matchMedia('(prefers-reduced-motion: reduce)');
let santaStep = null;
let santaTimer = null;
let santaVisited = false;
let santaSound = null;

function hideSantaFlight() {
  santaFlight.hidden = true;
  AudioManager.stopSound(santaSound);
  santaSound = null;
}

function syncSantaFlight() {
  const step = setupDraft?.step;
  const stepChanged = step !== santaStep;
  if (stepChanged) {
    santaStep = step;
    santaVisited = false;
  }
  const flightStep = step === 1 || step === 2 || step === 3;
  if (stepChanged || !flightStep || document.hidden || santaMotion.matches) {
    if (santaTimer !== null) clearTimeout(santaTimer);
    santaTimer = null;
    hideSantaFlight();
  }
  if (!flightStep || document.hidden || santaMotion.matches || santaVisited || santaTimer !== null) return;
  santaTimer = setTimeout(() => {
    santaTimer = null;
    if (document.hidden || santaMotion.matches) return;
    santaVisited = true;
    santaFlight.dataset.direction = step === 2 ? 'back' : 'forward';
    santaFlight.hidden = false;
    if (document.hasFocus?.() !== false) santaSound = AudioManager.play('santaFlyby', { strength: 0.75 });
  }, 30_000);
}

santaFlight.addEventListener('animationend', hideSantaFlight);
santaMotion.addEventListener?.('change', syncSantaFlight);
document.addEventListener('visibilitychange', syncSantaFlight);

function setupCount({ name, key, initial, sliderLimit, max, label, animate, nextStep }) {
  const form = document.querySelector(`#setup-${name}s`);
  const input = document.querySelector(`#setup-${name}-count`);
  const slider = document.querySelector(`#setup-${name}-slider`);
  const total = document.querySelector(`#setup-${name}-total`);
  let holdTimer = null;
  let holdChanged = false;

  function valid(count) {
    return Number.isInteger(count) && count >= 1 && count <= max;
  }

  function render(count) {
    slider.max = Math.min(max, Math.max(Number(slider.max) || sliderLimit, Math.ceil(count / sliderLimit) * sliderLimit));
    slider.value = String(count);
    const text = label(count);
    slider.setAttribute('aria-valuetext', text);
    total.textContent = text;
    animate(count);
  }

  function choose(count) {
    input.value = String(count);
    input.setCustomValidity('');
    setupDraft[key] = input.value;
    render(count);
    saveSession();
  }

  function stopHold() {
    if (holdTimer === null) return;
    clearTimeout(holdTimer);
    holdTimer = null;
  }

  input.addEventListener('input', () => {
    input.setCustomValidity('');
    setupDraft[key] = input.value;
    const count = Number(input.value);
    if (valid(count)) render(count);
    saveSession();
  });
  slider.addEventListener('input', () => choose(Number(slider.value)));
  slider.addEventListener('keydown', event => {
    if (event.key !== ' ' && event.key !== 'Enter' && event.key !== 'Select' && event.keyCode !== 13) return;
    event.preventDefault();
    if (event.repeat || holdTimer !== null) return;
    holdChanged = false;
    holdTimer = setTimeout(function advance() {
      holdChanged = true;
      const count = Number(slider.value);
      choose(count >= Number(slider.max) ? 1 : count + 1);
      holdTimer = setTimeout(advance, 180);
    }, 450);
  });
  slider.addEventListener('keyup', event => {
    if ((event.key !== ' ' && event.key !== 'Enter' && event.key !== 'Select' && event.keyCode !== 13) || holdTimer === null) return;
    event.preventDefault();
    stopHold();
    if (!holdChanged) form.requestSubmit();
  });
  slider.addEventListener('blur', stopHold);
  window.addEventListener('blur', stopHold);
  for (const [button, change] of [['minus', -1], ['plus', 1]]) {
    document.querySelector(`#setup-${name}-${button}`).addEventListener('click', () => {
      choose(Math.max(1, Math.min(max, Number(slider.value) + change)));
    });
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const count = Number(input.value);
    if (!valid(count)) {
      input.setCustomValidity(`Ange ett heltal mellan 1 och ${max}.`);
      input.reportValidity();
      AudioManager.play('invalidInput');
      return;
    }
    setupDraft[key] = String(count);
    if (key === 'roundCount') setupDraft.spinLimit = count;
    setupStep(nextStep);
  });

  return {
    slider,
    restore() {
      if (!setupDraft[key]) setupDraft[key] = String(initial);
      input.value = setupDraft[key];
      input.setCustomValidity('');
      slider.max = sliderLimit;
      const count = Number(input.value);
      render(valid(count) ? count : initial);
    },
  };
}

const setupPackagePile = document.querySelector('#setup-package-pile');
const setupPackageExtra = document.querySelector('#setup-package-extra');
const setupRoundWheel = document.querySelector('#setup-round-wheel');
let roundWheelAngle = 0;
let lastRoundCount = 100;
const packageCount = setupCount({
  name: 'package', key: 'packageCount', initial: 12, sliderLimit: 60, max: 999, nextStep: 3,
  label: count => `${count} paket`,
  animate(count) {
    const visible = Math.min(24, count);
    while (setupPackagePile.children.length > visible) {
      setupPackagePile.removeChild(setupPackagePile.children[setupPackagePile.children.length - 1]);
    }
    while (setupPackagePile.children.length < visible) setupPackagePile.append(node('span'));
    setupPackageExtra.textContent = count > visible ? `+${count - visible}` : '';
  },
});
const roundCount = setupCount({
  name: 'round', key: 'roundCount', initial: 100, sliderLimit: 200, max: 10000, nextStep: 4,
  label: count => count === 1 ? '1 runda' : `${count} rundor`,
  animate(count) {
    roundWheelAngle += Math.max(-90, Math.min(90, (count - lastRoundCount) * 12));
    lastRoundCount = count;
    setupRoundWheel.style.transform = `rotate(${roundWheelAngle}deg)`;
  },
});

function showPlayScreen() {
  const wasHidden = document.querySelector('#play-screen').hidden;
  wrappedPage = null;
  document.querySelector('#wrapped-screen').hidden = true;
  document.querySelector('#play-screen').hidden = false;
  document.querySelector('#setup-screen').hidden = true;
  document.querySelector('#end-screen').hidden = true;
  syncSantaFlight();
  AudioManager.syncLobbyMusic(false);
  positionTurnOutline();
  if (wasHidden) window.scrollTo(0, 0);
}

function renderSetupPlayers(focusIndex, focusOffset) {
  const input = document.querySelector('#setup-player-name');
  input.value = setupDraft.playerName;
  document.querySelector('#setup-player-label').textContent = `Spelare ${setupDraft.players.length + 1}`;
  document.querySelector('#setup-player-error').textContent = '';
  const choices = document.querySelector('#setup-avatars');
  if (!choices.children.length) {
    avatarLabels.forEach((label, index) => {
      const id = index + 1;
      const button = node('button');
      button.id = `setup-avatar-${id}`;
      button.type = 'button';
      button.setAttribute('aria-label', label);
      button.title = label;
      button.append(avatarImage(id));
      button.addEventListener('click', () => {
        choices.children[setupDraft.avatar - 1].setAttribute('aria-pressed', 'false');
        setupDraft.avatar = id;
        button.setAttribute('aria-pressed', 'true');
        saveSession();
      });
      choices.append(button);
    });
  }
  Array.from(choices.children).forEach((choice, index) => {
    choice.setAttribute('aria-pressed', String(index + 1 === setupDraft.avatar));
  });
  const list = document.querySelector('#setup-player-list');
  list.replaceChildren();
  let focusTarget;
  setupDraft.players.forEach(({ name, avatar }, index) => {
    const item = node('li');
    const actions = node('div');
    actions.className = 'setup-player-actions';
    const moveButtons = [-1, 1].map(offset => {
      const direction = offset < 0 ? 'upp' : 'ned';
      const target = index + offset;
      const move = node('button', offset < 0 ? '↑' : '↓');
      move.type = 'button';
      move.className = 'setup-player-move';
      move.disabled = target < 0 || target >= setupDraft.players.length;
      move.title = `Flytta ${name} ${direction}`;
      move.setAttribute('aria-label', move.title);
      move.addEventListener('click', () => {
        [setupDraft.players[index], setupDraft.players[target]] = [setupDraft.players[target], setupDraft.players[index]];
        AudioManager.play('playerOrderChanged');
        renderSetupPlayers(target, offset);
        saveSession();
      });
      return move;
    });
    const remove = node('button', 'Ta bort');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Ta bort ${name}`);
    remove.addEventListener('click', () => {
      setupDraft.players.splice(index, 1);
      AudioManager.play('playerRemoved');
      renderSetupPlayers();
      input.focus();
      saveSession();
    });
    if (index === focusIndex) {
      const sameDirection = moveButtons[focusOffset < 0 ? 0 : 1];
      focusTarget = sameDirection.disabled ? moveButtons.find(button => !button.disabled) : sameDirection;
    }
    actions.append(...moveButtons, remove);
    item.append(avatarImage(avatar), node('span', name), actions);
    list.append(item);
  });
  focusTarget?.focus();
}

function renderSetupSummary() {
  const { players, packageCount, spinLimit } = setupDraft;
  const rightSeats = Math.floor((players.length - 1) / 2);
  const sideRows = Math.max(1, rightSeats);
  const list = document.querySelector('#setup-summary-players');
  document.querySelector('#setup-summary-table').style.gridRow = `2 / span ${sideRows}`;
  list.replaceChildren();
  players.forEach(({ name, avatar }, index) => {
    const item = node('li');
    item.append(avatarImage(avatar), node('span', name));
    if (index === 0) {
      item.style.gridArea = '1 / 2';
    } else if (index <= rightSeats) {
      item.style.gridArea = `${index + 1} / 3`;
    } else if (players.length % 2 === 0 && index === rightSeats + 1) {
      item.style.gridArea = `${sideRows + 2} / 2`;
    } else {
      item.style.gridArea = `${players.length - index + 1} / 1`;
    }
    list.append(item);
  });
  document.querySelector('#setup-summary-packages').textContent = packageCount;
  document.querySelector('#setup-summary-spins').textContent = spinLimit;
  document.querySelector('#setup-summary-first').textContent = `${players[0].name} börjar. Sedan går turen medurs. Alla startar med noll paket.`;
  document.querySelector('#setup-summary-physical').hidden = !setupDraft.physicalWheelAddress;
}

function renderSetup() {
  document.querySelector('#wrapped-screen').hidden = true;
  document.querySelector('#play-screen').hidden = true;
  document.querySelector('#end-screen').hidden = true;
  document.querySelector('#setup-screen').hidden = false;
  AudioManager.syncLobbyMusic(true);
  setupPanels.forEach((panel, index) => { document.querySelector(`#setup-${panel}`).hidden = index !== setupDraft.step; });
  syncSantaFlight();
  const hasPhysicalStep = setupDraft.step === setupPhysicalStep || Boolean(setupDraft.physicalWheelAddress);
  const order = [0, setupWheelChoiceStep, ...(hasPhysicalStep ? [setupPhysicalStep] : []), 1, 2, 3, 4];
  document.querySelector('#setup-step').textContent = `Steg ${order.indexOf(setupDraft.step) + 1} av ${order.length}`;
  const title = document.querySelector('#setup-title');
  title.textContent = setupTitles[setupDraft.step];
  const intro = document.querySelector('#setup-intro');
  intro.textContent = ['Lite tur, några hemligheter och massor av julstämning.',
    'Lägg till minst två spelare, en i taget i sittordning medurs.', '', '', 'Ta en sista titt innan första snurret.', '', ''][setupDraft.step];
  intro.hidden = !intro.textContent;
  if (setupDraft.step === setupPhysicalStep) {
    document.querySelector('#setup-physical-address').value = setupDraft.physicalWheelInput ?? setupDraft.physicalWheelAddress ?? '';
    document.querySelector('#setup-physical-feedback').textContent = '';
  }
  if (setupDraft.step === 1) renderSetupPlayers();
  const countControl = setupDraft.step === 2 ? packageCount : setupDraft.step === 3 ? roundCount : null;
  countControl?.restore();
  if (setupDraft.step === 4) renderSetupSummary();
  const focusTarget = countControl?.slider ?? title;
  focusTarget.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function restoreSetup(draft) {
  setupDraft = { ...draft };
  renderSetup();
}

function startNewGameWizard() {
  if (getWheelSnapshot().motion) return;
  settingsDialog.close();
  const players = game.initialized ? game.players.map(name => ({ name, avatar: playerAvatar(game, name) })) : [];
  setupDraft = { stepsVersion: 3, step: 0, players, playerName: '', avatar: 1,
    packageCount: game.initialized ? String(game.total) : '', roundCount: '100', spinLimit: 100 };
  AudioManager.play('newGameSetup');
  renderSetup();
  saveSession();
}

function setupStep(step) {
  setupDraft.step = step;
  AudioManager.play('setupStep');
  renderSetup();
  saveSession();
}

document.querySelector('#new-game').addEventListener('click', startNewGameWizard);
document.querySelector('#end-new-game').addEventListener('click', startNewGameWizard);
document.querySelector('#end-settings').addEventListener('click', openSettings);
document.querySelector('#setup-welcome-next').addEventListener('click', () => setupStep(setupWheelChoiceStep));
document.querySelector('#setup-wheel-back').addEventListener('click', () => setupStep(0));
document.querySelector('#setup-wheel-yes').addEventListener('click', () => setupStep(setupPhysicalStep));
document.querySelector('#setup-wheel-no').addEventListener('click', () => {
  setupDraft.physicalWheelAddress = null;
  setupStep(1);
});
const setupPhysicalAddress = document.querySelector('#setup-physical-address');
const setupPhysicalFeedback = document.querySelector('#setup-physical-feedback');
document.querySelector('#setup-physical-back').addEventListener('click', () => setupStep(setupWheelChoiceStep));
setupPhysicalAddress.addEventListener('input', () => {
  setupPhysicalFeedback.textContent = '';
  setupDraft.physicalWheelInput = setupPhysicalAddress.value;
  saveSession();
});
document.querySelector('#setup-physical-test').addEventListener('click', async event => {
  const value = setupPhysicalAddress.value;
  const draft = setupDraft;
  const button = event.currentTarget;
  const address = readPhysicalWheelInput(setupPhysicalAddress, setupPhysicalFeedback);
  if (!address) return;
  button.disabled = true;
  setupPhysicalFeedback.textContent = 'Testar anslutningen …';
  let message;
  try {
    const status = await readPhysicalWheel(address);
    message = status.moving ? 'Hjulet svarar och snurrar. Testa igen när det har stannat.'
      : `Hjulet svarar. Fält ${status.field} står vid flärpen.`;
  } catch {
    message = 'Hjulet svarade inte. Kontrollera adressen och Wi-Fi, och tillåt lokal nätverksåtkomst om webbläsaren frågar.';
  } finally {
    button.disabled = false;
  }
  if (setupDraft === draft && setupDraft?.step === setupPhysicalStep && setupPhysicalAddress.value === value) {
    setupPhysicalFeedback.textContent = message;
  }
});
document.querySelector('#setup-physical-form').addEventListener('submit', event => {
  event.preventDefault();
  const address = readPhysicalWheelInput(setupPhysicalAddress, setupPhysicalFeedback);
  if (address) {
    setupDraft.physicalWheelAddress = address;
    setupDraft.physicalWheelInput = setupPhysicalAddress.value;
    setupStep(1);
  }
});
document.querySelector('#setup-players-back').addEventListener('click', () => {
  setupStep(setupDraft.physicalWheelAddress ? setupPhysicalStep : setupWheelChoiceStep);
});
['packages', 'rounds', 'summary'].forEach((panel, index) => {
  document.querySelector(`#setup-${panel}-back`).addEventListener('click', () => setupStep(index + 1));
});
document.querySelector('#setup-player-name').addEventListener('input', event => {
  document.querySelector('#setup-player-error').textContent = '';
  setupDraft.playerName = event.target.value;
  saveSession();
});
function addSetupPlayer() {
  const input = document.querySelector('#setup-player-name');
  const name = input.value.trim();
  if (!name || name.length > 30 || setupDraft.players.some(player => player.name.toLocaleLowerCase('sv') === name.toLocaleLowerCase('sv'))) {
    document.querySelector('#setup-player-error').textContent = 'Skriv ett unikt namn med högst 30 tecken.';
    AudioManager.play('invalidInput');
    input.focus();
    return false;
  }
  setupDraft.players.push({ name, avatar: setupDraft.avatar });
  setupDraft.playerName = '';
  setupDraft.avatar = setupDraft.avatar % avatarLabels.length + 1;
  AudioManager.play('newPlayer');
  renderSetupPlayers();
  input.focus();
  saveSession();
  return true;
}

document.querySelector('#setup-players').addEventListener('submit', event => {
  event.preventDefault();
  addSetupPlayer();
});
document.querySelector('#setup-players-next').addEventListener('click', () => {
  if (document.querySelector('#setup-player-name').value.trim() && !addSetupPlayer()) return;
  if (setupDraft.players.length < 2) {
    document.querySelector('#setup-player-error').textContent = 'Lägg till minst två spelare för att gå vidare.';
    AudioManager.play('invalidInput');
    document.querySelector('#setup-player-name').focus();
    return;
  }
  setupStep(2);
});
document.querySelector('#setup-start').addEventListener('click', () => {
  if (setupDraft?.step !== 4) return;
  const names = setupDraft.players.map(player => player.name);
  const avatars = Object.fromEntries(setupDraft.players.map(({ name, avatar }) => [name, avatar]));
  resetGameSession(names, Number(setupDraft.packageCount), setupDraft.spinLimit, avatars, setupDraft.physicalWheelAddress);
  focusSpinControl();
  AudioManager.play('newGameStarted');
  AudioManager.play('spinReady', { strength: 0.6 });
});
document.querySelector('#setup-cancel').addEventListener('click', () => {
  setupDraft = null;
  if (game.finished) showGameResults();
  else showPlayScreen();
  saveSession();
});

function showGameResults() {
  if (setupDraft) return;
  syncSantaFlight();
  wrappedPage = null;
  document.querySelector('#wrapped-screen').hidden = true;
  const summary = summarizeGame(game);
  document.querySelector('#play-screen').hidden = true;
  document.querySelector('#setup-screen').hidden = true;
  document.querySelector('#end-screen').hidden = false;
  AudioManager.syncLobbyMusic(false);
  document.querySelector('#winner-title').textContent = summary.tied ? 'Delad julglädje – alla vann!' : summary.winners.length > 1 ? 'Grattis till storsegrarna!' : 'Grattis till storsegraren!';
  document.querySelector('#winner-names').textContent = summary.winners.join(', ');
  document.querySelector('#winner-count').textContent = `${summary.highest} paket ${summary.winners.length > 1 ? 'var' : 'att ta med hem'} 🎁`;
  document.querySelector('#consolation-text').textContent = summary.tied ? 'En stor julkram till hela gänget!' : `En varm tröstkram till ${summary.last.join(', ')} som fick minst paket. ❤️`;
  document.querySelector('#end-stats').textContent = `${game.players.length} spelare · ${game.spinsPlayed} spelsnurr · ${game.total - game.middle} utdelade paket`;
  document.querySelector('#end-middle').textContent = game.consolation.length
    ? `Tröstpris 🎁 ${game.consolation.map(prize => `${prize.name}: ${prize.count} paket`).join(' · ')}`
    : 'Alla paket har hittat hem!';
  const standings = document.querySelector('#end-standings');
  standings.replaceChildren();
  summary.ranking.forEach(entry => {
    const row = node('div');
    row.className = 'standing-row';
    row.append(node('span', `${entry.rank}. ${entry.name}`), node('strong', `${entry.count} 📦`));
    standings.append(row);
  });
  document.querySelector('#end-title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
