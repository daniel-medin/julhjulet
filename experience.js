let setupDraft = null;
const setupPanels = ['welcome', 'players', 'packages', 'rounds', 'summary'];
const setupTitles = ['Välkommen till Julhjulet!', 'Vilka firar jul med oss?', 'Fram med julklapparna!', 'Hur många rundor?', 'Är alla redo?'];

function showPlayScreen() {
  const wasHidden = document.querySelector('#play-screen').hidden;
  wrappedPage = null;
  document.querySelector('#wrapped-screen').hidden = true;
  document.querySelector('#play-screen').hidden = false;
  document.querySelector('#setup-screen').hidden = true;
  document.querySelector('#end-screen').hidden = true;
  positionTurnOutline();
  if (wasHidden) window.scrollTo(0, 0);
}

function setupNames() {
  return setupDraft.names.split(/[\n,;]+/).map(name => name.trim()).filter(Boolean);
}

function renderSetup() {
  document.querySelector('#wrapped-screen').hidden = true;
  document.querySelector('#play-screen').hidden = true;
  document.querySelector('#end-screen').hidden = true;
  document.querySelector('#setup-screen').hidden = false;
  setupPanels.forEach((panel, index) => { document.querySelector(`#setup-${panel}`).hidden = index !== setupDraft.step; });
  document.querySelector('#setup-step').textContent = `Steg ${setupDraft.step + 1} av ${setupPanels.length}`;
  const title = document.querySelector('#setup-title');
  title.textContent = setupTitles[setupDraft.step];
  document.querySelector('#setup-intro').textContent = ['Lite tur, några hemligheter och massor av julstämning.',
    'Skriv namnen i den ordning ni sitter runt bordet.', 'Hur stor är årets pakethög?', 'Välj hur länge kvällens paketkamp ska pågå.', 'Ta en sista titt innan första snurret.'][setupDraft.step];
  document.querySelector('#setup-names').value = setupDraft.names;
  document.querySelector('#setup-package-count').value = setupDraft.packageCount;
  document.querySelector('#setup-round-count').value = setupDraft.roundCount;
  if (setupDraft.step === 4) {
    const list = document.querySelector('#setup-summary-players');
    list.replaceChildren();
    setupNames().forEach(name => list.append(node('li', name)));
    document.querySelector('#setup-summary-packages').textContent = setupDraft.packageCount;
    document.querySelector('#setup-summary-spins').textContent = setupDraft.spinLimit;
    document.querySelector('#setup-summary-first').textContent = `${setupNames()[0]} börjar. Alla startar med noll paket.`;
  }
  title.focus();
}

function restoreSetup(draft) {
  setupDraft = { ...draft };
  renderSetup();
}

function startNewGameWizard() {
  if (getWheelSnapshot().motion) return;
  settingsDialog.close();
  setupDraft = { stepsVersion: 2, step: 0, names: game.initialized ? game.players.join('\n') : '', packageCount: game.initialized ? String(game.total) : '', roundCount: '100', spinLimit: 100 };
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
document.querySelector('#setup-welcome-next').addEventListener('click', () => setupStep(1));
['players', 'packages', 'rounds', 'summary'].forEach((panel, index) => {
  document.querySelector(`#setup-${panel}-back`).addEventListener('click', () => setupStep(index));
});
for (const [selector, key] of [['#setup-names', 'names'], ['#setup-package-count', 'packageCount'], ['#setup-round-count', 'roundCount']]) {
  document.querySelector(selector).addEventListener('input', event => {
    event.target.setCustomValidity('');
    setupDraft[key] = event.target.value;
    saveSession();
  });
}
document.querySelector('#setup-players').addEventListener('submit', event => {
  event.preventDefault();
  setupDraft.names = document.querySelector('#setup-names').value;
  const names = setupNames();
  if (names.length < 2 || names.some(name => name.length > 30)
    || new Set(names.map(name => name.toLocaleLowerCase('sv'))).size !== names.length) {
    const input = document.querySelector('#setup-names');
    input.setCustomValidity('Ange minst två unika namn, högst 30 tecken per namn.');
    input.reportValidity();
    AudioManager.play('invalidInput');
    return;
  }
  setupStep(2);
});
document.querySelector('#setup-packages').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.querySelector('#setup-package-count');
  const count = Number(input.value);
  if (!Number.isInteger(count) || count < 1 || count > 999) {
    input.setCustomValidity('Ange ett heltal mellan 1 och 999.');
    input.reportValidity();
    AudioManager.play('invalidInput');
    return;
  }
  setupDraft.packageCount = String(count);
  setupStep(3);
});
document.querySelector('#setup-rounds').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.querySelector('#setup-round-count');
  const count = Number(input.value);
  if (!Number.isInteger(count) || count < 1 || count > 10000) {
    input.setCustomValidity('Ange ett heltal mellan 1 och 10000.');
    input.reportValidity();
    AudioManager.play('invalidInput');
    return;
  }
  setupDraft.roundCount = String(count);
  setupDraft.spinLimit = count;
  setupStep(4);
});
document.querySelector('#setup-start').addEventListener('click', () => {
  if (setupDraft?.step !== 4) return;
  resetGameSession(setupNames(), Number(setupDraft.packageCount), setupDraft.spinLimit);
  AudioManager.play('newGameStarted');
});
document.querySelector('#setup-cancel').addEventListener('click', () => {
  setupDraft = null;
  if (game.finished) showGameResults();
  else showPlayScreen();
  saveSession();
});

function showGameResults() {
  if (setupDraft) return;
  wrappedPage = null;
  document.querySelector('#wrapped-screen').hidden = true;
  const summary = summarizeGame(game);
  document.querySelector('#play-screen').hidden = true;
  document.querySelector('#setup-screen').hidden = true;
  document.querySelector('#end-screen').hidden = false;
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
  document.querySelector('#end-title').focus();
}
