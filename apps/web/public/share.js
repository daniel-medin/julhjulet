{
  const maxShareLength = 48_000;
  const sharedPage = document.querySelector('#shared-game');

  if (sharedPage) {
    const heading = document.querySelector('#shared-title');
    const intro = document.querySelector('#shared-intro');
    const list = document.querySelector('#shared-rows');
    function renderSharedPage() {
      list.replaceChildren();
      let data;
      try {
        const code = location.hash.slice(1);
        if (code.length > maxShareLength || !/^[A-Za-z0-9_-]+$/.test(code)) throw new Error();
        const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
        data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
        if (!data || !['results', 'wrapped'].includes(data.type) || typeof data.intro !== 'string'
          || !Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000
          || !data.rows.every(row => Array.isArray(row) && row.length === 2 && row.every(value => typeof value === 'string'))) {
          throw new Error();
        }
      } catch {
        document.title = heading.textContent = 'Delat från Julhjulet';
        intro.textContent = 'Delningslänken är ofullständig eller ogiltig.';
        return;
      }
      const title = data.type === 'wrapped' ? 'Julhjulet Wrapped' : 'Julhjulets paketliga';
      document.title = heading.textContent = title;
      intro.textContent = data.intro;
      for (const [label, value] of data.rows) {
        const row = document.createElement('div');
        row.className = 'standing-row';
        const description = document.createElement('span');
        const result = document.createElement('span');
        description.textContent = label;
        result.textContent = value;
        row.append(description, result);
        list.append(row);
      }
    }
    window.addEventListener('hashchange', renderSharedPage);
    renderSharedPage();
  } else {
    const dialog = document.querySelector('#share-dialog');
    const linkInput = document.querySelector('#share-url');
    const options = document.querySelector('#share-options');
    const status = document.querySelector('#share-status');
    const native = document.querySelector('#share-native');
    let shareData;

    function openShare(type) {
      const wrapped = type === 'wrapped';
      const title = wrapped ? 'Julhjulet Wrapped' : 'Julhjulets resultat';
      const intro = wrapped && game.stats.sinceSpin
        ? `Statistiken började räknas efter spelsnurr ${game.stats.sinceSpin}.`
        : `${game.players.length} spelare · ${game.spinsPlayed} spelsnurr`;
      const rows = wrapped
        ? buildWrapped(game).map(award => [
          `${award.icon} ${award.title}`,
          award.winners.length
            ? `${award.winners.join(', ')} · ${Number(award.value.toFixed(1)).toLocaleString('sv')} ${award.unit}`
            : 'Ingen den här gången',
        ])
        : summarizeGame(game).ranking.map(entry => [`${entry.rank}. ${entry.name}`, `${entry.count} paket`]);
      const bytes = new TextEncoder().encode(JSON.stringify({ type, intro, rows }));
      const code = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
        .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
      const url = new URL('share.html', document.documentElement.dataset.shareBase || location.href);
      url.hash = code;
      shareData = { title, text: title, url: url.href };
      document.querySelector('#share-title').textContent = wrapped ? 'Dela Wrapped' : 'Dela resultatet';
      options.hidden = code.length > maxShareLength || rows.length > 1000;
      status.textContent = options.hidden ? 'Resultatet är för stort för en delningslänk.' : '';
      if (!options.hidden) {
        linkInput.value = url.href;
        native.hidden = typeof navigator.share !== 'function';
        document.querySelector('#share-whatsapp').href = `https://wa.me/?${new URLSearchParams({ text: `${title}\n${url.href}` })}`;
        document.querySelector('#share-x').href = `https://x.com/intent/tweet?${new URLSearchParams({ text: title, url: url.href })}`;
      }
      dialog.showModal();
    }

    document.querySelector('#share-results').addEventListener('click', () => openShare('results'));
    document.querySelector('#share-wrapped').addEventListener('click', () => openShare('wrapped'));
    document.querySelector('#share-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(linkInput.value);
        status.textContent = 'Länken är kopierad.';
      } catch {
        linkInput.focus();
        linkInput.select();
        status.textContent = 'Kopiera den markerade länken.';
      }
    });
    native.addEventListener('click', async () => {
      try { await navigator.share(shareData); }
      catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Använd Kopiera länk för att dela från den här enheten.';
      }
    });
  }
}
