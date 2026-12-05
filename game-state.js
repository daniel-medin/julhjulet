const defaultPlayers = ['Daniel', 'Ylva', 'Milla', 'Oto', 'Aoi', 'Inger', 'Kenth', 'Joel', 'Eri'];

const avatarLabels = [
  'Sprallis', 'Piff', 'Glitter', 'Knorr', 'Bubblan', 'Fniss', 'Trix', 'Rufs',
  'Tomte', 'Pepparkaka', 'Polkagris', 'Julstjärna', 'Snöboll', 'Lussekatt', 'Kanel', 'Glittergran',
];

function validAvatar(id) {
  return Number.isInteger(id) && id >= 1 && id <= avatarLabels.length;
}

function playerAvatar(state, name) {
  const selected = state?.avatars?.[name];
  if (validAvatar(selected)) return selected;
  const seed = [...name].reduce((sum, char) => sum + char.codePointAt(0), 0);
  return seed % 8 + 1; // Bevara de ursprungliga avatarerna i rum där spelarna aldrig valde en figur.
}

function createGame(names = defaultPlayers, avatars = {}) {
  return { players: [...names], avatars: { ...avatars }, counts: Object.fromEntries(names.map(name => [name, 0])),
    skips: Object.fromEntries(names.map(name => [name, 0])),
    skipProtected: Object.fromEntries(names.map(name => [name, false])), turnSkipped: [],
    middle: 0, total: 0, initialized: false, current: names[0], secretMissions: [], secretReward: null,
    spinLimit: 100, spinsPlayed: 0, finished: false, finalOpeningConfirmed: false, consolation: [], stats: { sinceSpin: 0, rows: [] } };
}

function awardConsolation(state, random = Math.random) {
  while (state.middle > 0) {
    const minimum = Math.min(...state.players.map(name => state.counts[name]));
    const candidates = state.players.filter(name => state.counts[name] === minimum);
    const name = candidates[Math.floor(random() * candidates.length)];
    state.middle--;
    state.counts[name]++;
    trackTransfer(state, null, name, 1);
    const stats = playerStats(state, name);
    stats.gained++;
    stats.peak = Math.max(stats.peak, state.counts[name]);
    const prize = state.consolation.find(entry => entry.name === name);
    if (prize) prize.count++;
    else state.consolation.push({ name, count: 1 });
  }
}

const statKeys = ['spins', 'good', 'bad', 'neutral', 'secretHits', 'given', 'received', 'middleTaken',
  'returned', 'swaps', 'seats', 'penalties', 'manualSkips', 'secretSuccess', 'secretFailure', 'rewards',
  'rewardGiven', 'missions', 'fallback', 'repeats', 'gained', 'lost', 'peak', 'emptyEnds', 'richEnds', 'secretAssigned'];

function playerStats(state, name) {
  let row = state.stats.rows.find(entry => entry.name === name);
  if (!row) {
    row = { name, ...Object.fromEntries(statKeys.map(key => [key, 0])) };
    state.stats.rows.push(row);
  }
  return row;
}

function countStat(state, name, key, count = 1) {
  playerStats(state, name)[key] += count;
}

function trackTransfer(state, from, to, count) {
  if (from !== null) countStat(state, from, 'given', count);
  if (to !== null) countStat(state, to, 'received', count);
  if (from === null) countStat(state, to, 'middleTaken', count);
  if (to === null) countStat(state, from, 'returned', count);
}

function trackExchange(state, a, b, countA, countB) {
  trackTransfer(state, a, b, countA);
  trackTransfer(state, b, a, countB);
}

function trackInventory(before, after) {
  after.players.forEach(name => {
    const row = playerStats(after, name);
    const difference = after.counts[name] - before.counts[name];
    row.gained += Math.max(0, difference);
    row.lost += Math.max(0, -difference);
    row.peak = Math.max(row.peak, after.counts[name]);
  });
}

function initializePackages(state, count) {
  if (state.initialized || !Number.isSafeInteger(count) || count < 1 || count > 999) {
    throw new Error('Ange 1–999 paket innan spelet börjar.');
  }
  state.middle = count;
  state.total = count;
  state.initialized = true;
}

