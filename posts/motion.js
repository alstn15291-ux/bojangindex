(() => {
  'use strict';

  // 실전 글의 도해 바(타임라인·비율)를 화면에 들어올 때 왼쪽에서 채운다.
  const charts = [...document.querySelectorAll('.day-chart, .ratio-chart')];
  if (!charts.length) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !('IntersectionObserver' in window)) return;

  const play = chart => chart.classList.add('is-filled');
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      play(entry.target);
      watcher.unobserve(entry.target);
    }
  }, {threshold: .2, rootMargin: '0px 0px -8% 0px'});

  for (const chart of charts) {
    chart.classList.add('is-armed');
    watcher.observe(chart);
  }

  reduced.addEventListener?.('change', ({matches}) => {
    if (!matches) return;
    watcher.disconnect();
    for (const chart of charts) chart.classList.remove('is-armed');
  });
})();
