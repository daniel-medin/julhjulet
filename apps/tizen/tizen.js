{
  document.documentElement.dataset.tv = 'tizen';
  document.documentElement.dataset.shareBase = 'https://daniel-medin.github.io/julhjulet/';

  if (RoomManager.code && !AudioManager.muted && !AudioManager.events.wheelTick) {
    requestIdleCallback(() => {
      if (AudioManager.muted || AudioManager.context) return;
      // Skapa ljudmotorn före första snurret. Den återupptas vid knapptrycket.
      try { AudioManager.context = new AudioContext(); } catch { /* Spelet fungerar utan hjulknäpp. */ }
    });
  }

  document.addEventListener('keydown', event => {
    if (event.keyCode !== 10009 || event.defaultPrevented) return;
    event.preventDefault();
    if (event.repeat) return;

    const active = document.activeElement;
    if (active.matches('input:not([readonly], [type="range"], [type="checkbox"]), textarea')) {
      active.blur();
      return;
    }
    const dialog = active.closest('dialog:modal') ?? [...document.querySelectorAll('dialog:modal')].at(-1);
    if (dialog) {
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
    } else if (headerMenuOpen) {
      setHeaderMenu(false);
      headerMenuToggle.focus();
    } else if (!document.querySelector('#wrapped-screen').hidden) {
      document.querySelector('#wrapped-results').click();
    } else if (!document.querySelector('#setup-screen').hidden) {
      const panel = document.querySelector(`#setup-${setupPanels[setupDraft.step]}`);
      (panel.querySelector('[id$="-back"]') ?? document.querySelector('#setup-cancel')).click();
    } else {
      saveSession();
      window.tizen?.application.getCurrentApplication().exit();
    }
  });
}
