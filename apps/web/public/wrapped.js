const wrappedAwards = [
  ['🎡', 'Hjulets stammis', 'spins', 'Flest vanliga spelsnurr', 'snurr'],
  ['🍀', 'Gröna fingrar', 'good', 'Flest stopp på grönt', 'gröna'],
  ['☠', 'Dödskallarnas favorit', 'bad', 'Flest stopp på rött', 'röda'],
  ['🎁', 'Den neutrala kraften', 'neutral', 'Flest stopp på gult', 'gula'],
  ['🕵', 'Spionmagneten', 'secretHits', 'Flest stopp på spionfältet', 'spionstopp'],
  ['💝', 'Årets paketgivare', 'given', 'Flest paket lämnade vidare, även vid byten', 'paket'],
  ['👐', 'Paketmagneten', 'received', 'Flest paket mottagna, även vid byten', 'paket'],
  ['🎄', 'Mittenplockaren', 'middleTaken', 'Flest paket tagna från mitten, även vid omfördelning', 'paket'],
  ['↩', 'Tillbaka till tomten', 'returned', 'Flest paket lagda i mitten, även vid omfördelning', 'paket'],
  ['🔄', 'Byteshandlaren', 'swaps', 'Flest paketbyten deltagit i, utan platsbyten', 'byten'],
  ['🪑', 'Hela havet stormar', 'seats', 'Flest platsbyten genom uppdrag', 'platsbyten'],
  ['⏸', 'Ofrivillig fikapaus', 'penalties', 'Flest turer faktiskt överhoppade som straff', 'turer'],
  ['🚪', 'På en liten utflykt', 'manualSkips', 'Flest gånger hoppad över med knappen', 'gånger'],
  ['🏅', 'Superspionen', 'secretSuccess', 'Flest klarade hemliga uppdrag', 'uppdrag'],
  ['🔍', 'Avslöjad agent', 'secretFailure', 'Flest missade hemliga uppdrag', 'uppdrag'],
  ['✨', 'Agentens lön', 'rewards', 'Flest paket vunna på belöningshjulet', 'paket'],
  ['💸', 'Agentens sponsor', 'rewardGiven', 'Flest paket givna på belöningshjulet', 'paket'],
  ['✅', 'Uppdragsmaskinen', 'missions', 'Flest bekräftade vanliga uppdrag, inklusive reservuppdrag', 'uppdrag'],
  ['🎭', 'Julens underhållare', 'fallback', 'Flest bekräftade reservuppdrag', 'juluppdrag'],
  ['🔁', 'En gång till!', 'repeats', 'Flest uppdrag som gav en extrasnurr', 'extrasnurrar'],
  ['📈', 'Största paketlyftet', 'gained', 'Flest paket i sammanlagda nettoökningar, inklusive tröstpriser', 'paket'],
  ['📉', 'Det svider lite', 'lost', 'Flest paket i sammanlagda nettominskningar efter uppdrag och belöningar', 'paket'],
  ['🏔', 'Paketberget', 'peak', 'Flest paket samtidigt efter uppdrag, belöningar och tröstpriser', 'paket'],
  ['🫥', 'Tomma famnen', 'emptyEnds', 'Flest egna vanliga uppdrag avslutade med noll paket', 'uppdrag'],
  ['👑', 'På pakettronen', 'richEnds', 'Flest egna vanliga uppdrag avslutade i paketledning, även delad', 'uppdrag'],
  ['🌟', 'Mest flax', 'luckyPercent', 'Störst andel gröna av egna avslutade snurr', '% grönt'],
  ['🌧', 'Minst tur', 'unluckyPercent', 'Störst andel röda av egna avslutade snurr', '% rött'],
  ['🎯', 'Den skickliga spionen', 'secretPercent', 'Störst andel klarade av egna bedömda hemliga uppdrag', '% klarade'],
  ['🚀', 'Paketresan', 'net', 'Störst nettoökning genom uppdrag, belöningar och tröstpriser', 'paket plus'],
  ['📨', 'Hemlig post', 'secretAssigned', 'Flest nya hemliga uppdrag mottagna', 'uppdrag'],
];

