(() => {
  'use strict';

  // KakaoTalk consultation clicks → GA4 event (no-op when gtag.js is unavailable)
  document.addEventListener('click', event => {
    const link = event.target instanceof Element ? event.target.closest('a[href*="pf.kakao.com"]') : null;
    if (!link || typeof gtag !== 'function') return;
    gtag('event', 'kakao_consult_click', {
      link_url: link.href,
      link_text: (link.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 100),
      link_location: link.classList.contains('floating-channel') ? 'floating_button' : 'inline_button'
    });
  });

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
    if (list.children.length) {
      carriers.hidden = false;
      const viewport = carriers.querySelector('.carrier-window');
      const phone = matchMedia('(max-width: 720px)');
      let duplicate = null, enabled = false, frame = 0, onScreen = !('IntersectionObserver' in window);
      let tiles = [], half = 1, sizePx = 0;
      let painted = new Set();
      function resetTiles() {
        for (const tile of painted) tile.style.transform = '';
        painted.clear();
      }
      function paintArc() {
        frame = 0;
        if (!enabled || !onScreen || document.hidden || !tiles.length) return;
        const offset = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
        const next = new Set();
        for (const {el, center} of tiles) {
          const middle = center + offset;
          if (middle < -sizePx || middle > half * 2 + sizePx) continue;
          const d = Math.max(-1.16, Math.min(1.16, (middle - half) / half));
          const side = Math.abs(d);
          const curve = Math.min(1, d*d);
          const drift = d * curve * (half < 260 ? 13 : 24);
          el.style.transform = `translate3d(${drift.toFixed(1)}px,${(-26 + curve*35).toFixed(1)}px,0) perspective(460px) rotateY(${(-d*31).toFixed(1)}deg) rotateZ(${(d*8).toFixed(1)}deg) scale(${(1.055-side*.18).toFixed(3)})`;
          next.add(el);
        }
        for (const el of painted) if (!next.has(el)) el.style.transform = '';
        painted = next;
        frame = requestAnimationFrame(paintArc);
      }
      function reconcileArc() {
        const run = enabled && onScreen && !document.hidden && 'DOMMatrixReadOnly' in window;
        track.classList.toggle('is-offscreen', !onScreen);
        if (!run) { if (frame) cancelAnimationFrame(frame); frame = 0; if (!enabled) resetTiles(); }
        else if (!frame) frame = requestAnimationFrame(paintArc);
      }
      const size = () => {
        const width = list.offsetWidth;
        const pixelsPerSecond = phone.matches ? 16 : 25.6;
        track.style.setProperty('--carrier-duration', (width / pixelsPerSecond).toFixed(2) + 's');
        const next = !reduced.matches && list.scrollWidth > viewport.clientWidth + 2;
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
        half = Math.max(1, viewport.clientWidth / 2);
        sizePx = list.firstElementChild.offsetWidth;
        tiles = [...track.querySelectorAll('li')].map(el => ({el, center:el.offsetLeft + el.offsetWidth/2}));
        reconcileArc();
      };
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; reconcileArc(); }).observe(viewport);
      }
      document.addEventListener('visibilitychange',reconcileArc);
      reduced.addEventListener?.('change',size);
      phone.addEventListener?.('change',size);
      addEventListener('resize',size,{passive:true});
      addEventListener('load',size,{once:true});
      if ('ResizeObserver' in window) new ResizeObserver(size).observe(carriers.querySelector('.carrier-window'));
      requestAnimationFrame(size);
    }
  }

  // 내 보험 30초 셀프 체크 — 선택 즉시 요약을 갱신하고 GA4로 남긴다.
  const selfcheck = document.getElementById('selfcheck-form');
  if (selfcheck) {
    const panel = selfcheck.closest('.selfcheck-panel');
    const summary = document.getElementById('selfcheck-summary');
    const linkList = document.getElementById('selfcheck-links');
    const boxes = [...selfcheck.querySelectorAll('input[name="selfcheck"]')];
    const suggestions = {
      renewal: {label: '보험료 구성 보는 법', href: '#premium'},
      specials: {label: '청구할 담보 찾는 법', href: '#claim-options'},
      care: {label: '180일·365일 간병 차이', href: './posts/care-365/'},
      claim: {label: '청구 전 확인 3가지', href: './posts/claim-3-checks/'},
      scope: {label: '보장 범위 읽는 법', href: './guides/scope/'}
    };
    const render = report => {
      const picked = boxes.filter(box => box.checked).map(box => box.value);
      const count = picked.length;
      summary.textContent = count === 0
        ? '항목을 고르면 지금 확인할 곳을 알려드려요.'
        : count <= 2
          ? `${count}개 항목 해당 — 지금 증권 한 번만 훑어봐도 새는 보험료를 줄일 수 있어요.`
          : count <= 4
            ? `${count}개 항목 해당 — 한 번에 정리하는 게 좋아요. 증권과 약관을 펴 놓고 순서대로 확인해 보세요.`
            : '5개 항목 모두 해당 — 보장이 겹치거나 비어 있을 가능성이 커요. 증권 한 장으로 정리해 보는 걸 권해요.';
      const links = picked.filter(key => suggestions[key]).map(key => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = suggestions[key].href;
        link.textContent = suggestions[key].label;
        item.append(link);
        return item;
      });
      linkList.replaceChildren(...links);
      linkList.hidden = links.length === 0;
      panel.classList.toggle('is-active', count > 0);
      if (!report || typeof gtag !== 'function') return;
      gtag('event', 'self_check_complete', {
        check_count: count,
        checks: picked.join(',') || 'none'
      });
    };
    for (const box of boxes) box.addEventListener('change', () => render(true));
    selfcheck.addEventListener('reset', () => setTimeout(() => render(false), 0));
    render(false);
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