function updatePlayers(state, names) {
  if (names.length < 2 || names.some(name => !name.trim() || name.length > 30)
    || new Set(names.map(name => name.toLocaleLowerCase('sv'))).size !== names.length) {
    throw new Error('Minst två spelare med unika namn behövs.');
  }
  const index = state.players.indexOf(state.current);
  const following = [...state.players.slice(index), ...state.players.slice(0, index)];
  state.current = following.find(name => names.includes(name)) ?? names[0];
  for (const name of state.players) {
    if (!names.includes(name)) state.middle += state.counts[name];
  }
  state.counts = Object.fromEntries(names.map(name => [name,
    Object.hasOwn(state.counts, name) ? state.counts[name] : 0]));
  state.skips = Object.fromEntries(names.map(name => [name,
    Object.hasOwn(state.skips, name) ? state.skips[name] : 0]));
  state.skipProtected = Object.fromEntries(names.map(name => [name,
    Object.hasOwn(state.skipProtected, name) ? state.skipProtected[name] : false]));
  state.avatars = Object.fromEntries(Object.entries(state.avatars ?? {}).filter(([name]) => names.includes(name)));
  state.turnSkipped = state.turnSkipped.filter(name => names.includes(name));
  const added = names.filter(name => !state.players.includes(name));
  state.secretMissions = state.secretMissions.filter(mission => names.includes(mission.owner)).map(mission => ({
    ...mission, remaining: [...mission.remaining.filter(name => names.includes(name)), ...added.filter(name => name !== mission.owner)],
  }));
  state.players = [...names];
}

function followingPlayer(state, offset = 1) {
  return state.players[(state.players.indexOf(state.current) + offset) % state.players.length];
}

function summarizeGame(state) {
  const ranking = state.players.map((name, index) => ({ name, count: state.counts[name], seat: index }))
    .sort((a, b) => b.count - a.count || a.seat - b.seat);
  ranking.forEach((entry, index) => {
    entry.rank = index > 0 && entry.count === ranking[index - 1].count ? ranking[index - 1].rank : index + 1;
  });
  const highest = ranking[0].count;
  const lowest = ranking[ranking.length - 1].count;
  return { ranking, highest, lowest, tied: highest === lowest,
    winners: ranking.filter(entry => entry.count === highest).map(entry => entry.name),
    last: ranking.filter(entry => entry.count === lowest).map(entry => entry.name) };
}

function nextTurn(state, start = followingPlayer(state)) {
  const skips = { ...state.skips };
  const skipProtected = { ...state.skipProtected };
  const skipped = [];
  let index = state.players.indexOf(start);
  if (index < 0) throw new Error('Nästa spelare finns inte kvar.');
  while (skips[state.players[index]] > 0 && !skipProtected[state.players[index]]) {
    const name = state.players[index];
    skips[name] = 0;
    skipProtected[name] = true;
    skipped.push(name);
    index = (index + 1) % state.players.length;
  }
  skips[state.players[index]] = 0;
  return { player: state.players[index], skips, skipProtected, skipped };
}

function recordPlayedTurn(state) {
  state.skipProtected[state.current] = false;
}

function startTurn(state, start) {
  const pendingPenalties = [];
  state.turnSkipped.forEach(name => {
    if (state.skips[name] > 0) pendingPenalties.push(name);
    state.skips[name] = 0;
    state.skipProtected[name] = true;
  });
  const turn = nextTurn(state, start);
  state.current = turn.player;
  state.skips = turn.skips;
  state.skipProtected = turn.skipProtected;
  state.turnSkipped = [];
  const skipped = [...pendingPenalties, ...turn.skipped];
  skipped.forEach(name => countStat(state, name, 'penalties'));
  return skipped;
}

function gamePhase(state) {
  return state.middle > 0 ? 'distribution' : 'exchange';
}

function eventNextStart(plan) {
  return plan.event.effect === 'repeat' ? plan.actor
    : plan.event.effect === 'target' ? plan.other
      : plan.event.effect === 'skip' ? followingPlayer(plan.state, 3)
        : plan.normalNext ?? followingPlayer(plan.state);
}

function eventBypassed(plan) {
  if (plan.event.effect === 'skip') return [followingPlayer(plan.state), followingPlayer(plan.state, 2)];
  if (plan.event.effect !== 'target') return [];
  const names = [];
  for (let offset = 1; offset < plan.state.players.length; offset++) {
    const name = followingPlayer(plan.state, offset);
    if (name === plan.other) break;
    names.push(name);
  }
  return names;
}

