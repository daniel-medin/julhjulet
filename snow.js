{
  const layer = document.querySelector('#snow-layer');
  const drift = document.querySelector('#snow-drift');
  const toggle = document.querySelector('#snow-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let preference;
  try { preference = localStorage.getItem('julhjulet.snow'); } catch { /* Snön fungerar utan lagring. */ }

  snowStorm.targetElement = layer;
  snowStorm.flakesMaxActive = 96;
  snowStorm.useTwinkleEffect = true;
  snowStorm.excludeMobile = false;
  snowStorm.freezeOnBlur = false;

  const flakesPerDrift = 240;
  let landedFlakes = 0;
  function resetDrift() {
    landedFlakes = 0;
    drift.removeAttribute('style');
    drift.classList.remove('melting');
  }
  drift.addEventListener('animationend', resetDrift);
  snowStorm.onFlakeLanded = () => {
    if (landedFlakes >= flakesPerDrift) return;
    landedFlakes++;
    drift.style.setProperty('--snow-depth', landedFlakes / flakesPerDrift);
    if (landedFlakes === flakesPerDrift) drift.classList.add('melting');
  };

  function syncSnow() {
    const enabled = preference == null ? !motion.matches : preference === 'on';
    layer.hidden = !enabled;
    toggle.setAttribute('aria-checked', String(enabled));
    if (!enabled) {
      resetDrift();
      if (snowStorm.flakes.length) snowStorm.freeze();
    } else if (snowStorm.flakes.length) {
      snowStorm.resizeHandler();
      snowStorm.resume();
    } else {
      snowStorm.start();
    }
  }

  toggle.addEventListener('click', () => {
    preference = layer.hidden ? 'on' : 'off';
    try { localStorage.setItem('julhjulet.snow', preference); } catch { /* Snön fungerar utan lagring. */ }
    syncSnow();
  });
  motion.addEventListener('change', syncSnow);
  syncSnow();
}
