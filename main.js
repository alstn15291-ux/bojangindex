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

  const hero = document.querySelector('.hero');
  if (hero) {
    const wide = matchMedia('(min-width: 721px)');
    let frame = 0;
    const setDepth = () => {
      frame = 0;
      if (reduced.matches || !wide.matches) {
        hero.style.removeProperty('--hero-depth');
        return;
      }
      const box = hero.getBoundingClientRect();
      if (box.bottom < 0) return;
      const progress = Math.min(1, Math.max(0, -box.top / box.height));
      hero.style.setProperty('--hero-depth', progress.toFixed(3));
    };
    const scheduleDepth = () => {
      if (!frame) frame = requestAnimationFrame(setDepth);
    };
    addEventListener('scroll', scheduleDepth, {passive:true});
    addEventListener('resize', scheduleDepth, {passive:true});
    reduced.addEventListener?.('change', scheduleDepth);
    setDepth();
  }

  const deck = document.getElementById('reading-deck');
  if (!deck) return;
  const area = deck.closest('.reading-body');
  const controls = area.querySelector('.deck-controls');
  const prev = controls.querySelector('[data-prev]');
  const next = controls.querySelector('[data-next]');
  const rotation = controls.querySelector('[data-rotate]');
  const cards = [...deck.children];
  const period = 4500;

  let wantsAutoplay = true;
  let onScreen = false;
  let over = false;
  let tracking = null;
  let mouseDrag = null;
  let timer = null;

  const maximum = () => Math.max(0, deck.scrollWidth - deck.clientWidth);
  const attribute = (element, name, value) => {
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  };
  const update = () => {
    const limit = maximum();
    controls.hidden = limit < 3;
    const marker = deck.scrollLeft + deck.clientWidth / 2;
    const closest = cards.reduce((best, card) => {
      const center = el => el.offsetLeft - cards[0].offsetLeft + el.offsetWidth / 2;
      return Math.abs(center(card) - marker) < Math.abs(center(best) - marker) ? card : best;
    });
    cards.forEach(card => card.classList.toggle('is-featured', card === closest));
    attribute(prev, 'aria-disabled', String(deck.scrollLeft <= 3));
    attribute(next, 'aria-disabled', String(deck.scrollLeft >= limit - 3));
    const enabled = wantsAutoplay && !reduced.matches;
    attribute(rotation, 'data-running', String(enabled));
    attribute(rotation, 'aria-disabled', String(reduced.matches));
    attribute(rotation, 'aria-label', reduced.matches ? '자동 넘김 꺼짐: 움직임 줄이기 설정' : enabled ? '자동 넘김 일시정지' : '자동 넘김 재생');
  };
  const offsets = () => [...new Set(cards.map(card => Math.min(card.offsetLeft - cards[0].offsetLeft, maximum())))];
  const jump = (offset, instant = false) => deck.scrollTo({
    left: Math.max(0, Math.min(offset, maximum())),
    behavior: instant || reduced.matches ? 'auto' : 'smooth'
  });
  const move = (direction, loop = false) => {
    const positions = offsets();
    const left = deck.scrollLeft;
    const offset = direction > 0 ? positions.find(x => x > left + 4) : positions.slice().reverse().find(x => x < left - 4);
    if (loop && offset === undefined) jump(0);
    else jump(offset ?? (direction > 0 ? maximum() : 0));
  };
  const focusWithin = () => {
    const active = document.activeElement;
    return area.contains(active) && (active === deck || active.matches(':focus-visible'));
  };
  const canRotate = () => wantsAutoplay && !reduced.matches && !document.hidden && onScreen && !over && tracking === null && !focusWithin() && maximum() > 3;
  const reconcile = (restart = false) => {
    if ((restart || !canRotate()) && timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (timer !== null || !canRotate()) return;
    timer = setTimeout(() => {
      timer = null;
      if (canRotate()) move(1, true);
      reconcile();
    }, period);
  };
  const refresh = (restart = false) => { update(); reconcile(restart); };
  const measureVisibility = () => {
    const rect = deck.getBoundingClientRect();
    return rect.height > 0 && Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0) >= rect.height * .45;
  };
  const handleViewport = () => {
    onScreen = measureVisibility();
    reconcile();
  };
  if ('IntersectionObserver' in window) {
    const viewport = new IntersectionObserver(handleViewport, {threshold:[0,.45]});
    viewport.observe(deck);
  } else {
    window.addEventListener('scroll', handleViewport, {passive:true});
  }
  handleViewport();
  area.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') { over = true; reconcile(); }
  });
  area.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') { over = false; reconcile(); }
  });
  area.addEventListener('focusin', () => reconcile());
  area.addEventListener('focusout', () => queueMicrotask(() => reconcile()));
  area.addEventListener('keydown', () => requestAnimationFrame(() => reconcile(true)));
  document.addEventListener('visibilitychange', () => reconcile(true));
  reduced.addEventListener?.('change', () => refresh(true));

  rotation.addEventListener('click', () => {
    if (reduced.matches) return;
    wantsAutoplay = !wantsAutoplay;
    refresh(true);
  });
  prev.addEventListener('click', () => {
    if (prev.getAttribute('aria-disabled') !== 'true') { move(-1); reconcile(true); }
  });
  next.addEventListener('click', () => {
    if (next.getAttribute('aria-disabled') !== 'true') { move(1); reconcile(true); }
  });
  deck.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const keys = { ArrowRight: () => move(1), ArrowLeft: () => move(-1), Home: () => jump(0), End: () => jump(maximum()) };
    if (!Object.prototype.hasOwnProperty.call(keys, event.key)) return;
    event.preventDefault();
    keys[event.key]();
    reconcile(true);
  });
  // Touch swipes and trackpad scrolling stay native. Mouse dragging avoids the text
  // itself so headings and wording remain selectable.
  deck.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    tracking = event.pointerId;
    reconcile();
    if (event.pointerType === 'mouse' && !event.target.closest('h3,p:not(.detail-label)')) {
      mouseDrag = {id:event.pointerId, start:event.clientX, origin:deck.scrollLeft, started:false};
    }
  });
  window.addEventListener('pointermove', event => {
    if (!mouseDrag || event.pointerId !== mouseDrag.id) return;
    const delta = mouseDrag.start - event.clientX;
    if (!mouseDrag.started && Math.abs(delta) < 8) return;
    if (!mouseDrag.started) {
      mouseDrag.started = true;
      deck.classList.add('is-dragging');
      if (deck.setPointerCapture) {
        try { deck.setPointerCapture(event.pointerId); } catch { /* The pointer may already have left. */ }
      }
    }
    event.preventDefault();
    deck.scrollLeft = mouseDrag.origin + delta;
  });
  const finishPointer = event => {
    if (event.pointerId !== tracking) return;
    if (mouseDrag?.started) {
      const position = deck.scrollLeft;
      const nearest = offsets().reduce((best, value) => Math.abs(value-position) < Math.abs(best-position) ? value : best);
      deck.classList.remove('is-dragging');
      jump(nearest);
    }
    mouseDrag = null;
    tracking = null;
    reconcile(true);
  };
  window.addEventListener('pointerup', finishPointer);
  window.addEventListener('pointercancel', finishPointer);
  window.addEventListener('blur', () => {
    deck.classList.remove('is-dragging');
    tracking = null;
    mouseDrag = null;
    reconcile(true);
  });
  deck.addEventListener('scroll', () => refresh(true), {passive:true});
  window.addEventListener('resize', () => { handleViewport(); refresh(true); }, {passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(() => { handleViewport(); refresh(); }).observe(deck);
  refresh();
})();
