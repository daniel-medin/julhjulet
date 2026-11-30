// Rummen finns bara på den här enheten och i den här webbläsarprofilen.
const RoomManager = {
  enabled: Boolean(window.location),
  catalogKey: 'julhjulet.rooms.v1',
  legacyKey: GameStorage.key,
  code: null,
  error: '',

  sessionKey(code) { return `julhjulet.room.${code}.session.v1`; },

  catalog() {
    const raw = localStorage.getItem(this.catalogKey);
    if (!raw) return { version: 1, rooms: [] };
    const catalog = JSON.parse(raw);
    if (catalog?.version !== 1 || !Array.isArray(catalog.rooms)
      || !catalog.rooms.every(room => room && /^[A-Za-z0-9]{6}$/.test(room.code) && Number.isSafeInteger(room.createdAt))
      || new Set(catalog.rooms.map(room => room.code)).size !== catalog.rooms.length) throw new Error('Rumslistan kunde inte läsas. Den sparade informationen finns kvar.');
    return catalog;
  },

  randomCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    // Avvisa överskjutande bytevärden för jämn fördelning mellan tecknen.
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      while (code.length < 6) {
        const bytes = crypto.getRandomValues(new Uint8Array(12));
        for (const value of bytes) {
          if (value < 256 - 256 % alphabet.length) code += alphabet[value % alphabet.length];
          if (code.length === 6) break;
        }
      }
      if (/[A-Z]/.test(code) && /[a-z]/.test(code) && /[0-9]/.test(code)) return code;
    }
    throw new Error('Kunde inte skapa en rumskod. Försök igen.');
  },

  create(session = null) {
    const catalog = this.catalog();
    let code;
    for (let attempt = 0; attempt < 100; attempt++) {
      const candidate = this.randomCode();
      if (!catalog.rooms.some(room => room.code === candidate) && localStorage.getItem(this.sessionKey(candidate)) === null) {
        code = candidate;
        break;
      }
    }
    if (!code) throw new Error('Kunde inte hitta en ledig rumskod. Försök igen.');
    if (session) localStorage.setItem(this.sessionKey(code), JSON.stringify(session));
    catalog.rooms.push({ code, createdAt: Date.now() });
    localStorage.setItem(this.catalogKey, JSON.stringify(catalog));
    return code;
  },

  enter(raw) {
    const code = raw.trim();
    if (!/^[A-Za-z0-9]{6}$/.test(code)) throw new Error('Ange exakt sex bokstäver och siffror. Stora och små bokstäver måste stämma.');
    if (!this.catalog().rooms.some(room => room.code === code)) throw new Error('Rummet hittades inte i den här webbläsaren. Kontrollera koden, även stora och små bokstäver.');
    window.location.hash = `room=${code}`;
    window.location.reload();
  },
};

if (RoomManager.enabled) {
  try {
    const hash = window.location.hash;
    if (hash) {
      const code = hash.match(/^#room=([A-Za-z0-9]{6})$/)?.[1];
      if (code && RoomManager.catalog().rooms.some(room => room.code === code)) {
        RoomManager.code = code;
        GameStorage.key = RoomManager.sessionKey(code);
      } else RoomManager.error = 'Rumskoden i adressen hittades inte i den här webbläsaren.';
    }
  } catch {
    RoomManager.error = 'Rummen kunde inte läsas. Kontrollera att webbläsaren tillåter lokal lagring.';
  }
}

function roomError(error) {
  document.querySelector('#room-error').textContent = error.name === 'Error' ? error.message : 'Rummet kunde inte läsas eller sparas. Kontrollera webbläsarens lagring och försök igen.';
  AudioManager.play('invalidInput');
}

function showCreatedRoom(code) {
  document.querySelector('#created-room').hidden = false;
  document.querySelector('#created-room-code').textContent = code;
  document.querySelector('#room-error').textContent = '';
  document.querySelector('#room-code').value = '';
  document.querySelector('#room-code').focus();
  AudioManager.play('roomCreated');
}

function showRoomLanding() {
  for (const id of ['play-screen', 'setup-screen', 'end-screen', 'wrapped-screen']) document.querySelector(`#${id}`).hidden = true;
  document.querySelector('#room-screen').hidden = false;
  document.querySelector('#room-error').textContent = RoomManager.error;
  document.querySelector('#recover-legacy').hidden = !savedSession;
  document.querySelector('#created-room').hidden = true;
  document.querySelector('#room-title').focus();
}

function leaveRoom() {
  saveSession();
  window.location.hash = '';
  window.location.reload();
}

document.querySelector('#create-room').addEventListener('click', () => {
  try { showCreatedRoom(RoomManager.create()); } catch (error) { roomError(error); }
});
document.querySelector('#join-room').addEventListener('submit', event => {
  event.preventDefault();
  try {
    RoomManager.enter(document.querySelector('#room-code').value);
    AudioManager.play('roomJoined');
  } catch (error) { roomError(error); }
});
document.querySelector('#recover-legacy').addEventListener('click', () => {
  if (!savedSession) return;
  try { showCreatedRoom(RoomManager.create(savedSession)); } catch (error) { roomError(error); }
});
document.querySelector('#leave-room').addEventListener('click', leaveRoom);
document.querySelector('#room-badge').addEventListener('click', () => openSettings());