function skippedTurnsText(skipped) {
  if (!skipped.length) return '';
  const names = [...new Set(skipped)].map(name => {
    const count = skipped.filter(player => player === name).length;
    return count > 1 ? `${name} (${count} turer)` : name;
  });
  return `Tidigare turstraff: ${names.join(', ')} står över. `;
}

function choosesTwoPlayers(event) {
  const [first, second] = event.actions;
  return first?.type === 'choose' && first.key === 'a' && second?.type === 'choose' && second.key === 'b';
}

function eventDescription(plan, includeTurnDetails = true) {
  let text = plan.text;
  if (choosesTwoPlayers(plan.event) && plan.refs.a) {
    const { a, b } = plan.refs;
    if (!plan.done) text += ` Första valet är ${a}.`;
    else text = plan.event.actions[2].type === 'swap'
      ? `${a} och ${b} byter ett paket med varandra.`
      : `${a} och ${b} ger dig varsitt paket.`;
  }
  const effect = plan.event.effect;
  if (!includeTurnDetails || (!plan.done && effect !== 'skip' && effect !== 'target')) return text;
  const state = plan.state;
  const start = eventNextStart(plan);
  const turn = nextTurn(state, start);
  const bypassed = eventBypassed(plan);
  let notice = bypassed.length
    ? `${bypassed.length} spelare till höger om dig hoppas över: ${bypassed.join(', ')}. ` : '';
  notice += skippedTurnsText([...(effect ? [] : plan.normalSkipped ?? []), ...turn.skipped]);
  if (!notice) return text;
  notice += `Nästa snurr: ${turn.player}${turn.player === plan.actor ? ' (du igen)' : ''}.`;
  return effect === 'skip' ? notice : `${text} ${notice}`;
}

function createEventPlan(state, event, other) {
  const index = state.players.indexOf(state.current);
  const seat = offset => state.players[(index + offset + state.players.length * 2) % state.players.length];
  const normalTurn = nextTurn(state);
  return {
    state: cloneGame(state), event,
    actor: state.current, other, normalNext: normalTurn.player, normalSkipped: normalTurn.skipped,
    refs: { self: state.current, other, right: seat(1), left: seat(-1), right2: seat(2),
      left2: seat(-2), secondOther: state.players.length > 2 ? seat(2) : undefined },
    queue: [...event.actions], waiting: null, done: false, log: [],
    text: event.text.replaceAll('{other}', other),
  };
}

function requiredCount(available, requested = 1, upTo = false) {
  const count = requested === 'all' ? available : requested === 'half' ? Math.ceil(available / 2)
    : upTo ? Math.min(available, requested) : requested;
  if (!Number.isSafeInteger(available) || !Number.isSafeInteger(count) || count < 1 || available < count) throw new Error('Det finns inte tillräckligt många paket.');
  return count;
}

function transferPackages(plan, from, to, requested = 1, upTo = false) {
  if (from === undefined || to === undefined || from === to) throw new Error('Flytten behöver en annan mottagare.');
  const state = plan.state;
  const available = from === null ? state.middle : state.counts[from];
  const count = requiredCount(available, requested, upTo);
  if (from === null) state.middle -= count;
  else state.counts[from] -= count;
  if (to === null) state.middle += count;
  else state.counts[to] += count;
  trackTransfer(state, from, to, count);
  plan.log.push(`${from ?? 'Mitten'} → ${to ?? 'mitten'}: ${count} paket.`);
}

