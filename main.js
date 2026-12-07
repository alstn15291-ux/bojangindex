(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const picture = document.querySelector('.hero-artwork picture');
  if (picture) {
    const image = picture.querySelector('img');
    const fallback = () => picture.querySelector('source')?.remove();
    image.addEventListener('error', fallback, {once:true});
    if (image.complete && !image.naturalWidth) fallback();
  }

  if ('IntersectionObserver' in window && !reduced.matches) {
    const watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('is-pending');
        entry.target.classList.add('is-shown');
        watcher.unobserve(entry.target);
      }
    }, { threshold: .05, rootMargin: '0px 0px -24px 0px' });

    // Avoid hiding text already in view or reached through a direct section link.
    for (const item of document.querySelectorAll('.reveal')) {
      if (item.getBoundingClientRect().top < innerHeight) continue;
      item.classList.add('is-pending');
      watcher.observe(item);
      item.addEventListener('focusin', () => {
        item.classList.remove('is-pending');
        watcher.unobserve(item);
      }, { once: true });
    }
    reduced.addEventListener?.('change', ({matches}) => {
      if (!matches) return;
      watcher.disconnect();
      for (const item of document.querySelectorAll('.is-pending')) item.classList.remove('is-pending');
    });
  }

  const deck = document.getElementById('reading-deck');
  if (!deck) return;
  const controls = document.querySelector('.deck-controls');
  const prev = controls.querySelector('[data-prev]');
  const next = controls.querySelector('[data-next]');
  const cards = [...deck.children];

  const maximum = () => Math.max(0, deck.scrollWidth - deck.clientWidth);
  const update = () => {
    const limit = maximum();
    // Keep a boundary control focusable so rapid navigation does not drop keyboard focus.
    controls.hidden = limit < 3;
    prev.setAttribute('aria-disabled', String(deck.scrollLeft <= 3));
    next.setAttribute('aria-disabled', String(deck.scrollLeft >= limit - 3));
  };
  const jump = (offset) => deck.scrollTo({left: Math.max(0, Math.min(offset, maximum())), behavior: reduced.matches ? 'auto' : 'smooth'});
  const move = (direction) => {
    const offsets = [...new Set(cards.map(card => Math.min(card.offsetLeft - cards[0].offsetLeft, maximum())))];
    const left = deck.scrollLeft;
    const offset = direction > 0 ? offsets.find(x => x > left + 4) : offsets.slice().reverse().find(x => x < left - 4);
    jump(offset ?? (direction > 0 ? maximum() : 0));
  };
  prev.addEventListener('click', () => { if (prev.getAttribute('aria-disabled') !== 'true') move(-1); });
  next.addEventListener('click', () => { if (next.getAttribute('aria-disabled') !== 'true') move(1); });
  deck.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const keys = { ArrowRight: () => move(1), ArrowLeft: () => move(-1), Home: () => jump(0), End: () => jump(maximum()) };
    if (!Object.prototype.hasOwnProperty.call(keys,event.key)) return;
    event.preventDefault();
    keys[event.key]();
  });
  deck.addEventListener('scroll', update, {passive:true});
  window.addEventListener('resize', update, {passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(deck);
  update();
})();
