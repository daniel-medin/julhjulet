{
  const directions = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  const controlSelector = 'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex="0"]';
  const scrollSelector = '#wrapped-scroll, .dialog-scroll, #end-middle';
  const root = document.documentElement;
  const markerToggle = document.querySelector('#marker-toggle');
  const markerPreference = 'julhjulet.remote-marker';

  function setMarker(enabled) {
    root.dataset.remoteMarker = enabled ? 'on' : 'off';
    markerToggle?.setAttribute('aria-checked', String(enabled));
  }

  const defaultMarker = root.dataset.tv === 'tizen';
  setMarker(defaultMarker);
  try {
    const preference = localStorage.getItem(markerPreference);
    if (preference !== null) setMarker(preference === 'on');
  } catch { /* Markören fungerar utan lagring. */ }
  markerToggle?.addEventListener('click', () => {
    const enabled = root.dataset.remoteMarker !== 'on';
    setMarker(enabled);
    try { localStorage.setItem(markerPreference, enabled ? 'on' : 'off'); } catch { /* Markören fungerar utan lagring. */ }
  });
  document.addEventListener('pointerdown', () => { delete root.dataset.remoteNavigation; }, { passive: true });

  function navigationScope() {
    const menuToggle = document.querySelector('#header-menu-toggle[aria-expanded="true"]');
    return document.activeElement.closest('dialog:modal')
      ?? [...document.querySelectorAll('dialog:modal')].at(-1)
      ?? (menuToggle?.getClientRects().length ? document.querySelector('#room-header') : document);
  }

  function nextInDirection(current, controls, [x, y]) {
    const origin = current.getBoundingClientRect();
    let best;
    let bestScore = Infinity;
    for (const control of controls) {
      if (control === current) continue;
      const box = control.getBoundingClientRect();
      const dx = (box.left + box.right - origin.left - origin.right) / 2;
      const dy = (box.top + box.bottom - origin.top - origin.bottom) / 2;
      const forward = x * dx + y * dy;
      if (forward <= 1) continue;
      const sideways = Math.abs(x * dy + y * dx);
      const gap = x ? Math.max(0, box.top - origin.bottom, origin.top - box.bottom)
        : Math.max(0, box.left - origin.right, origin.left - box.right);
      const score = forward + 2.5 * gap + 0.2 * sideways;
      if (score < bestScore) {
        best = control;
        bestScore = score;
      }
    }
    const index = controls.indexOf(current);
    return best ?? controls[(index + x + y + controls.length) % controls.length];
  }

  function scrollInDirection(control, [x, y]) {
    if (!control.matches(scrollSelector)) return false;
    if (control.id === 'wrapped-scroll' && y) {
      const { top, bottom } = control.getBoundingClientRect();
      if (y < 0 ? top < 0 : bottom > innerHeight + 1) {
        window.scrollBy(0, y * Math.round(innerHeight * 0.6));
        return true;
      }
    }
    const moveX = x < 0 ? control.scrollLeft > 0
      : x > 0 && control.scrollLeft + control.clientWidth < control.scrollWidth - 1;
    const moveY = y < 0 ? control.scrollTop > 0
      : y > 0 && control.scrollTop + control.clientHeight < control.scrollHeight - 1;
    if (!moveX && !moveY) return false;
    control.scrollBy(moveX ? x * 64 : 0, moveY ? y * 64 : 0);
    return true;
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      delete root.dataset.remoteNavigation;
      return;
    }
    const key = event.key && event.key !== 'Unidentified' ? event.key
      : { 13: 'Enter', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' }[event.keyCode];
    const direction = directions[key];
    const confirm = key === ' ' || key === 'Enter' || key === 'Select';
    if ((!direction && !confirm) || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const current = document.activeElement;
    const scope = navigationScope();
    const controls = [...scope.querySelectorAll(controlSelector)].filter(control =>
      control.tabIndex >= 0 && !control.matches(':disabled') && control.getClientRects().length);
    if (!controls.length) return;
    if (!controls.includes(current)) {
      event.preventDefault();
      if (direction) root.dataset.remoteNavigation = 'true';
      (controls.find(control => control.hasAttribute('data-remote-start')) ?? controls[0]).focus();
      return;
    }

    const range = current.matches('input[type="range"]');
    const checkbox = current.matches('input[type="checkbox"]');
    const choice = current.matches('select');
    const text = current.matches('input:not([type="range"], [type="checkbox"], [readonly]), textarea, [contenteditable="true"]');
    if (text && (confirm || direction[0] || !current.matches('input'))) return;
    if ((range && direction?.[0]) || (choice && direction?.[1])) return;

    if (confirm) {
      if (!checkbox && !current.matches('button, a[href], #event-choice')) return;
      event.preventDefault();
      if (!event.repeat) {
        const action = choice ? document.querySelector('#next') : current;
        if (!action.hidden) action.click();
      }
      return;
    }
    event.preventDefault();
    if (!scrollInDirection(current, direction)) {
      root.dataset.remoteNavigation = 'true';
      nextInDirection(current, controls, direction).focus();
    }
  });
}