function advanceEventPlan(plan, answer) {
  if (plan.event.effect === 'skip' && plan.state.players.length < 3) throw new Error('Två andra spelare behövs för att hoppa över två.');
  if (plan.done) return null;
  if (plan.waiting) {
    if (!plan.waiting.options.includes(answer)) throw new Error('Välj ett av alternativen.');
    const step = plan.waiting;
    plan.waiting = null;
    if (step.type === 'choose') {
      plan.refs[step.key] = answer;
      plan.log.push(`Vald spelare: ${answer}.`);
    } else if (answer === 'Ja') plan.queue.unshift(...step.actions);
    else plan.log.push('Ni behåller era paket.');
  }
  const state = plan.state;
  const ref = key => key === null ? null : plan.refs[key];
  while (plan.queue.length) {
    const action = plan.queue.shift();
    switch (action.type) {
      case 'skipTurn': {
        const who = ref(action.who);
        const count = action.count ?? 1;
        if (!state.players.includes(who) || !Number.isSafeInteger(count) || count < 1) throw new Error('Ogiltig tur att stå över.');
        if (state.skipProtected[who] || state.skips[who] > 0) throw new Error('Spelaren måste få spela innan en ny tur får hoppas över.');
        state.skips[who] = 1;
        plan.log.push(`${who} står över sin nästa tur, sedan är spelaren skyddad tills den har snurrat.`);
        break;
      }
      case 'move':
        transferPackages(plan, ref(action.from), ref(action.to), action.count ?? 1, action.upTo);
        break;
      case 'open': {
        const who = ref(action.who);
        const count = requiredCount(state.counts[who], action.count ?? 1, action.upTo);
        plan.log.push(`${who}: öppna ${action.count === 'all' ? 'alla' : count} paket om de är inslagna. Antalet ändras inte.`);
        break;
      }
      case 'openAll':
        if (!state.players.some(name => state.counts[name] > 0)) throw new Error('Ingen har ett paket.');
        plan.log.push('Alla som har något inslaget paket öppnar varsitt. Antalen ändras inte.');
        break;
      case 'choose': {
        let options = state.players.filter(name => !(action.exclude ?? []).some(key => ref(key) === name));
        if (action.rank && options.length) {
          const counts = options.map(name => state.counts[name]);
          const target = action.rank === 'most' ? Math.max(...counts) : Math.min(...counts);
          options = options.filter(name => state.counts[name] === target);
        }
        if (!options.length) throw new Error('Det finns ingen spelare att välja.');
        if (options.length === 1) {
          plan.refs[action.key] = options[0];
          plan.log.push(`Vald spelare: ${options[0]}.`);
        } else {
          plan.waiting = { ...action, options };
          return plan.waiting;
        }
        break;
      }
      case 'optional': {
        const probe = cloneEventPlan(plan);
        probe.queue.unshift(...action.actions);
        if (!canFinishPlan(probe)) throw new Error('Bytet går inte att genomföra.');
        plan.waiting = { ...action, options: ['Ja', 'Nej'] };
        return plan.waiting;
      }
      case 'swap': {
        const a = ref(action.from ?? 'self');
        const b = ref(action.with);
        if (a === undefined || b === undefined || a === b) throw new Error('Två olika spelare behövs.');
        if (action.count) {
          const count = requiredCount(Math.min(state.counts[a], state.counts[b]), action.count);
          trackExchange(state, a, b, count, count);
          plan.log.push(`${a} och ${b} byter ${count} paket var. Antalen ändras inte.`);
        } else {
          if (state.counts[a] + state.counts[b] === 0) throw new Error('Det finns inga paket att byta.');
          trackExchange(state, a, b, state.counts[a], state.counts[b]);
          [state.counts[a], state.counts[b]] = [state.counts[b], state.counts[a]];
          plan.log.push(`${a} och ${b} byter alla sina paket.`);
        }
        countStat(state, a, 'swaps');
        countStat(state, b, 'swaps');
        break;
      }
      case 'seats': {
        const a = plan.actor;
        const b = ref(action.with);
        const ai = state.players.indexOf(a);
        const bi = state.players.indexOf(b);
        trackExchange(state, a, b, state.counts[a], state.counts[b]);
        countStat(state, a, 'seats');
        countStat(state, b, 'seats');
        [state.players[ai], state.players[bi]] = [state.players[bi], state.players[ai]];
        [state.counts[a], state.counts[b]] = [state.counts[b], state.counts[a]];
        plan.log.push(`${a} och ${b} byter plats. Paketen ligger kvar och tillhör nu den som sitter där.`);
        break;
      }
      case 'pass': {
        // Räkna alla givare före flytten, så mottagna paket inte skickas vidare i samma moment.
        const before = { ...state.counts };
        if (!action.minimum && state.players.some(name => before[name] < 1)) throw new Error('Alla behöver ett paket.');
        if (!state.players.some(name => before[name] >= (action.minimum ?? 1))) throw new Error('Ingen kan ge ett paket.');
        if (action.direction % state.players.length === 0) throw new Error('Flytten skulle gå till samma person.');
        state.players.forEach((name, index) => {
          if (before[name] < (action.minimum ?? 1)) return;
          const to = state.players[(index + action.direction + state.players.length) % state.players.length];
          state.counts[name]--;
          state.counts[to]++;
          trackTransfer(state, name, to, 1);
          plan.log.push(`${name} → ${to}: 1 paket.`);
        });
        break;
      }
      case 'giveAll':
      case 'giveEach': {
        const index = state.players.indexOf(plan.actor);
        const others = Array.from({ length: state.players.length - 1 },
          (_, offset) => state.players[(index + offset + 1) % state.players.length]);
        const count = action.type === 'giveAll' ? state.counts[plan.actor]
          : Math.min(state.counts[plan.actor], others.length);
        requiredCount(count, count);
        const totals = Object.fromEntries(others.map(name => [name, 0]));
        for (let i = 0; i < count; i++) totals[others[i % others.length]]++;
        others.forEach(name => { if (totals[name]) transferPackages(plan, plan.actor, name, totals[name]); });
        break;
      }
      case 'redistribute': {
        if (state.players.some(name => state.counts[name] < 1)) throw new Error('Alla behöver ett paket.');
        state.players.forEach(name => { state.counts[name]--; trackTransfer(state, name, null, 1); });
        const start = state.players.indexOf(plan.actor);
        for (let i = 0; i < state.players.length; i++) {
          const name = state.players[(start + i) % state.players.length];
          state.counts[name]++;
          trackTransfer(state, null, name, 1);
        }
        plan.log.push(`${state.players.length} paket samlas in och delas ut medurs från ${plan.actor}. Befintliga paket i mitten ligger kvar.`);
        break;
      }
      default: throw new Error(`Okänd händelse: ${action.type}`);
    }
  }
  if (!plan.log.length) plan.log.push('Antalet paket ändras inte. Gör instruktionen runt bordet.');
  const bypassed = eventBypassed(plan);
  if (bypassed.some(name => state.skipProtected[name])) throw new Error('Hoppet skulle hoppa över en spelare två gånger i följd.');
  state.turnSkipped = plan.event.effect ? bypassed : [...(plan.normalSkipped ?? [])];
  plan.nextStart = eventNextStart(plan);
  plan.next = nextTurn(state, plan.nextStart).player;
  plan.done = true;
  return null;
}

