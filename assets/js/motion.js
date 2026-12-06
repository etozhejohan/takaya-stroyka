(() => {
  const main = document.querySelector('main');
  if (!main) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (!reduced.matches) entry.target.classList.add('ts-arrived');
      }
    }, { rootMargin: '0px 0px 24px' });

    const targets = [
      '.section__head', '.services__card', '.building__list > div', '.building__drawing',
      '.portfolio__figure', '.portfolio__content', '.questions__layout > h2',
      '.questions__list', '.contact__content', '[data-reveal]'
    ].join(', ');

    main.querySelectorAll(targets).forEach(element => observer.observe(element));
  }

  // Only the illuminated card needs pointer coordinates, at most once per frame.
  let frame;
  main.addEventListener('pointermove', event => {
    if (reduced.matches || !finePointer.matches || event.pointerType === 'touch') return;
    const card = event.target.closest('.services__card');
    if (!card) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--motion-x', (event.clientX - bounds.left) + 'px');
      card.style.setProperty('--motion-y', (event.clientY - bounds.top) + 'px');
    });
  }, { passive: true });
})();
