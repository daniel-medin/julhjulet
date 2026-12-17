const GameStorage = {
  key: 'julhjulet.session.v1',
  error: null,

  validGame(state) {
    if (!state?.stats || !Number.isInteger(state.stats.sinceSpin) || state.stats.sinceSpin < 0
      || !Array.isArray(state.stats.rows) || state.stats.rows.length > 1000
      || new Set(state.stats.rows.map(row => row?.name)).size !== state.stats.rows.length
      || !state.stats.rows.every(row => row && typeof row.name === 'string' && row.name.length > 0 && row.name.length <= 30
        && statKeys.every(key => Number.isSafeInteger(row[key]) && row[key] >= 0))) return false;
    if (!state || !Array.isArray(state.players) || state.players.length < 2
      || !state.players.every(name => typeof name === 'string' && name.trim() && name.length <= 30)
      || new Set(state.players.map(name => name.toLocaleLowerCase('sv'))).size !== state.players.length
      || !state.players.includes(state.current) || typeof state.initialized !== 'boolean'
      || !Number.isInteger(state.total) || state.total < 0 || state.total > 999
      || (state.initialized ? state.total === 0 : state.total !== 0)
      || !Number.isInteger(state.middle) || state.middle < 0 || state.middle > state.total
      || !state.counts || !state.skips || !state.skipProtected
      || !Array.isArray(state.turnSkipped) || new Set(state.turnSkipped).size !== state.turnSkipped.length
      || !state.turnSkipped.every(name => state.players.includes(name))) return false;
    if (!state.avatars || typeof state.avatars !== 'object' || Array.isArray(state.avatars)
      || !Object.entries(state.avatars).every(([name, id]) => state.players.includes(name) && validAvatar(id))) return false;
    if (!Array.isArray(state.consolation) || new Set(state.consolation.map(prize => prize?.name)).size !== state.consolation.length
      || !state.consolation.every(prize => prize && typeof prize.name === 'string' && prize.name.length > 0 && prize.name.length <= 30
        && Number.isInteger(prize.count) && prize.count > 0 && prize.count <= state.total)
      || state.consolation.reduce((sum, prize) => sum + prize.count, 0) > state.total) return false;
    if (!Number.isInteger(state.spinLimit) || state.spinLimit < 1 || state.spinLimit > 10000
      || !Number.isInteger(state.spinsPlayed) || state.spinsPlayed < 0 || state.spinsPlayed > 10000
      || typeof state.finished !== 'boolean' || typeof state.finalOpeningConfirmed !== 'boolean'
      || (state.finished && (state.spinsPlayed < state.spinLimit || !state.finalOpeningConfirmed))) return false;
    if (!state.players.every(name => Object.hasOwn(state.counts, name) && Object.hasOwn(state.skips, name)
      && Number.isInteger(state.counts[name]) && state.counts[name] >= 0
      && Number.isInteger(state.skips[name]) && state.skips[name] >= 0 && state.skips[name] <= 1
      && Object.hasOwn(state.skipProtected, name) && typeof state.skipProtected[name] === 'boolean')) return false;
    if (state.middle + state.players.reduce((sum, name) => sum + state.counts[name], 0) !== state.total) return false;
    if (!Array.isArray(state.secretMissions) || state.secretMissions.length > state.players.length
      || new Set(state.secretMissions.map(mission => mission?.owner)).size !== state.secretMissions.length
      || !state.secretMissions.every(mission => mission && state.players.includes(mission.owner)
        && typeof mission.text === 'string' && mission.text.length > 0 && mission.text.length <= 2000
        && Array.isArray(mission.remaining) && new Set(mission.remaining).size === mission.remaining.length
        && mission.remaining.every(name => name !== mission.owner && state.players.includes(name)))) return false;
    const reward = state.secretReward;
    return reward === null || (reward && state.players.includes(reward.owner) && Array.isArray(reward.donors)
      && reward.donors.length > 0 && new Set(reward.donors).size === reward.donors.length
      && reward.donors.every(name => name !== reward.owner && state.players.includes(name) && state.counts[name] > 0));
  },

  validSession(session) {
    if (!session || session.version !== 1 || !this.validGame(session.game)) return false;
    if (session.physicalWheelAddress != null && !validPhysicalWheelEndpoint(session.physicalWheelAddress)) return false;
    if (session.physicalBuzzerEnabled != null && typeof session.physicalBuzzerEnabled !== 'boolean') return false;
    if (session.webWheelForTurn != null && typeof session.webWheelForTurn !== 'boolean') return false;
    const { game, pendingEvent, lastEvent, wheel, ui } = session;
    if (lastEvent != null) {
      const { state, actor, description, log } = lastEvent;
      if (typeof actor !== 'string' || typeof description !== 'string'
        || !Array.isArray(log) || !log.every(line => typeof line === 'string')
        || !Array.isArray(state?.players) || !state.counts || !state.skips
        || !Number.isInteger(state.middle) || !Number.isInteger(state.total)
        || !state.players.every(name => typeof name === 'string'
          && Number.isInteger(state.counts[name]) && Number.isInteger(state.skips[name]))) return false;
    }
    if (ui?.wrappedPage != null && (!game.finished || !Number.isInteger(ui.wrappedPage) || ui.wrappedPage < 0 || ui.wrappedPage > 5)) return false;
    const setup = session.setup;
    if (setup?.physicalWheelAddress != null && !validPhysicalWheelEndpoint(setup.physicalWheelAddress)) return false;
    if (setup?.physicalBuzzerEnabled != null && typeof setup.physicalBuzzerEnabled !== 'boolean') return false;
    if (setup?.physicalWheelInput != null && (typeof setup.physicalWheelInput !== 'string' || setup.physicalWheelInput.length > 160)) return false;
    if (setup != null && (setup.stepsVersion !== 3 || !Number.isInteger(setup.step) || setup.step < 0 || setup.step > 6
      || !Array.isArray(setup.players) || typeof setup.playerName !== 'string' || setup.playerName.length > 30 || !validAvatar(setup.avatar)
      || typeof setup.packageCount !== 'string' || setup.packageCount.length > 20
      || typeof setup.roundCount !== 'string' || setup.roundCount.length > 20
      || !Number.isInteger(setup.spinLimit) || setup.spinLimit < 1 || setup.spinLimit > 10000
      || wheel?.motion || session.readingSecret)) return false;
    if (setup) {
      if (!setup.players.every(player => player && typeof player.name === 'string' && player.name.trim()
        && player.name.length <= 30 && validAvatar(player.avatar))) return false;
      const names = setup.players.map(player => player.name.toLocaleLowerCase('sv'));
      if ((setup.step >= 2 && setup.step <= 4 && names.length < 2) || new Set(names).size !== names.length) return false;
    }
    if (setup?.step >= 3 && setup.step <= 4 && (!Number.isInteger(Number(setup.packageCount))
      || Number(setup.packageCount) < 1 || Number(setup.packageCount) > 999)) return false;
    if (setup?.step === 4 && (!Number.isInteger(Number(setup.roundCount)) || Number(setup.roundCount) !== setup.spinLimit)) return false;
    if (!game.players.includes(session.nextStart)
      || !(session.nextName === null || game.players.includes(session.nextName))
      || typeof session.turnCompleted !== 'boolean' || typeof session.resumePending !== 'boolean'
      || !['normal', 'reward'].includes(session.wheelMode)
      || (session.wheelMode === 'reward') !== Boolean(game.secretReward)
      || !wheel || !Number.isFinite(wheel.rotation)
      || !ui || !['neutral', 'good', 'bad', 'secret'].includes(ui.categoryId)
      || !['category', 'result', 'nextLabel'].every(key => typeof ui[key] === 'string' && ui[key].length <= 5000)
      || !['spinDisabled', 'nextDisabled', 'playersDisabled'].every(key => typeof ui[key] === 'boolean')) return false;
    if (wheel.motion && (!game.initialized || !Number.isFinite(wheel.motion.angle)
      || !Number.isFinite(wheel.motion.velocity) || Math.abs(wheel.motion.velocity) > 2000
      || typeof wheel.motion.resting !== 'boolean')) return false;
    if (session.readingSecret !== null && !game.secretMissions.some(mission => mission.owner === session.readingSecret)) return false;
    if (pendingEvent) {
      if (!this.validGame(pendingEvent.state) || pendingEvent.state.total !== game.total
        || pendingEvent.state.players.length !== game.players.length
        || !pendingEvent.state.players.every(name => game.players.includes(name))
        || pendingEvent.actor !== game.current || !game.players.includes(pendingEvent.other)
        || typeof pendingEvent.text !== 'string' || pendingEvent.text.length > 5000
        || !pendingEvent.event || !Array.isArray(pendingEvent.event.actions)
        || !Array.isArray(pendingEvent.queue) || pendingEvent.queue.length > 20
        || !Array.isArray(pendingEvent.log) || !pendingEvent.log.every(line => typeof line === 'string')
        || !pendingEvent.refs || typeof pendingEvent.done !== 'boolean') return false;
      if (!game.players.includes(pendingEvent.normalNext) || !Array.isArray(pendingEvent.normalSkipped)
        || new Set(pendingEvent.normalSkipped).size !== pendingEvent.normalSkipped.length
        || !pendingEvent.normalSkipped.every(name => game.players.includes(name))) return false;
      if (pendingEvent.done) {
        if (pendingEvent.waiting || pendingEvent.queue.length
          || !game.players.includes(pendingEvent.nextStart) || !game.players.includes(pendingEvent.next)) return false;
      } else if (!canFinishPlan(pendingEvent, pendingEvent.waiting?.options?.[0])) return false;
    }
    return true;
  },

  load() {
    this.error = null;
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      const session = JSON.parse(raw);
      if (session?.setup && !Object.hasOwn(session.setup, 'stepsVersion')) {
        if (session.setup.step === 3) session.setup.step = 4;
        session.setup.stepsVersion = 2;
        session.setup.roundCount = String(session.setup.spinLimit);
      }
      if (session?.setup?.stepsVersion === 2 && typeof session.setup.names === 'string') {
        const { names, ...draft } = session.setup;
        const players = new Map();
        for (const value of names.split(/[\n,;]+/)) {
          const name = value.trim();
          const key = name.toLocaleLowerCase('sv');
          if (name && name.length <= 30 && !players.has(key)) {
            players.set(key, { name, avatar: playerAvatar(session.game, name) });
          }
        }
        session.setup = { ...draft, stepsVersion: 3, players: [...players.values()], playerName: '', avatar: 1 };
      }
      const legacyPlan = session?.pendingEvent && !session.pendingEvent.state?.skipProtected;
      // Äldre sparningar saknar snurrräknare; behåll spelet och börja räkna från noll.
      for (const state of [session?.game, session?.pendingEvent?.state]) {
        if (state && typeof state === 'object') {
          if (!Object.hasOwn(state, 'spinLimit')) state.spinLimit = 100;
          if (!Object.hasOwn(state, 'spinsPlayed')) state.spinsPlayed = 0;
          if (!Object.hasOwn(state, 'finished')) state.finished = false;
          if (!Object.hasOwn(state, 'finalOpeningConfirmed')) state.finalOpeningConfirmed = state.finished;
          if (!Object.hasOwn(state, 'stats')) state.stats = { sinceSpin: state.spinsPlayed, rows: [] };
          if (!Object.hasOwn(state, 'consolation')) state.consolation = [];
          if (!Object.hasOwn(state, 'skipProtected') && Array.isArray(state.players)) {
            state.skipProtected = Object.fromEntries(state.players.map(name => [name, false]));
            for (const name of state.players) {
              if (Number.isInteger(state.skips?.[name]) && state.skips[name] > 1) state.skips[name] = 1;
            }
          }
          if (!Object.hasOwn(state, 'turnSkipped')) state.turnSkipped = [];
          if (!Object.hasOwn(state, 'avatars')) state.avatars = {};
        }
      }
      const plan = session?.pendingEvent;
      if (!this.validGame(session?.game) || (plan && (!this.validGame(plan.state) || !plan.event || !Array.isArray(plan.event.actions)))) throw new Error('Invalid save');
      if (plan && (legacyPlan || !Object.hasOwn(plan, 'normalNext'))) plan.normalNext = nextTurn(session.game).player;
      if (plan && (legacyPlan || !Object.hasOwn(plan, 'normalSkipped'))) plan.normalSkipped = nextTurn(session.game).skipped;
      if (legacyPlan && plan.event.effect === 'target' && plan.event.actions.length > 0) {
        delete plan.event.effect;
        plan.text = plan.event.actions.some(action => action.type === 'move')
          ? `Ge ett paket till ${plan.other}. Sedan fortsätter turen som vanligt.`
          : 'Stå över din nästa tur. Turen fortsätter som vanligt.';
      }
      if (legacyPlan && plan.done) {
        plan.state.turnSkipped = plan.event.effect ? eventBypassed(plan) : [...plan.normalSkipped];
        plan.nextStart = eventNextStart(plan);
        plan.next = nextTurn(plan.state, plan.nextStart).player;
      }
      if (plan?.text === 'Stå över dina två nästa turer.') plan.text = 'Stå över din nästa tur.';
      if (!this.validSession(session)) throw new Error('Invalid save');
      return session;
    } catch (error) {
      this.error = error instanceof SyntaxError || error.message === 'Invalid save' ? 'invalid' : 'unavailable';
      return null;
    }
  },

  save(session) {
    if (this.error === 'invalid') return false;
    try {
      localStorage.setItem(this.key, JSON.stringify(session));
      this.error = null;
      return true;
    } catch {
      this.error = 'unavailable';
      return false;
    }
  },

  clear() {
    try {
      localStorage.removeItem(this.key);
      this.error = null;
      return true;
    } catch {
      this.error = 'unavailable';
      return false;
    }
  },
};