function cloneEventPlan(plan) {
  return { ...plan, state: cloneGame(plan.state),
    refs: { ...plan.refs }, queue: [...plan.queue], log: [...plan.log],
    waiting: plan.waiting ? { ...plan.waiting, options: [...plan.waiting.options] } : null };
}

function canFinishPlan(plan, answer) {
  const probe = cloneEventPlan(plan);
  try {
    const waiting = advanceEventPlan(probe, answer);
    return !waiting || waiting.options.some(option => canFinishPlan(probe, option));
  } catch {
    return false;
  }
}

function advancePlayablePlan(plan, answer) {
  let waiting = advanceEventPlan(plan, answer);
  while (waiting) {
    waiting.options = waiting.options.filter(option => canFinishPlan(plan, option));
    if (!waiting.options.length) throw new Error('Händelsen går inte att utföra.');
    if (waiting.options.length > 1) return waiting;
    waiting = advanceEventPlan(plan, waiting.options[0]);
  }
  return null;
}

function eventFitsSituation(state, category, event, other) {
  if (event.effect === 'target' && state.skips[other] > 0 && !state.skipProtected[other]) return false;
  const own = state.counts[state.current];
  const actions = event.actions.flatMap(action => action.type === 'optional' ? action.actions : [action]);
  const draws = actions.some(action => action.type === 'move' && action.from === null && action.to === 'self');
  const seats = actions.some(action => action.type === 'seats');
  const opens = actions.some(action => action.type === 'open' || action.type === 'openAll');
  if (category.id === 'good') {
    // Med paket kvar i mitten bygger grönt upp innehav innan stöld och byten tar över.
    if (gamePhase(state) === 'distribution' && !draws && !seats && !opens) return false;
    if (own === 0 && !actions.some(action => action.type === 'move' && action.to === 'self')
      && !seats && !actions.some(action => action.type === 'swap' && !action.count)) return false;
  }
  if (category.id === 'bad' && own === 0 && !actions.some(action => action.type === 'skipTurn')) return false;
  // Ett grönt plats-/helbyte får inte minska innehavet; ett rött får inte öka det.
  for (const action of actions.filter(action => action.type === 'seats' || (action.type === 'swap' && !action.count))) {
    const index = state.players.indexOf(state.current);
    const target = action.with === 'right' ? state.players[(index + 1) % state.players.length]
      : action.with === 'left' ? state.players[(index + state.players.length - 1) % state.players.length] : other;
    if (category.id === 'good' && state.counts[target] < own) return false;
    if (category.id === 'bad' && state.counts[target] > own) return false;
  }
  return true;
}

