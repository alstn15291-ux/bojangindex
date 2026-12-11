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

  // 질문 3가지(premium-check): 새로고침·뒤로가기(bfcache 복원 포함)에는 항상 접힌 상태로 시작하고,
  // 화면 안에서 해당 항목으로 점프하는 링크를 눌렀을 때만 그 항목을 펼친다.
  const premiumChecks = Array.from(document.querySelectorAll('details.premium-check'));
  if (premiumChecks.length) {
    const closeAllPremiumChecks = () => {
      for (const item of premiumChecks) item.removeAttribute('open');
    };
    closeAllPremiumChecks();
    document.addEventListener('DOMContentLoaded', closeAllPremiumChecks);
    addEventListener('pageshow', closeAllPremiumChecks);
    document.addEventListener('click', event => {
      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
      if (!link) return;
      const id = decodeURIComponent((link.getAttribute('href') || '').slice(1));
      const target = id ? document.getElementById(id) : null;
      if (!target || !target.matches('details.premium-check')) return;
      for (const item of premiumChecks) {
        if (item !== target) item.removeAttribute('open');
      }
      target.setAttribute('open', '');
    });
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // 셀프점검에서 처음 항목을 고른 순간, 하단 카카오 버튼이 한 번만 은은하게 시선을 끈다.
  const floatingChannel = document.querySelector('.floating-channel');
  let channelCued = false;
  const cueFloatingChannel = () => {
    if (channelCued || !floatingChannel || reduced.matches) return;
    channelCued = true;
    const release = () => floatingChannel.classList.remove('is-cued');
    floatingChannel.classList.add('is-cued');
    floatingChannel.addEventListener('animationend', event => {
      if (event.animationName === 'channel-halo') release();
    }, {once:true});
    setTimeout(release, 4000);
  };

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

  // 내 보험 셀프점검 체크리스트 — 선택 즉시 요약을 갱신하고 GA4로 남긴다.
  const selfcheck = document.getElementById('selfcheck-form');
  if (selfcheck) {
    const panel = selfcheck.closest('.selfcheck-panel');
    const summary = document.getElementById('selfcheck-summary');
    const linkList = document.getElementById('selfcheck-links');
    const boxes = [...selfcheck.querySelectorAll('input[name="selfcheck"]')];
    const suggestions = {
      'coverage-unknown': {label: '내보험찾아줌으로 가입 내역 확인', href: '#lookup'},
      'premium-burden': {label: '보험료 구성 보는 법', href: '#premium'},
      'no-advisor': {label: '보장점검에서 볼 세 가지', href: '#coverage-review'},
      'renewal-type': {label: '갱신 여부·갱신일 확인', href: '#renewal'},
      'ci-policy': {label: '진단·수술 지급 조건', href: './guides/diagnosis-surgery/'},
      'overlap': {label: '담보별 보험료 명세 보기', href: '#premium'},
      'refund-type': {label: '적립보험료 확인', href: '#premium'},
      'indemnity-renewal': {label: '실손 갱신·재가입 확인', href: '#renewal'},
      'narrow-brain-heart': {label: '보장 범위 읽는 법', href: './guides/scope/'},
      'maturity-unknown': {label: '보장 만기·납입기간 확인', href: '#renewal'}
    };
    const maxLinks = 4;
    const result = selfcheck.querySelector('.selfcheck-result');
    const replayResult = () => {
      if (!result) return;
      result.classList.remove('is-refreshing');
      void result.offsetWidth;
      result.classList.add('is-refreshing');
    };
    let previousCount = 0;
    const render = report => {
      const picked = boxes.filter(box => box.checked).map(box => box.value);
      const count = picked.length;
      const before = previousCount;
      const changed = count !== before;
      previousCount = count;
      summary.textContent = count === 0
        ? '보험은 많이 가입하는 것보다, 제대로 알고 유지하는 것이 중요합니다. 위 10가지 항목 중 해당하는 내용을 골라 보세요.'
        : `${count}개 항목 해당 — 위 10가지 중 단 하나라도 해당된다면, 지금은 보험을 추가로 가입하기보다 기존 보험부터 점검해야 할 때입니다.`;
      const links = [];
      const seen = new Set();
      for (const key of picked) {
        const suggestion = suggestions[key];
        if (!suggestion || seen.has(suggestion.href) || links.length >= maxLinks) continue;
        seen.add(suggestion.href);
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = suggestion.href;
        link.textContent = suggestion.label;
        item.style.setProperty('--chip-order', links.length);
        item.append(link);
        links.push(item);
      }
      linkList.replaceChildren(...links);
      linkList.hidden = links.length === 0;
      panel.classList.toggle('is-active', count > 0);
      if (changed && !reduced.matches) replayResult();
      if (before === 0 && count > 0) cueFloatingChannel();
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
