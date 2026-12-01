const AudioManager = {
  // Huvudvolym: 0 = tyst, 0.5 = halv volym, 1 = full volym.
  volume: 1,

  // Ange relativa ljudsökvägar. Tom sträng spelar inget ljud (wheelTick har ett skapat standardljud).
  events: {
    buttonClick: '',
    modalOpen: '',
    modalClose: '',
    newPlayer: '',
    playerRemoved: '',
    playerOrderChanged: '',
    playersSaved: '',
    packagesInitialized: '',
    invalidInput: '',
    nextPlayer: '',
    skippedTurn: '',
    spinStart: '',
    wheelTick: '',
    stopNeutral: '',
    stopGood: '',
    stopBad: '',
    stopSecret: '',
    missionReady: '',
    fallbackMission: '',
    eventConfirmed: '',
    packagesChanged: '',
    seatsChanged: '',
    secretCountdown: '',
    secretCountdownTick: '',
    secretReveal: '',
    secretAccepted: '',
    secretAlreadyActive: '',
    secretRoundMusic: '', // Spelas i loop så länge något hemligt uppdrag är aktivt.
    secretAssessment: '',
    secretSuccess: '',
    secretFailure: '',
    rewardStart: '',
    rewardSpin: '',
    rewardStop: '',
    rewardUnavailable: '',
    packageTransfer: '',
    gameResumed: '',
    gameRestored: '',
    gameReset: '',
    manualSkip: '',
    spinLimitChanged: '',
    gameEnded: '',
    newGameSetup: '',
    setupStep: '',
    newGameStarted: '',
    wrappedPage: '',
    roomCreated: '',
    roomJoined: '',
    consolationAwarded: '',
    finalOpening: '',
    finalOpeningConfirmed: '',
    'mission.neutral.1': '', // Skicka ett valfritt paket åt höger.
    'mission.neutral.2': '', // Skicka ett valfritt paket åt vänster.
    'mission.neutral.3': '', // Alla skickar ett paket åt höger samtidigt.
    'mission.neutral.4': '', // Alla skickar ett paket åt vänster samtidigt.
    'mission.neutral.5': '', // Byt ett paket med personen till höger.
    'mission.neutral.6': '', // Byt ett paket med personen till vänster.
    'mission.neutral.7': '', // Byt ett valfritt paket med {other}.
    'mission.neutral.8': '', // Ta ett paket från mitten.
    'mission.neutral.9': '', // Öppna ett paket om du har något inslaget.
    'mission.neutral.10': '', // Personen till höger öppnar ett paket om den har något inslaget.
    'mission.neutral.11': '', // Personen till vänster öppnar ett paket om den har något inslaget.
    'mission.neutral.12': '', // {other} öppnar ett paket om den har något inslaget.
    'mission.neutral.13': '', // Alla som har något inslaget paket öppnar varsitt.
    'mission.neutral.14': '', // Byt alla dina paket med {other}.
    'mission.neutral.15': '', // Byt plats med personen till höger. Lämna paketen på platserna!
    'mission.neutral.16': '', // Byt plats med personen till vänster. Lämna paketen på platserna!
    'mission.neutral.17': '', // Byt plats med {other}. Lämna paketen på platserna!
    'mission.neutral.18': '', // Välj två andra spelare som byter varsitt paket.
    'mission.neutral.19': '', // Skicka ett paket två platser åt höger.
    'mission.neutral.20': '', // Skicka ett paket två platser åt vänster.
    'mission.neutral.21': '', // Alla skickar ett paket två platser åt höger samtidigt.
    'mission.neutral.22': '', // Alla skickar ett paket två platser åt vänster samtidigt.
    'mission.neutral.23': '', // Du och {other} öppnar varsitt paket om ni har något inslaget.
    'mission.neutral.24': '', // Välj någon som får öppna ett paket, om den har något inslaget.
    'mission.neutral.25': '', // Byt ditt största paket mot det minsta hos {other}.
    'mission.neutral.26': '', // Byt ditt minsta paket mot det största hos {other}.
    'mission.neutral.27': '', // Alla lägger ett paket i mitten. Dela ut dessa medurs, med början hos dig.
    'mission.neutral.28': '', // De två spelarna till höger om dig hoppas över. Sedan går turen vidare.
    'mission.neutral.29': '', // {other} tar nästa snurr. Sedan fortsätter turen därifrån.
    'mission.neutral.30': '', // En gång till! Du får snurra igen.
    'mission.good.1': '', // Ta ett paket från mitten.
    'mission.good.2': '', // Ta två paket från mitten.
    'mission.good.3': '', // Ta ett paket från mitten. Öppna det om det är inslaget.
    'mission.good.4': '', // Ta ett paket från personen till höger.
    'mission.good.5': '', // Ta ett paket från personen till vänster.
    'mission.good.6': '', // Ta ett valfritt paket från {other}.
    'mission.good.7': '', // Ta ett paket från valfri annan spelare.
    'mission.good.8': '', // Välj någon som ger dig två paket.
    'mission.good.9': '', // Ta det största paketet i mitten.
    'mission.good.10': '', // Ta det minsta paketet i mitten.
    'mission.good.11': '', // Byt plats med personen till höger. Lämna paketen på platserna!
    'mission.good.12': '', // Byt plats med personen till vänster. Lämna paketen på platserna!
    'mission.good.13': '', // Öppna upp till två av dina paket, om de är inslagna.
    'mission.good.14': '', // Öppna alla dina paket som fortfarande är inslagna.
    'mission.good.15': '', // Byt ett av dina paket mot ett valfritt paket hos någon annan.
    'mission.good.16': '', // Byt ditt minsta paket mot ett valfritt paket hos {other}.
    'mission.good.17': '', // Välj om du vill byta alla dina paket med {other} eller behålla dina.
    'mission.good.18': '', // Ta ett paket från den andra spelare som har flest paket. Vid lika väljer du.
    'mission.good.19': '', // Ta ett paket från höger. Öppna det om det är inslaget.
    'mission.good.20': '', // Ta ett paket från vänster. Öppna det om det är inslaget.
    'mission.good.21': '', // Personen till höger ger dig ett paket som den själv väljer.
    'mission.good.22': '', // Personen till vänster ger dig ett paket som den själv väljer.
    'mission.good.23': '', // {other} ger dig ett paket som den själv väljer.
    'mission.good.24': '', // Ta ett paket från mitten och ge också ett därifrån till någon annan.
    'mission.good.25': '', // Ta ett paket från mitten och öppna ett eget paket om du har något inslaget.
    'mission.good.26': '', // Ta ett paket var från personen till höger och vänster.
    'mission.good.27': '', // Välj två andra spelare som ger dig varsitt paket.
    'mission.good.28': '', // Ta ett paket från mitten. Sedan får du snurra igen!
    'mission.good.29': '', // Öppna ett paket om du har något inslaget. Sedan får du snurra igen!
    'mission.good.30': '', // Byt plats med {other}. Lämna paketen på platserna!
    'mission.bad.1': '', // Ge ett paket till personen till höger.
    'mission.bad.2': '', // Ge ett paket till personen till vänster.
    'mission.bad.3': '', // Ge ett valfritt paket till {other}.
    'mission.bad.4': '', // Lägg tillbaka ett paket i mitten.
    'mission.bad.5': '', // Lägg tillbaka två paket i mitten.
    'mission.bad.6': '', // Ge ett paket var till personen till höger och vänster.
    'mission.bad.7': '', // Ge ditt största paket till {other}.
    'mission.bad.8': '', // Ge ditt minsta paket till {other}.
    'mission.bad.9': '', // Stå över din nästa tur.
    'mission.bad.10': '', // Ge ett paket till personen till höger och stå över din nästa tur.
    'mission.bad.11': '', // Stå över din nästa tur och önska nästa spelare lycka till.
    'mission.bad.12': '', // Ge två paket till personen till höger.
    'mission.bad.13': '', // Ge två paket till personen till vänster.
    'mission.bad.14': '', // Ge upp till tre paket till {other}.
    'mission.bad.15': '', // Lägg ditt största paket i mitten.
    'mission.bad.16': '', // Lägg ditt minsta paket i mitten.
    'mission.bad.17': '', // Ge alla dina paket till {other}.
    'mission.bad.18': '', // Ge hälften av dina paket till {other}, avrundat uppåt.
    'mission.bad.19': '', // Ge bort alla dina paket, ett i taget medurs, med början till höger.
    'mission.bad.20': '', // Lägg tillbaka alla dina paket i mitten.
    'mission.bad.21': '', // De två spelarna efter dig får ta varsitt paket, i turordning.
    'mission.bad.22': '', // Ge ett paket till spelaren med minst antal paket, utöver dig. Vid lika väljer du.
    'mission.bad.23': '', // {other} väljer ett av dina paket som ska läggas i mitten.
    'mission.bad.24': '', // Öppna ett paket om det är inslaget. Ge det sedan till {other}.
    'mission.bad.25': '', // Öppna ett paket om det är inslaget. Lägg det sedan i mitten.
    'mission.bad.26': '', // Ge två valfria paket till {other}.
    'mission.bad.27': '', // Personen till höger väljer om ni ska byta alla era paket.
    'mission.bad.28': '', // Personen till vänster väljer om ni ska byta alla era paket.
    'mission.bad.29': '', // Alla andra får i turordning ta ett paket från dig, med början till höger, så länge du har några kvar.
    'mission.bad.30': '', // Ge ett paket till {other}. Sedan fortsätter turen som vanligt.
    'mission.fallback.1': '', // Bjud {other} på en godisbit om det finns någon inom räckhåll. Annars får personen en påhittad godissort uppkallad efter sig!
    'mission.fallback.2': '', // Berätta en kort, rolig historia – sann eller påhittad.
    'mission.fallback.3': '', // Dra ditt sämsta julskämt. Ju torrare, desto bättre!
    'mission.fallback.4': '', // Hitta på ett tomtenamn åt {other} och förklara varför det passar.
    'mission.fallback.5': '', // Hitta på ett kort julrim till {other}. Det behöver inte vara ett bra rim!
    'mission.fallback.6': '', // Gör ett julrim på två rader som innehåller ordet paket.
    'mission.fallback.7': '', // Gör en reklam för pepparkakor på högst 20 sekunder.
    'mission.fallback.8': '', // Hitta på titeln på en julfilm och berätta handlingen i en mening.
    'mission.fallback.9': '', // Fortsätt meningen: Tomten glömde sin mössa och fick istället använda…
    'mission.fallback.10': '', // Beskriv en julklapp med tre ledtrådar. Låt de andra gissa vad det är.
    'mission.fallback.11': '', // Ge tomtens nya ren ett namn och en riktigt onödig specialförmåga.
    'mission.fallback.12': '', // Önska {other} god jul som om du vore en kunglighet.
    'mission.fallback.13': '', // Spela in tomtens telefonsvarare – med rösten, utan telefon.
    'mission.fallback.14': '', // Ge tomtens mest osannolika ursäkt till att julklapparna är sena.
    'mission.fallback.15': '', // Presentera {other} som årets julvärd med en pampig mening.
    'mission.fallback.16': '', // Ge en kort väderrapport från Nordpolen. Vädret får vara helt orimligt.
    'mission.fallback.17': '', // Hitta på en julmeny med tre rätter som ingen har hört talas om.
    'mission.fallback.18': '', // Om en pepparkaka hade en superkraft, vilken skulle det vara?
    'mission.fallback.19': '', // Föreslå en ny, knasig jultradition som man kan göra sittande.
    'mission.fallback.20': '', // Berätta ett kort julminne, sant eller påhittat. Låt de andra gissa vilket.
    'mission.fallback.21': '', // Välj pepparkaka eller lussebulle och håll ett försvarstal på högst 15 sekunder.
    'mission.fallback.22': '', // Utse julbordets mest underskattade rätt och ge den en ny slogan.
    'mission.fallback.23': '', // En ren har ätit tomtens önskelista. Föreslå en rolig lösning.
    'mission.fallback.24': '', // Hitta på två rader julrap. Du får prata dem helt vanligt.
    'mission.fallback.25': '', // Säg God jul som en mycket högtidlig nyhetsuppläsare.
    'mission.fallback.26': '', // Ge tomtens släde tre nya, helt onödiga funktioner.
    'mission.fallback.27': '', // Hitta på en tidningsrubrik om kvällens julfirande.
    'mission.fallback.28': '', // Nämn tre saker som skulle vara riktigt opraktiska att slå in som julklapp.
    'mission.fallback.29': '', // Välj en julig superkraft åt {other} och berätta vad den gör.
    'mission.fallback.30': '', // Börja en saga med Det var en gång en förvirrad tomte… Låt {other} lägga till nästa mening.
    'mission.secret.1': '', // Få någon annan att sjunga minst en rad ur en sång utan att säga att det är ditt uppdrag.
    'mission.secret.2': '', // Få någon annan att trumma en liten rytm på bordet.
    'mission.secret.3': '', // Börja kackla som en höna mitt i ett samtal. Få någon att kommentera det.
    'mission.secret.4': '', // Få någon annan att nynna en melodi.
    'mission.secret.5': '', // Få någon annan att säga God jul med tomteröst.
    'mission.secret.6': '', // Få någon annan att berätta ett skämt.
    'mission.secret.7': '', // Få någon annan att härma ett djur.
    'mission.secret.8': '', // Få någon annan att säga ho ho ho tre gånger.
    'mission.secret.9': '', // Få någon annan att hitta på ett rim på paket.
    'mission.secret.10': '', // Få någon annan att säga God jul på ett annat språk.
    'mission.secret.11': '', // Få någon annan att ge en komplimang till en tredje person, eller till dig om ni bara är två.
    'mission.secret.12': '', // Få någon annan att berätta vilket julgodis den gillar bäst.
    'mission.secret.13': '', // Få någon annan att nämna en julfilm utan att själv säga någon filmtitel.
    'mission.secret.14': '', // Få någon annan att hitta på ett namn till en av tomtens renar.
    'mission.secret.15': '', // Få någon annan att räkna baklänges från fem till ett.
    'mission.secret.16': '', // Få någon annan att stava sitt eget namn högt.
    'mission.secret.17': '', // Få någon annan att säga samma ord tre gånger i följd.
    'mission.secret.18': '', // Få någon annan att prata som en nyhetsuppläsare i en mening.
    'mission.secret.19': '', // Få någon annan att berätta ett julminne.
    'mission.secret.20': '', // Få någon annan att välja mellan pepparkaka och lussebulle och förklara sitt val.
    'mission.secret.21': '', // Få någon annan att säga ordet snöstorm.
    'mission.secret.22': '', // Få någon annan att fråga dig Vad håller du på med? genom att göra något harmlöst och knasigt.
    'mission.secret.23': '', // Få någon annan att kalla dig tomten.
    'mission.secret.24': '', // Säg mjau två gånger vid olika tillfällen. Få någon att reagera på det.
    'mission.secret.25': '', // Få någon annan att härma en enkel rytm som du gör med fingrarna.
    'mission.secret.26': '', // Få någon annan att hålla ett litet tal på minst två meningar.
    'mission.secret.27': '', // Få någon annan att hitta på en helt ny jultradition.
    'mission.secret.28': '', // Få någon annan att börja en mening med Det var en gång.
    'mission.secret.29': '', // Få någon annan att skratta åt ett riktigt dåligt ordskämt.
    'mission.secret.30': '', // Få någon annan att gissa vad du tänker på genom tre ledtrådar.
  },

  // Inställningar för det skapade tickljudet när events.wheelTick är tomt.
  tickDuration: 0.018,
  tickFrequency: 1800,
  tickResonance: 0.8,
  context: null,
  tickBuffer: null,
  activeSounds: new Map(),
  music: null,
  musicFile: '',
  secretMusicActive: false,

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    this.activeSounds.forEach((strength, sound) => { sound.volume = this.volume * strength; });
    this.syncSecretMusic(this.secretMusicActive);
  },

  play(eventName, { loop = false, strength = 1 } = {}) {
    const file = this.events[eventName];
    if (!file || this.volume <= 0) return null;
    try {
      const sound = new Audio(file);
      const level = Math.max(0, Math.min(1, strength));
      sound.volume = Math.max(0, Math.min(1, this.volume)) * level;
      sound.loop = loop;
      this.activeSounds.set(sound, level);
      const cleanup = () => this.activeSounds.delete(sound);
      sound.addEventListener('ended', cleanup, { once: true });
      sound.addEventListener('error', cleanup, { once: true });
      const playing = sound.play();
      if (playing?.catch) playing.catch(cleanup);
      return sound;
    } catch {
      return null;
    }
  },

  playMission(event) {
    if (typeof event === 'string') {
      const index = secretEvents.indexOf(event);
      if (index >= 0) this.play(`mission.secret.${index + 1}`);
      return;
    }
    for (const category of categories) {
      const index = category.events.indexOf(event);
      if (index >= 0) { this.play(`mission.${category.id}.${index + 1}`); return; }
    }
    const index = fallbackEvents.indexOf(event);
    if (index >= 0) this.play(`mission.fallback.${index + 1}`);
  },

  syncSecretMusic(active) {
    this.secretMusicActive = active;
    const file = this.events.secretRoundMusic;
    if (!active || !file || this.volume <= 0) { this.stopMusic(); return; }
    if (this.music && this.musicFile === file) {
      if (this.music.paused) {
        try { this.music.play()?.catch(() => {}); } catch { /* Ljudfel får inte stoppa spelet. */ }
      }
      return;
    }
    this.stopMusic();
    this.music = this.play('secretRoundMusic', { loop: true });
    this.musicFile = this.music ? file : '';
  },

  stopMusic() {
    if (this.music) {
      this.music.pause();
      this.music.currentTime = 0;
      this.activeSounds.delete(this.music);
    }
    this.music = null;
    this.musicFile = '';
  },

  stopAll() {
    this.stopMusic();
    this.activeSounds.forEach((_, sound) => { sound.pause(); sound.currentTime = 0; });
    this.activeSounds.clear();
    this.secretMusicActive = false;
  },

  async prepare() {
    if (this.events.wheelTick) return true;
    try {
      if (!this.context) this.context = new AudioContext();
      await this.context.resume();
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
    if (this.context?.state !== 'running' || !this.tickBuffer || this.volume <= 0) return;
    const source = this.context.createBufferSource();
    const volume = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    source.buffer = this.tickBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = this.tickFrequency;
    filter.Q.value = this.tickResonance;
    volume.gain.value = strength * Math.max(0, Math.min(1, this.volume));
    source.connect(filter).connect(volume).connect(this.context.destination);
    source.start(this.context.currentTime + 0.005);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      volume.disconnect();
    };
  },
};

document.addEventListener('click', event => {
  if (event.target.closest?.('button')) AudioManager.play('buttonClick');
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('close', () => AudioManager.play('modalClose'));
});