function availableEvents(state, category) {
  const others = state.players.filter(name => name !== state.current);
  return category.events.map(event => ({ event,
    others: others.filter(other => eventFitsSituation(state, category, event, other)
      && canFinishPlan(createEventPlan(state, event, other)))
  })).filter(candidate => candidate.others.length > 0);
}

function createFallbackPlan(state, random = Math.random) {
  const event = fallbackEvents[Math.floor(random() * fallbackEvents.length)];
  const others = state.players.filter(name => name !== state.current);
  const other = others[Math.floor(random() * others.length)];
  return { ...createEventPlan(state, event, other), isFallback: true };
}

function cloneGame(state) {
  return { ...state, players: [...state.players], avatars: { ...state.avatars }, counts: { ...state.counts }, skips: { ...state.skips },
    skipProtected: { ...state.skipProtected }, turnSkipped: [...state.turnSkipped],
    stats: { ...state.stats, rows: state.stats.rows.map(row => ({ ...row })) },
    consolation: state.consolation.map(prize => ({ ...prize })),
    secretMissions: state.secretMissions.map(mission => ({ ...mission, remaining: [...mission.remaining] })),
    secretReward: state.secretReward ? { ...state.secretReward, donors: [...state.secretReward.donors] } : null };
}

function assignSecretMission(state, random = Math.random) {
  if (state.secretMissions.some(mission => mission.owner === state.current)) return null;
  const mission = { owner: state.current, text: secretEvents[Math.floor(random() * secretEvents.length)],
    remaining: state.players.filter(name => name !== state.current) };
  state.secretMissions.push(mission);
  countStat(state, state.current, 'secretAssigned');
  return mission;
}

function completeSecretTurn(state, name) {
  state.secretMissions.forEach(mission => { mission.remaining = mission.remaining.filter(player => player !== name); });
}

function completeSecretRoundProgress(state, start, bypassed) {
  if (!state.players.includes(start)) throw new Error('Nästa spelare finns inte kvar.');
  completeSecretTurn(state, state.current);
  if (Array.isArray(bypassed)) {
    bypassed.forEach(name => completeSecretTurn(state, name));
    return;
  }
  if (start === state.current) return;
  let index = (state.players.indexOf(state.current) + 1) % state.players.length;
  while (state.players[index] !== start) {
    completeSecretTurn(state, state.players[index]);
    index = (index + 1) % state.players.length;
  }
}

function readySecretMission(state) {
  return state.secretMissions.find(mission => mission.remaining.length === 0) ?? null;
}

function secretRewardDonors(state, owner) {
  return state.players.filter(name => name !== owner && state.counts[name] > 0);
}

function resolveSecretMission(state, owner, success) {
  const index = state.secretMissions.findIndex(mission => mission.owner === owner && mission.remaining.length === 0);
  if (index < 0 || state.secretReward) throw new Error('Uppdraget är inte redo att bedömas.');
  state.secretMissions.splice(index, 1);
  countStat(state, owner, success ? 'secretSuccess' : 'secretFailure');
  const donors = success ? secretRewardDonors(state, owner) : [];
  state.secretReward = donors.length ? { owner, donors } : null;
  return state.secretReward;
}

function awardSecretReward(state, donor) {
  const reward = state.secretReward;
  if (!reward || !reward.donors.includes(donor) || state.counts[donor] < 1 || donor === reward.owner) {
    throw new Error('Ingen giltig belöning att dela ut.');
  }
  state.counts[donor]--;
  state.counts[reward.owner]++;
  trackTransfer(state, donor, reward.owner, 1);
  countStat(state, donor, 'rewardGiven');
  countStat(state, reward.owner, 'rewards');
  const donorStats = playerStats(state, donor);
  const ownerStats = playerStats(state, reward.owner);
  donorStats.lost++;
  ownerStats.gained++;
  ownerStats.peak = Math.max(ownerStats.peak, state.counts[reward.owner]);
  state.secretReward = null;
  return reward.owner;
}
