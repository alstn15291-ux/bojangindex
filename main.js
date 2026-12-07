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
    if ('IntersectionObserver' in window) {
      const artwork = hero.querySelector('.hero-visual');
      if (artwork) new IntersectionObserver(([entry]) => {
        hero.classList.toggle('circuit-idle', !entry.isIntersecting);
      }, {threshold:0}).observe(artwork);
    }
  }

  const carriers = document.querySelector('.carrier-band');
  if (carriers) {
    const list = carriers.querySelector('.carrier-list');
    const track = carriers.querySelector('.carrier-track');
    const control = carriers.querySelector('.carrier-toggle');
    if (list.children.length) {
      carriers.hidden = false;
      let duplicate = null, enabled = false, stopped = false;
      const toggle = () => {
        control.hidden = !enabled || reduced.matches;
        control.setAttribute('aria-pressed', String(stopped));
        control.textContent = stopped ? '로고 이동 시작' : '로고 이동 멈추기';
        track.classList.toggle('is-paused', stopped);
      };
      const size = () => {
        const next = !reduced.matches && list.scrollWidth > carriers.querySelector('.carrier-window').clientWidth + 2;
        if (enabled !== next) {
          enabled = next;
          if (enabled) {
            duplicate = list.cloneNode(true);
            duplicate.setAttribute('aria-hidden','true');
            duplicate.setAttribute('inert','');
            duplicate.removeAttribute('aria-label');
            track.append(duplicate);
          } else {
            duplicate?.remove(); duplicate = null;
          }
          track.classList.toggle('is-running',enabled);
        }
        toggle();
      };
      control.addEventListener('click',()=>{stopped=!stopped;toggle();});
      reduced.addEventListener?.('change',size);
      addEventListener('resize',size,{passive:true});
      addEventListener('load',size,{once:true});
      if ('ResizeObserver' in window) new ResizeObserver(size).observe(carriers.querySelector('.carrier-window'));
      requestAnimationFrame(size);
    }
  }

  const deck = document.getElementById('reading-deck');
  if (!deck) return;
  const area = deck.closest('.reading-body');
  const controls = area.querySelector('.deck-controls');
  const dots = area.querySelector('.deck-dots');
  const pause = controls.querySelector('[data-rotate]');
  const cards = [...deck.children];
  const total = cards.length;
  if (total < 2) return;

  let active = 0;
  let timer = null;
  let playing = true;
  let visible = false;
  let gesture = null;
  let lastDirection = 1;
  const period = 4600;
  const modulo = n => (n % total + total) % total;
  const getSpot = i => {
    if (i === active) return 'front';
    if (i === modulo(active - 1)) return 'left';
    if (i === modulo(active + 1)) return 'right';
    return lastDirection > 0 ? 'far-left' : 'far-right';
  };

  const indicators = cards.map((card,i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', card.querySelector('h3').textContent);
    dot.setAttribute('aria-controls', deck.id);
    dot.addEventListener('click', () => go(i, modulo(i - active) <= total / 2 ? 1 : -1));
    dots.append(dot);
    return dot;
  });
  function draw() {
    cards.forEach((card, i) => {
      card.dataset.spot = getSpot(i);
      indicators[i].setAttribute('aria-current', String(i === active));
    });
    pause.dataset.running = String(playing && !reduced.matches);
    pause.setAttribute('aria-disabled', String(reduced.matches));
    pause.setAttribute('aria-label', reduced.matches ? '자동 넘김 꺼짐: 움직임 줄이기 설정' : playing ? '자동 넘김 일시정지' : '자동 넘김 재생');
  }
  function go(index, dir) {
    lastDirection = dir;
    active = modulo(index);
    draw();
    reconcile();
  }
  function focusedOnDeck() {
    const f = document.activeElement;
    return area.contains(f) && f.matches(':focus-visible');
  }
  function reconcile() {
    clearTimeout(timer);
    timer = null;
    if (!visible || !playing || reduced.matches || document.hidden || gesture || focusedOnDeck()) return;
    timer = setTimeout(() => { timer = null; go(active + 1, 1); }, period);
  }
  pause.addEventListener('click', () => {
    if (reduced.matches) return;
    playing = !playing;
    draw();
    reconcile();
  });
  controls.querySelector('[data-prev]').addEventListener('click', () => go(active - 1, -1));
  controls.querySelector('[data-next]').addEventListener('click', () => go(active + 1, 1));
  deck.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const choices = {ArrowRight:[active+1,1],ArrowLeft:[active-1,-1],Home:[0,-1],End:[total-1,1]};
    if (!Object.hasOwn(choices,e.key)) return;
    e.preventDefault();
    go(...choices[e.key]);
  });
  deck.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    gesture = {id:e.pointerId, x:e.clientX, y:e.clientY};
    reconcile();
  });
  const release = (e, cancelled = false) => {
    if (!gesture || gesture.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
    gesture = null;
    if (!cancelled && Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      const direction = dx < 0 ? 1 : -1;
      go(active + direction, direction);
    } else reconcile();
  };
  addEventListener('pointerup', e => release(e));
  addEventListener('pointercancel', e => release(e,true));
  addEventListener('blur', () => { gesture = null; reconcile(); });
  area.addEventListener('focusin',reconcile);
  area.addEventListener('focusout',() => queueMicrotask(reconcile));
  document.addEventListener('visibilitychange',reconcile);
  reduced.addEventListener?.('change',() => { draw(); reconcile(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {visible = entry.isIntersecting && entry.intersectionRatio > .14;reconcile();}, {threshold:[0,.15]}).observe(deck);
  } else { visible = true; }
  draw();
  deck.classList.add('is-orbit');
  dots.hidden = false;
  controls.hidden = false;
  reconcile();
})();
