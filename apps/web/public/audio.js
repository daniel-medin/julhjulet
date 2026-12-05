const AudioManager = {
  // Huvudvolym: 0 = tyst, 0.5 = halv volym, 1 = full volym.
  volume: 1,
  muted: false,

  // Byt platsljuden genom att ange andra relativa sökvägar. Tom sträng tystar en ljudplats.
  events: {
    buttonClick: 'sounds/click.mp3',
    modalOpen: 'sounds/open.mp3',
    modalClose: 'sounds/close.mp3',
    newPlayer: 'sounds/confirm.mp3',
    playerRemoved: 'sounds/close.mp3',
    playerOrderChanged: 'sounds/swap.mp3',
    playersSaved: 'sounds/confirm.mp3',
    packagesInitialized: 'sounds/gift.mp3',
    invalidInput: 'sounds/error.mp3',
    spinReady: 'sounds/spin-ready.mp3',
    skippedTurn: 'sounds/skip.mp3',
    spinStart: 'sounds/spin.mp3',
    wheelTick: '',
    stopNeutral: 'sounds/wheel-stop-neutral.mp3',
    stopGood: 'sounds/wheel-stop-cheer.mp3',
    stopBad: 'sounds/wheel-stop-horror.mp3',
    stopSecret: 'sounds/wheel-stop-spy.mp3',
    missionReady: 'sounds/click.mp3',
    missionGlitch: 'sounds/mission-glitch.mp3',
    fallbackMission: 'sounds/open.mp3',
    eventConfirmed: 'sounds/confirm.mp3',
    packagesChanged: 'sounds/gift.mp3',
    seatsChanged: 'sounds/swap.mp3',
    secretReveal: 'sounds/reveal.mp3',
    secretAccepted: 'sounds/confirm.mp3',
    secretAlreadyActive: 'sounds/spy.mp3',
    secretRoundMusic: 'sounds/spy-round.mp3', // Spelas i loop så länge något hemligt uppdrag är aktivt.
    lobbyMusic: 'sounds/christmas-wonders.mp3',
    secretAssessment: 'sounds/spy.mp3',
    secretSuccess: 'sounds/cheer.mp3',
    secretFailure: 'sounds/bad.mp3',
    rewardStart: 'sounds/spin-ready.mp3',
    rewardSpin: 'sounds/spin-reward.mp3',
    rewardStop: 'sounds/fanfare.mp3',
    rewardUnavailable: 'sounds/skip.mp3',
    packageTransfer: 'sounds/gift.mp3',
    gameResumed: 'sounds/turn.mp3',
    gameRestored: 'sounds/confirm.mp3',
    gameReset: 'sounds/close.mp3',
    manualSkip: 'sounds/skip.mp3',
    spinLimitChanged: 'sounds/confirm.mp3',
    gameEnded: 'sounds/finale.mp3',
    newGameSetup: 'sounds/welcome.mp3',
    setupStep: 'sounds/turn.mp3',
    santaFlyby: 'sounds/santa-ho-ho-ho.mp3',
    newGameStarted: 'sounds/welcome.mp3',
    wrappedPage: 'sounds/recap.mp3',
    roomCreated: 'sounds/confirm.mp3',
    roomJoined: 'sounds/confirm.mp3',
    consolationAwarded: 'sounds/gift.mp3',
    finalOpening: 'sounds/final-opening.mp3',
    finalOpeningConfirmed: 'sounds/confirm.mp3',
    'mission.neutral.1': 'sounds/gift.mp3', // Skicka ett valfritt paket åt höger.
    'mission.neutral.2': 'sounds/gift.mp3', // Skicka ett valfritt paket åt vänster.
    'mission.neutral.3': 'sounds/gift.mp3', // Alla skickar ett paket åt höger samtidigt.
    'mission.neutral.4': 'sounds/gift.mp3', // Alla skickar ett paket åt vänster samtidigt.
    'mission.neutral.5': 'sounds/swap.mp3', // Byt ett paket med personen till höger.
    'mission.neutral.6': 'sounds/swap.mp3', // Byt ett paket med personen till vänster.
    'mission.neutral.7': 'sounds/swap.mp3', // Byt ett valfritt paket med {other}.
    'mission.neutral.8': 'sounds/gift.mp3', // Ta ett paket från mitten.
    'mission.neutral.9': 'sounds/unwrap.mp3', // Öppna ett paket om du har något inslaget.
    'mission.neutral.10': 'sounds/unwrap.mp3', // Personen till höger öppnar ett paket om den har något inslaget.
    'mission.neutral.11': 'sounds/unwrap.mp3', // Personen till vänster öppnar ett paket om den har något inslaget.
    'mission.neutral.12': 'sounds/unwrap.mp3', // {other} öppnar ett paket om den har något inslaget.
    'mission.neutral.13': 'sounds/unwrap.mp3', // Alla som har något inslaget paket öppnar varsitt.
    'mission.neutral.14': 'sounds/swap.mp3', // Byt alla dina paket med {other}.
    'mission.neutral.15': 'sounds/swap.mp3', // Byt plats med personen till höger. Lämna paketen på platserna!
    'mission.neutral.16': 'sounds/swap.mp3', // Byt plats med personen till vänster. Lämna paketen på platserna!
    'mission.neutral.17': 'sounds/swap.mp3', // Byt plats med {other}. Lämna paketen på platserna!
    'mission.neutral.18': 'sounds/swap.mp3', // Välj två andra spelare som byter varsitt paket.
    'mission.neutral.19': 'sounds/gift.mp3', // Skicka ett paket två platser åt höger.
    'mission.neutral.20': 'sounds/gift.mp3', // Skicka ett paket två platser åt vänster.
    'mission.neutral.21': 'sounds/gift.mp3', // Alla skickar ett paket två platser åt höger samtidigt.
    'mission.neutral.22': 'sounds/gift.mp3', // Alla skickar ett paket två platser åt vänster samtidigt.
    'mission.neutral.23': 'sounds/unwrap.mp3', // Du och {other} öppnar varsitt paket om ni har något inslaget.
    'mission.neutral.24': 'sounds/unwrap.mp3', // Välj någon som får öppna ett paket, om den har något inslaget.
    'mission.neutral.25': 'sounds/swap.mp3', // Byt ditt största paket mot det minsta hos {other}.
    'mission.neutral.26': 'sounds/swap.mp3', // Byt ditt minsta paket mot det största hos {other}.
    'mission.neutral.27': 'sounds/gift.mp3', // Alla lägger ett paket i mitten. Dela ut dessa medurs, med början hos dig.
    'mission.neutral.28': 'sounds/skip.mp3', // De två spelarna till höger om dig hoppas över. Sedan går turen vidare.
    'mission.neutral.29': 'sounds/turn.mp3', // {other} tar nästa snurr. Sedan fortsätter turen därifrån.
    'mission.neutral.30': 'sounds/spin.mp3', // En gång till! Du får snurra igen.
    'mission.good.1': 'sounds/gift.mp3', // Ta ett paket från mitten.
    'mission.good.2': 'sounds/gift.mp3', // Ta två paket från mitten.
    'mission.good.3': 'sounds/unwrap.mp3', // Ta ett paket från mitten. Öppna det om det är inslaget.
    'mission.good.4': 'sounds/gift.mp3', // Ta ett paket från personen till höger.
    'mission.good.5': 'sounds/gift.mp3', // Ta ett paket från personen till vänster.
    'mission.good.6': 'sounds/gift.mp3', // Ta ett valfritt paket från {other}.
    'mission.good.7': 'sounds/gift.mp3', // Ta ett paket från valfri annan spelare.
    'mission.good.8': 'sounds/gift.mp3', // Välj någon som ger dig två paket.
    'mission.good.9': 'sounds/gift.mp3', // Ta det största paketet i mitten.
    'mission.good.10': 'sounds/gift.mp3', // Ta det minsta paketet i mitten.
    'mission.good.11': 'sounds/swap.mp3', // Byt plats med personen till höger. Lämna paketen på platserna!
    'mission.good.12': 'sounds/swap.mp3', // Byt plats med personen till vänster. Lämna paketen på platserna!
    'mission.good.13': 'sounds/unwrap.mp3', // Öppna upp till två av dina paket, om de är inslagna.
    'mission.good.14': 'sounds/unwrap.mp3', // Öppna alla dina paket som fortfarande är inslagna.
    'mission.good.15': 'sounds/swap.mp3', // Byt ett av dina paket mot ett valfritt paket hos någon annan.
    'mission.good.16': 'sounds/swap.mp3', // Byt ditt minsta paket mot ett valfritt paket hos {other}.
    'mission.good.17': 'sounds/swap.mp3', // Välj om du vill byta alla dina paket med {other} eller behålla dina.
    'mission.good.18': 'sounds/gift.mp3', // Ta ett paket från den andra spelare som har flest paket. Vid lika väljer du.
    'mission.good.19': 'sounds/unwrap.mp3', // Ta ett paket från höger. Öppna det om det är inslaget.
    'mission.good.20': 'sounds/unwrap.mp3', // Ta ett paket från vänster. Öppna det om det är inslaget.
    'mission.good.21': 'sounds/gift.mp3', // Personen till höger ger dig ett paket som den själv väljer.
    'mission.good.22': 'sounds/gift.mp3', // Personen till vänster ger dig ett paket som den själv väljer.
    'mission.good.23': 'sounds/gift.mp3', // {other} ger dig ett paket som den själv väljer.
    'mission.good.24': 'sounds/gift.mp3', // Ta ett paket från mitten och ge också ett därifrån till någon annan.
    'mission.good.25': 'sounds/unwrap.mp3', // Ta ett paket från mitten och öppna ett eget paket om du har något inslaget.
    'mission.good.26': 'sounds/gift.mp3', // Ta ett paket var från personen till höger och vänster.
    'mission.good.27': 'sounds/gift.mp3', // Välj två andra spelare som ger dig varsitt paket.
    'mission.good.28': 'sounds/spin.mp3', // Ta ett paket från mitten. Sedan får du snurra igen!
    'mission.good.29': 'sounds/unwrap.mp3', // Öppna ett paket om du har något inslaget. Sedan får du snurra igen!
    'mission.good.30': 'sounds/swap.mp3', // Byt plats med {other}. Lämna paketen på platserna!
    'mission.bad.1': 'sounds/gift.mp3', // Ge ett paket till personen till höger.
    'mission.bad.2': 'sounds/gift.mp3', // Ge ett paket till personen till vänster.
    'mission.bad.3': 'sounds/gift.mp3', // Ge ett valfritt paket till {other}.
    'mission.bad.4': 'sounds/gift.mp3', // Lägg tillbaka ett paket i mitten.
    'mission.bad.5': 'sounds/gift.mp3', // Lägg tillbaka två paket i mitten.
    'mission.bad.6': 'sounds/gift.mp3', // Ge ett paket var till personen till höger och vänster.
    'mission.bad.7': 'sounds/gift.mp3', // Ge ditt största paket till {other}.
    'mission.bad.8': 'sounds/gift.mp3', // Ge ditt minsta paket till {other}.
    'mission.bad.9': 'sounds/skip.mp3', // Stå över din nästa tur.
    'mission.bad.10': 'sounds/skip.mp3', // Ge ett paket till personen till höger och stå över din nästa tur.
    'mission.bad.11': 'sounds/skip.mp3', // Stå över din nästa tur och önska nästa spelare lycka till.
    'mission.bad.12': 'sounds/gift.mp3', // Ge två paket till personen till höger.
    'mission.bad.13': 'sounds/gift.mp3', // Ge två paket till personen till vänster.
    'mission.bad.14': 'sounds/gift.mp3', // Ge upp till tre paket till {other}.
    'mission.bad.15': 'sounds/gift.mp3', // Lägg ditt största paket i mitten.
    'mission.bad.16': 'sounds/gift.mp3', // Lägg ditt minsta paket i mitten.
    'mission.bad.17': 'sounds/gift.mp3', // Ge alla dina paket till {other}.
    'mission.bad.18': 'sounds/gift.mp3', // Ge hälften av dina paket till {other}, avrundat uppåt.
    'mission.bad.19': 'sounds/gift.mp3', // Ge bort alla dina paket, ett i taget medurs, med början till höger.
    'mission.bad.20': 'sounds/gift.mp3', // Lägg tillbaka alla dina paket i mitten.
    'mission.bad.21': 'sounds/gift.mp3', // De två spelarna efter dig får ta varsitt paket, i turordning.
    'mission.bad.22': 'sounds/gift.mp3', // Ge ett paket till spelaren med minst antal paket, utöver dig. Vid lika väljer du.
    'mission.bad.23': 'sounds/gift.mp3', // {other} väljer ett av dina paket som ska läggas i mitten.
    'mission.bad.24': 'sounds/unwrap.mp3', // Öppna ett paket om det är inslaget. Ge det sedan till {other}.
    'mission.bad.25': 'sounds/unwrap.mp3', // Öppna ett paket om det är inslaget. Lägg det sedan i mitten.
    'mission.bad.26': 'sounds/gift.mp3', // Ge två valfria paket till {other}.
    'mission.bad.27': 'sounds/swap.mp3', // Personen till höger väljer om ni ska byta alla era paket.
    'mission.bad.28': 'sounds/swap.mp3', // Personen till vänster väljer om ni ska byta alla era paket.
    'mission.bad.29': 'sounds/gift.mp3', // Alla andra får i turordning ta ett paket från dig, med början till höger, så länge du har några kvar.
    'mission.bad.30': 'sounds/gift.mp3', // Ge ett paket till {other}. Sedan fortsätter turen som vanligt.
    'mission.fallback.1': 'sounds/goofy.mp3', // Bjud {other} på en godisbit om det finns någon inom räckhåll. Annars får personen en påhittad godissort uppkallad efter sig!
    'mission.fallback.2': 'sounds/goofy.mp3', // Berätta en kort, rolig historia – sann eller påhittad.
    'mission.fallback.3': 'sounds/goofy.mp3', // Dra ditt sämsta julskämt. Ju torrare, desto bättre!
    'mission.fallback.4': 'sounds/goofy.mp3', // Hitta på ett tomtenamn åt {other} och förklara varför det passar.
    'mission.fallback.5': 'sounds/goofy.mp3', // Hitta på ett kort julrim till {other}. Det behöver inte vara ett bra rim!
    'mission.fallback.6': 'sounds/goofy.mp3', // Gör ett julrim på två rader som innehåller ordet paket.
    'mission.fallback.7': 'sounds/goofy.mp3', // Gör en reklam för pepparkakor på högst 20 sekunder.
    'mission.fallback.8': 'sounds/goofy.mp3', // Hitta på titeln på en julfilm och berätta handlingen i en mening.
    'mission.fallback.9': 'sounds/goofy.mp3', // Fortsätt meningen: Tomten glömde sin mössa och fick istället använda…
    'mission.fallback.10': 'sounds/goofy.mp3', // Beskriv en julklapp med tre ledtrådar. Låt de andra gissa vad det är.
    'mission.fallback.11': 'sounds/goofy.mp3', // Ge tomtens nya ren ett namn och en riktigt onödig specialförmåga.
    'mission.fallback.12': 'sounds/goofy.mp3', // Önska {other} god jul som om du vore en kunglighet.
    'mission.fallback.13': 'sounds/goofy.mp3', // Spela in tomtens telefonsvarare – med rösten, utan telefon.
    'mission.fallback.14': 'sounds/goofy.mp3', // Ge tomtens mest osannolika ursäkt till att julklapparna är sena.
    'mission.fallback.15': 'sounds/goofy.mp3', // Presentera {other} som årets julvärd med en pampig mening.
    'mission.fallback.16': 'sounds/goofy.mp3', // Ge en kort väderrapport från Nordpolen. Vädret får vara helt orimligt.
    'mission.fallback.17': 'sounds/goofy.mp3', // Hitta på en julmeny med tre rätter som ingen har hört talas om.
    'mission.fallback.18': 'sounds/goofy.mp3', // Om en pepparkaka hade en superkraft, vilken skulle det vara?
    'mission.fallback.19': 'sounds/goofy.mp3', // Föreslå en ny, knasig jultradition som man kan göra sittande.
    'mission.fallback.20': 'sounds/goofy.mp3', // Berätta ett kort julminne, sant eller påhittat. Låt de andra gissa vilket.
    'mission.fallback.21': 'sounds/goofy.mp3', // Välj pepparkaka eller lussebulle och håll ett försvarstal på högst 15 sekunder.
    'mission.fallback.22': 'sounds/goofy.mp3', // Utse julbordets mest underskattade rätt och ge den en ny slogan.
    'mission.fallback.23': 'sounds/goofy.mp3', // En ren har ätit tomtens önskelista. Föreslå en rolig lösning.
    'mission.fallback.24': 'sounds/goofy.mp3', // Hitta på två rader julrap. Du får prata dem helt vanligt.
    'mission.fallback.25': 'sounds/goofy.mp3', // Säg God jul som en mycket högtidlig nyhetsuppläsare.
    'mission.fallback.26': 'sounds/goofy.mp3', // Ge tomtens släde tre nya, helt onödiga funktioner.
    'mission.fallback.27': 'sounds/goofy.mp3', // Hitta på en tidningsrubrik om kvällens julfirande.
    'mission.fallback.28': 'sounds/goofy.mp3', // Nämn tre saker som skulle vara riktigt opraktiska att slå in som julklapp.
    'mission.fallback.29': 'sounds/goofy.mp3', // Välj en julig superkraft åt {other} och berätta vad den gör.
    'mission.fallback.30': 'sounds/goofy.mp3', // Börja en saga med Det var en gång en förvirrad tomte… Låt {other} lägga till nästa mening.
    'mission.secret.1': 'sounds/timer.mp3', // Få någon annan att sjunga minst en rad ur en sång utan att säga att det är ditt uppdrag.
    'mission.secret.2': 'sounds/timer.mp3', // Få någon annan att trumma en liten rytm på bordet.
    'mission.secret.3': 'sounds/timer.mp3', // Börja kackla som en höna mitt i ett samtal. Få någon att kommentera det.
    'mission.secret.4': 'sounds/timer.mp3', // Få någon annan att nynna en melodi.
    'mission.secret.5': 'sounds/timer.mp3', // Få någon annan att säga God jul med tomteröst.
    'mission.secret.6': 'sounds/timer.mp3', // Få någon annan att berätta ett skämt.
    'mission.secret.7': 'sounds/timer.mp3', // Få någon annan att härma ett djur.
    'mission.secret.8': 'sounds/timer.mp3', // Få någon annan att säga ho ho ho tre gånger.
    'mission.secret.9': 'sounds/timer.mp3', // Få någon annan att hitta på ett rim på paket.
    'mission.secret.10': 'sounds/timer.mp3', // Få någon annan att säga God jul på ett annat språk.
    'mission.secret.11': 'sounds/timer.mp3', // Få någon annan att ge en komplimang till en tredje person, eller till dig om ni bara är två.
    'mission.secret.12': 'sounds/timer.mp3', // Få någon annan att berätta vilket julgodis den gillar bäst.
    'mission.secret.13': 'sounds/timer.mp3', // Få någon annan att nämna en julfilm utan att själv säga någon filmtitel.
    'mission.secret.14': 'sounds/timer.mp3', // Få någon annan att hitta på ett namn till en av tomtens renar.
    'mission.secret.15': 'sounds/timer.mp3', // Få någon annan att räkna baklänges från fem till ett.
    'mission.secret.16': 'sounds/timer.mp3', // Få någon annan att stava sitt eget namn högt.
    'mission.secret.17': 'sounds/timer.mp3', // Få någon annan att säga samma ord tre gånger i följd.
    'mission.secret.18': 'sounds/timer.mp3', // Få någon annan att prata som en nyhetsuppläsare i en mening.
    'mission.secret.19': 'sounds/timer.mp3', // Få någon annan att berätta ett julminne.
    'mission.secret.20': 'sounds/timer.mp3', // Få någon annan att välja mellan pepparkaka och lussebulle och förklara sitt val.
    'mission.secret.21': 'sounds/timer.mp3', // Få någon annan att säga ordet snöstorm.
    'mission.secret.22': 'sounds/timer.mp3', // Få någon annan att fråga dig Vad håller du på med? genom att göra något harmlöst och knasigt.
    'mission.secret.23': 'sounds/timer.mp3', // Få någon annan att kalla dig tomten.
    'mission.secret.24': 'sounds/timer.mp3', // Säg mjau två gånger vid olika tillfällen. Få någon att reagera på det.
    'mission.secret.25': 'sounds/timer.mp3', // Få någon annan att härma en enkel rytm som du gör med fingrarna.
    'mission.secret.26': 'sounds/timer.mp3', // Få någon annan att hålla ett litet tal på minst två meningar.
    'mission.secret.27': 'sounds/timer.mp3', // Få någon annan att hitta på en helt ny jultradition.
    'mission.secret.28': 'sounds/timer.mp3', // Få någon annan att börja en mening med Det var en gång.
    'mission.secret.29': 'sounds/timer.mp3', // Få någon annan att skratta åt ett riktigt dåligt ordskämt.
    'mission.secret.30': 'sounds/timer.mp3', // Få någon annan att gissa vad du tänker på genom tre ledtrådar.
  },

  // Inställningar för det skapade tickljudet när events.wheelTick är tomt.
  tickDuration: 0.018,
  tickFrequency: 1800,
  tickResonance: 0.8,
  context: null,
  tickBuffer: null,
  tickOutput: null,
  activeSounds: new Map(),
  music: null,
  musicFile: '',
  secretMusicActive: false,
  lobbyMusicActive: false,
  lobbyMusicPosition: 0,
  pageActive: true,

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    this.activeSounds.forEach((strength, sound) => { sound.volume = this.volume * strength; });
    this.syncMusic();
  },

  setMuted(muted, takeOver = false) {
    this.muted = muted;
    if (this.tickOutput) this.tickOutput.gain.value = muted ? 0 : 1;
    if (muted) {
      this.activeSounds.forEach((_, sound) => {
        if (sound === this.music) return;
        this.stopSound(sound);
      });
    }
    this.syncMusic(takeOver);
  },

  play(eventName, { loop = false, strength = 1, startAt = 0 } = {}) {
    const file = this.events[eventName];
    if (!file || this.muted || this.volume <= 0) return null;
    try {
      const sound = new Audio(file);
      const level = Math.max(0, Math.min(1, strength));
      sound.volume = Math.max(0, Math.min(1, this.volume)) * level;
      sound.loop = loop;
      if (startAt > 0) sound.currentTime = startAt;
      this.activeSounds.set(sound, level);
      const cleanup = () => this.activeSounds.delete(sound);
      const failed = () => {
        cleanup();
        if (sound === this.music) this.stopMusic();
      };
      sound.addEventListener('ended', cleanup, { once: true });
      sound.addEventListener('error', failed, { once: true });
      const playing = sound.play();
      if (playing?.catch) playing.catch(error => {
        if (error.name !== 'AbortError' || sound !== this.music) failed();
      });
      return sound;
    } catch {
      return null;
    }
  },

  playMission(event) {
    if (typeof event === 'string') {
      const index = secretEvents.indexOf(event);
      if (index >= 0) this.play(`mission.secret.${index + 1}`, { strength: 0.4 });
      return;
    }
    for (const category of categories) {
      const index = category.events.indexOf(event);
      if (index >= 0) { this.play(`mission.${category.id}.${index + 1}`, { strength: 0.6 }); return; }
    }
    const index = fallbackEvents.indexOf(event);
    if (index >= 0) this.play(`mission.fallback.${index + 1}`, { strength: 0.7 });
  },

  syncSecretMusic(active) {
    this.secretMusicActive = active;
    this.syncMusic();
  },

  syncLobbyMusic(active) {
    this.lobbyMusicActive = active;
    this.syncMusic();
  },

  syncMusic(takeOver = false) {
    const cue = this.lobbyMusicActive ? 'lobbyMusic' : this.secretMusicActive && 'secretRoundMusic';
    const file = this.events[cue];
    if (!file || this.volume <= 0) { this.stopMusic(); return; }
    if (this.musicFile !== file) this.stopMusic();
    if (this.muted || !this.pageActive || document.hidden || document.hasFocus?.() === false) {
      this.pauseMusic();
      return;
    }
    if (!this.claimMusic(takeOver)) {
      this.pauseMusic();
      return;
    }
    if (this.music) {
      if (this.music.paused) {
        const track = this.music;
        const failed = error => {
          if (error.name !== 'AbortError' && track === this.music && track.paused) this.stopMusic();
        };
        try { track.play()?.catch(failed); } catch (error) { failed(error); }
      }
      return;
    }
    const lobby = cue === 'lobbyMusic';
    this.music = this.play(cue, { loop: true, strength: lobby ? 0.28 : 0.32, startAt: lobby ? this.lobbyMusicPosition : 0 });
    this.musicFile = this.music ? file : '';
    if (!this.music) this.releaseMusic();
  },

  claimMusic(takeOver) {
    if (!musicOwnerId) return true;
    try {
      const owner = localStorage.getItem(musicOwnerKey);
      if (owner && owner !== musicOwnerId && !takeOver) return false;
      if (owner !== musicOwnerId) localStorage.setItem(musicOwnerKey, musicOwnerId);
    } catch { /* Fokus styr uppspelningen när lagring saknas. */ }
    return true;
  },

  releaseMusic() {
    if (!musicOwnerId) return;
    try {
      if (localStorage.getItem(musicOwnerKey) === musicOwnerId) localStorage.removeItem(musicOwnerKey);
    } catch { /* Fokus styr uppspelningen när lagring saknas. */ }
  },

  pauseMusic() {
    if (this.music && !this.music.paused) this.music.pause();
    this.releaseMusic();
  },

  stopSound(sound) {
    if (!sound) return;
    sound.pause();
    sound.currentTime = 0;
    this.activeSounds.delete(sound);
  },

  stopMusic() {
    this.stopSound(this.music);
    this.music = null;
    this.musicFile = '';
    this.releaseMusic();
  },

  stopAll() {
    this.stopMusic();
    this.activeSounds.forEach((_, sound) => this.stopSound(sound));
    this.secretMusicActive = false;
    this.lobbyMusicActive = false;
  },

  async prepare() {
    if (this.events.wheelTick) return true;
    try {
      if (!this.context) this.context = new AudioContext();
      await this.context.resume();
      if (!this.tickOutput) {
        this.tickOutput = this.context.createGain();
        this.tickOutput.gain.value = this.muted ? 0 : 1;
        this.tickOutput.connect(this.context.destination);
      }
      if (!this.tickBuffer) {
        this.tickBuffer = this.context.createBuffer(1, this.context.sampleRate * this.tickDuration, this.context.sampleRate);
        const samples = this.tickBuffer.getChannelData(0);
        for (let index = 0; index < samples.length; index++) {
          samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length) ** 4;
        }
      }
      return this.context.state === 'running';
    } catch {
      return false;
    }
  },

  tick(strength = 0.35) {
    if (this.events.wheelTick) { this.play('wheelTick', { strength }); return; }
    if (this.muted || this.context?.state !== 'running' || !this.tickBuffer || this.volume <= 0) return;
    const source = this.context.createBufferSource();
    const volume = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    source.buffer = this.tickBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = this.tickFrequency;
    filter.Q.value = this.tickResonance;
    volume.gain.value = strength * Math.max(0, Math.min(1, this.volume));
    source.connect(filter).connect(volume).connect(this.tickOutput);
    source.start(this.context.currentTime + 0.005);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      volume.disconnect();
    };
  },
};

