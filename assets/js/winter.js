(() => {
  'use strict';

  const root = document.documentElement;
  const preference = 'ts_theme';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Read before first paint when this script is loaded in the head.
  try {
    if (localStorage.getItem(preference) === 'newyear') root.dataset.theme = 'newyear';
  } catch {
    // The switch still works for this page when storage is unavailable.
  }

  function start() {
    const toggle = document.querySelector('.winter-switch');
    if (!toggle) return;

    const header = toggle.closest('.masthead');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const originalColor = themeColor?.content;
    const snow = document.createElement('canvas');
    const lights = document.createElement('canvas');
    const pause = document.createElement('button');
    const motionIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">';
    const context = snow.getContext('2d');
    const bulbs = lights.getContext('2d');

    snow.className = 'winter-snow';
    lights.className = 'winter-lights';
    snow.setAttribute('aria-hidden', 'true');
    lights.setAttribute('aria-hidden', 'true');
    pause.type = 'button';
    pause.className = 'winter-pause';
    toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10M9 4l3 3 3-3M9 20l3-3 3 3M3.58 10.6l4.1-1.1L6.58 5.4M17.42 18.6l-1.1-4.1 4.1-1.1M6.58 18.6l1.1-4.1-4.1-1.1M20.42 10.6l-4.1-1.1 1.1-4.1"/></svg><span>Новый год</span>';
    toggle.setAttribute('aria-label', 'Новый год');
    toggle.hidden = false;

    let enabled = root.dataset.theme === 'newyear';
    let paused = false;
    let frame = 0;
    let previous = 0;
    let width = 0;
    let height = 0;
    let flakes = [];

    function sizeCanvas(canvas, drawing, w, h) {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      drawing.setTransform(scale, 0, 0, scale, 0, 0);
    }

    // A gently hanging copper wire with small pools of warm light.
    function drawLights() {
      if (!header || !bulbs) return;
      const w = header.clientWidth;
      sizeCanvas(lights, bulbs, w, 36);
      const span = w / Math.max(1, Math.round(w / 245));
      const colors = ['#ffcc74', '#ffebbc', '#b7deff', '#fff0bb', '#ffc16a'];

      for (let left = 0; left < w - 1; left += span) {
        bulbs.shadowBlur = 0;
        bulbs.strokeStyle = 'rgba(207, 178, 123, .52)';
        bulbs.lineWidth = .8;
        bulbs.beginPath();
        bulbs.moveTo(left, 0);
        bulbs.quadraticCurveTo(left + span / 2, 22, left + span, 0);
        bulbs.stroke();
        for (let i = 0; i < 7; i++) {
          const t = (i + .5) / 7;
          const x = left + span * t;
          const y = 44 * t * (1 - t);
          const drop = i % 2 ? 4 : 7;
          const color = colors[i % colors.length];
          bulbs.shadowBlur = 0;
          bulbs.beginPath();
          bulbs.moveTo(x, y);
          bulbs.lineTo(x, y + drop);
          bulbs.stroke();
          bulbs.shadowColor = color;
          bulbs.shadowBlur = 9;
          bulbs.fillStyle = color;
          bulbs.beginPath();
          bulbs.ellipse(x, y + drop, 1.8, 2.8, 0, 0, Math.PI * 2);
          bulbs.fill();
        }
      }
    }

    function paint(seconds) {
      if (!context) return;
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#f3f9ff';
      for (const flake of flakes) {
        flake.phase += seconds * flake.sway;
        flake.x += seconds * (5 + 11 * Math.sin(flake.phase));
        flake.y += seconds * flake.speed;
        if (flake.y > height + 3) {
          flake.y = -3;
          flake.x = Math.random() * width;
        }
        if (flake.x > width + 3) flake.x = -3;
        if (flake.x < -3) flake.x = width + 3;
        context.globalAlpha = flake.opacity;
        context.beginPath();
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
      }
    }

    function resize() {
      if (!enabled) return;
      drawLights();
      if (!context) return;
      const w = document.documentElement.clientWidth;
      const h = window.innerHeight;
      if (width === w && height === h) return;
      width = w;
      height = h;
      sizeCanvas(snow, context, w, h);
      const count = Math.min(145, Math.max(32, Math.round(w * h / 11000)));
      flakes = Array.from({ length: count }, () => {
        const depth = Math.random();
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          radius: .55 + 1.55 * depth * depth,
          opacity: .22 + .45 * depth,
          speed: 11 + 31 * depth,
          sway: .3 + Math.random() * .65,
          phase: Math.random() * Math.PI * 2
        };
      });
      paint(0);
    }

    function animate(time) {
      const elapsed = time - previous;
      if (elapsed >= 32) {
        paint(Math.min(elapsed, 70) / 1000);
        previous = time;
      }
      frame = requestAnimationFrame(animate);
    }

    function updateMotion() {
      cancelAnimationFrame(frame);
      const still = paused || reducedMotion.matches;
      root.toggleAttribute('data-snow-paused', enabled && still);
      pause.hidden = !enabled || reducedMotion.matches;
      const label = paused ? 'Запустить снег' : 'Остановить снег';
      const path = paused ? 'M6 3l15 9-15 9z' : 'M5 4h5v16H5zM14 4h5v16h-5z';
      pause.innerHTML = motionIcon + '<path d="' + path + '"/></svg><span>' + label + '</span>';
      pause.setAttribute('aria-label', label);
      pause.title = label;
      if (enabled && context && !still && !document.hidden) {
        previous = performance.now();
        frame = requestAnimationFrame(animate);
      }
    }

    function applyTheme() {
      if (enabled) {
        root.dataset.theme = 'newyear';
        if (context) document.body.append(snow);
        if (header && bulbs) header.append(lights);
        document.body.append(pause);
        resize();
      } else {
        delete root.dataset.theme;
        snow.remove();
        lights.remove();
        pause.remove();
        // Release the large backing buffers when switching back to daylight.
        width = 0;
        height = 0;
        flakes = [];
        snow.width = 0;
        lights.width = 0;
      }
      if (themeColor) themeColor.content = enabled ? '#0c1b30' : originalColor;
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.title = enabled ? 'Выключить новогоднее оформление' : 'Включить новогоднее оформление';
      updateMotion();
    }

    toggle.addEventListener('click', () => {
      enabled = !enabled;
      applyTheme();
      try {
        if (enabled) localStorage.setItem(preference, 'newyear');
        else localStorage.removeItem(preference);
      } catch {
        // Keeping the choice between visits is optional.
      }
    });
    pause.addEventListener('click', () => {
      paused = !paused;
      updateMotion();
    });
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', updateMotion);
    reducedMotion.addEventListener('change', updateMotion);
    applyTheme();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
