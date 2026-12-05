{
  const layer = document.querySelector('#snow-layer');
  const toggle = document.querySelector('#snow-toggle');
  const canvas = layer.querySelector('canvas');
  const context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const frameInterval = 1000 / 30 - 1;
  const maxCanvasWidth = document.documentElement.dataset.tv === 'tizen' ? 960 : 1440;
  let flakes = [];
  let frameId = null;
  let previousTime = null;
  let width = 0;
  let height = 0;
  let wind = 0;
  let preference;
  try { preference = localStorage.getItem('julhjulet.snow'); } catch { /* Snön fungerar utan lagring. */ }

  function resizeSnow() {
    if (layer.hidden) return;
    if (width === window.innerWidth && height === window.innerHeight) return;
    width = window.innerWidth;
    height = window.innerHeight;
    // Små flingor behöver inte samma pixeltäthet som skärmen på en 4K-TV.
    const scale = Math.min(1, maxCanvasWidth / width);
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(96, Math.max(32, Math.round(width * height / 21500)));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.3 + Math.random() * 2.2,
      speed: 55 + Math.random() * 90,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function drawSnow(now) {
    frameId = requestAnimationFrame(drawSnow);
    if (previousTime !== null && now - previousTime < frameInterval) return;
    const elapsed = previousTime === null ? 0 : Math.min(now - previousTime, 100) / 1000;
    previousTime = now;
    const bright = new Path2D();
    const dim = new Path2D();
    for (const flake of flakes) {
      const { phase, radius } = flake;
      const sway = Math.sin(now / 800 + phase);
      flake.x += (wind + sway * 20) * elapsed;
      flake.y += flake.speed * elapsed;
      if (flake.x < -radius) flake.x = width + radius;
      else if (flake.x > width + radius) flake.x = -radius;
      if (flake.y > height + radius) {
        flake.x = Math.random() * width;
        flake.y = -radius - Math.random() * height * 0.35;
      }
      if (flake.y < -radius) continue;
      const path = sway > 0.72 ? dim : bright;
      path.moveTo(flake.x + radius, flake.y);
      path.arc(flake.x, flake.y, radius, 0, Math.PI * 2);
    }
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#fff';
    context.fill(bright);
    context.fillStyle = '#ffffff73';
    context.fill(dim);
  }

  function syncAnimation() {
    if (layer.hidden || document.hidden) {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = previousTime = null;
    } else if (frameId === null) {
      frameId = requestAnimationFrame(drawSnow);
    }
  }

  function syncSnow() {
    const enabled = Boolean(context) && (preference == null ? !motion.matches : preference === 'on');
    layer.hidden = !enabled;
    toggle.setAttribute('aria-checked', String(enabled));
    if (enabled) resizeSnow();
    syncAnimation();
  }

  toggle.addEventListener('click', () => {
    preference = layer.hidden ? 'on' : 'off';
    try { localStorage.setItem('julhjulet.snow', preference); } catch { /* Snön fungerar utan lagring. */ }
    syncSnow();
  });
  window.addEventListener('resize', resizeSnow);
  window.addEventListener('pointermove', ({ clientX, pointerType }) => {
    if (!layer.hidden && pointerType === 'mouse') wind = (clientX / width - 0.5) * 55;
  });
  document.addEventListener('visibilitychange', syncAnimation);
  motion.addEventListener('change', syncSnow);
  syncSnow();
}