const musicOwnerKey = 'julhjulet.music-owner';
const musicOwnerId = globalThis.crypto?.randomUUID?.();
const soundPreferenceKey = 'julhjulet.sound-off';
const soundToggle = document.querySelector('#sound-toggle');

function applySoundPreference(muted, takeOver = false) {
  AudioManager.setMuted(muted, takeOver);
  soundToggle.setAttribute('aria-checked', String(!muted));
}

try { applySoundPreference(localStorage.getItem(soundPreferenceKey) === '1'); } catch { /* Ljudet fungerar utan lagring. */ }
soundToggle.addEventListener('click', () => {
  const muted = !AudioManager.muted;
  applySoundPreference(muted, true);
  try { localStorage.setItem(soundPreferenceKey, muted ? '1' : '0'); } catch { /* Ljudet fungerar utan lagring. */ }
});
document.addEventListener('click', event => {
  if (!AudioManager.music || AudioManager.music.paused) AudioManager.syncMusic(true);
  if (event.target.closest?.('button')) AudioManager.play('buttonClick', { strength: 0.55 });
});
document.addEventListener('invalid', event => {
  if (!event.target.validity.customError) AudioManager.play('invalidInput');
}, true);
document.addEventListener('visibilitychange', () => AudioManager.syncMusic());
window.addEventListener('blur', () => AudioManager.pauseMusic());
window.addEventListener('focus', () => AudioManager.syncMusic(true));
window.addEventListener('storage', event => {
  if (event.key === soundPreferenceKey) applySoundPreference(event.newValue === '1');
  if (event.key === musicOwnerKey && event.newValue && event.newValue !== musicOwnerId) {
    try {
      if (localStorage.getItem(musicOwnerKey) !== musicOwnerId) AudioManager.pauseMusic();
    } catch { /* Fokus styr uppspelningen när lagring saknas. */ }
  }
});
window.addEventListener('pagehide', () => {
  AudioManager.pageActive = false;
  AudioManager.pauseMusic();
});
window.addEventListener('pageshow', () => {
  AudioManager.pageActive = true;
  AudioManager.syncMusic(true);
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('close', () => AudioManager.play('modalClose'));
});
