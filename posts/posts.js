(() => {
  'use strict';

  const list = document.getElementById('board-list');
  const count = document.getElementById('board-count');
  const empty = document.getElementById('board-empty');
  const tabs = [...document.querySelectorAll('.board-tab')];
  const search = document.getElementById('board-q');
  const reset = document.getElementById('board-reset');
  if (!list || !tabs.length) return;

  const state = {category: '전체', query: ''};
  let posts = [];
  let signature = '';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const track = (name, params) => {
    if (typeof gtag !== 'function') return;
    gtag('event', name, params);
  };

  const formatDate = value => String(value || '').replaceAll('-', '.');

  const makeCard = (post, index, order) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'post-card';
    link.href = `./${post.slug}/`;
    if (order >= 0) {
      link.classList.add('is-entering');
      link.style.setProperty('--enter-order', Math.min(order, 7));
    }

    const top = document.createElement('div');
    top.className = 'post-card-top';
    const cat = document.createElement('span');
    cat.className = 'post-card-cat';
    cat.textContent = post.category;
    const no = document.createElement('span');
    no.className = 'post-card-no';
    no.setAttribute('aria-hidden', 'true');
    no.textContent = String(index + 1).padStart(2, '0');
    top.append(cat, no);

    const title = document.createElement('h2');
    title.textContent = post.title;
    const summary = document.createElement('p');
    summary.textContent = post.summary;

    const meta = document.createElement('div');
    meta.className = 'post-card-meta';
    const date = document.createElement('span');
    date.textContent = formatDate(post.date);
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.setAttribute('aria-hidden', 'true');
    const read = document.createElement('span');
    read.textContent = `약 ${post.read}분`;
    const go = document.createElement('span');
    go.className = 'go';
    const goText = document.createTextNode('읽기');
    const arrow = document.createElement('img');
    arrow.src = '../../assets/icons/arrow-next.png';
    arrow.alt = '';
    arrow.width = 14;
    arrow.height = 14;
    go.append(goText, arrow);
    meta.append(date, dot, read, go);

    link.append(top, title, summary, meta);
    item.append(link);
    return item;
  };

  const render = () => {
    const q = state.query.trim().toLowerCase();
    const shown = posts.filter(post => {
      const byCategory = state.category === '전체' || post.category === state.category;
      if (!byCategory) return false;
      if (!q) return true;
      const haystack = [post.title, post.summary, post.category, ...(post.tags || [])].join(' ').toLowerCase();
      return haystack.includes(q);
    });

    const nextSignature = shown.map(post => post.slug).join('|');
    const animate = nextSignature !== signature && !reduced.matches;
    signature = nextSignature;
    list.replaceChildren(...shown.map((post, order) => makeCard(post, posts.indexOf(post), animate ? order : -1)));
    list.hidden = shown.length === 0;
    empty.hidden = shown.length !== 0;
    count.textContent = state.query.trim() || state.category !== '전체'
      ? `${shown.length}편 / 전체 ${posts.length}편`
      : `전체 ${posts.length}편`;
  };

  const setCategory = (next, animate) => {
    state.category = next;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.category === next));
    render();
    if (animate) track('posts_filter', {category: next});
  };

  for (const tab of tabs) {
    tab.addEventListener('click', () => setCategory(tab.dataset.category, true));
  }

  if (search) {
    search.addEventListener('input', () => {
      state.query = search.value;
      render();
    });
    search.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !search.value) return;
      search.value = '';
      state.query = '';
      render();
    });
  }

  if (reset) {
    reset.addEventListener('click', () => {
      if (search) search.value = '';
      state.query = '';
      setCategory('전체', false);
    });
  }

  fetch('./posts.json', {cache: 'no-cache'})
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(data => {
      posts = Array.isArray(data.posts) ? data.posts : [];
      const categories = Array.isArray(data.categories) ? data.categories : ['전체'];
      if (categories.length) {
        for (const tab of tabs) tab.hidden = !categories.includes(tab.dataset.category);
      }
      render();
    })
    .catch(() => {
      list.hidden = true;
      empty.hidden = false;
      empty.querySelector('strong').textContent = '글 목록을 불러오지 못했어요.';
      empty.querySelector('p').textContent = '잠시 후 새로고침해 주세요. 아래 링크로는 바로 읽을 수 있어요.';
      reset.hidden = true;
      count.textContent = '';
    });
})();