function wrappedValue(row, key) {
  const landed = row.good + row.bad + row.neutral + row.secretHits;
  if (key === 'luckyPercent') return landed ? row.good / landed * 100 : 0;
  if (key === 'unluckyPercent') return landed ? row.bad / landed * 100 : 0;
  if (key === 'secretPercent') return row.secretSuccess + row.secretFailure ? row.secretSuccess / (row.secretSuccess + row.secretFailure) * 100 : 0;
  if (key === 'net') return row.gained - row.lost;
  return row[key];
}

function buildWrapped(state) {
  return wrappedAwards.map(([icon, title, key, description, unit]) => {
    const highest = Math.max(0, ...state.stats.rows.map(row => wrappedValue(row, key)));
    const winners = highest > 0 ? state.stats.rows.filter(row => Math.abs(wrappedValue(row, key) - highest) < 0.000001).map(row => row.name) : [];
    return { icon, title, key, description, unit, value: highest, winners };
  });
}

let wrappedPage = null;
function showWrapped() {
  if (!game.finished || setupDraft) return;
  // Äldre sparningar kan ange en av de tidigare sex sidorna. Alla visas nu tillsammans.
  wrappedPage = 0;
  document.querySelector('#play-screen').hidden = true;
  document.querySelector('#end-screen').hidden = true;
  document.querySelector('#setup-screen').hidden = true;
  document.querySelector('#wrapped-screen').hidden = false;
  document.querySelector('#wrapped-progress').textContent = '30 utmärkelser · rulla ned för fler av kvällens höjdpunkter';
  document.querySelector('#wrapped-note').textContent = game.stats.sinceSpin
    ? `Statistiken började räknas efter spelsnurr ${game.stats.sinceSpin}. Tidigare händelser ingår inte.`
    : 'Årets ögonblick, räknade från spelets början. Delad ära vid lika resultat!';
  const cards = document.querySelector('#wrapped-cards');
  const more = document.querySelector('#wrapped-more');
  cards.replaceChildren();
  more.replaceChildren();
  document.querySelector('#wrapped-scroll').scrollTop = 0;
  buildWrapped(game).forEach((award, index) => {
    if (index >= 5) {
      const row = node('div');
      row.className = 'wrapped-stat-row';
      const label = node('dt', award.title);
      label.title = award.description;
      const detail = award.winners.length
        ? `${award.winners.join(', ')} · ${Number(award.value.toFixed(1)).toLocaleString('sv')} ${award.unit}`
        : 'Ingen den här gången';
      row.append(label, node('dd', detail));
      more.append(row);
      return;
    }
    const card = node('article');
    card.className = 'wrapped-card';
    const icon = node('div', award.icon);
    icon.className = 'wrapped-icon';
    icon.setAttribute('aria-hidden', 'true');
    const names = node('p', award.winners.length ? award.winners.join(', ') : 'Ingen den här gången');
    names.className = 'wrapped-names';
    const value = node('p', award.winners.length ? `${Number(award.value.toFixed(1)).toLocaleString('sv')} ${award.unit}` : 'Det här hände inte under spelet.');
    value.className = 'wrapped-value';
    card.append(icon, node('h3', award.title), names, value, node('p', award.description));
    cards.append(card);
  });
  AudioManager.play('wrappedPage');
  document.querySelector('#wrapped-title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
  saveSession();
}

document.querySelector('#end-wrapped').addEventListener('click', () => showWrapped());
document.querySelector('#wrapped-results').addEventListener('click', () => { showGameResults(); saveSession(); });
document.querySelector('#wrapped-new-game').addEventListener('click', startNewGameWizard);
