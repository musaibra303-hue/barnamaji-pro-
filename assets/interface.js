(() => {
  const dock = document.querySelector('.app-dock');
  const search = document.getElementById('exercise-search');
  const results = document.getElementById('exercise-results');
  const resultList = results.querySelector('ul');
  const resultCount = document.getElementById('exercise-result-count');
  const todayList = document.getElementById('tbody');
  const filters = document.querySelector('.today-filters');
  const next = document.getElementById('today-next');
  const empty = document.getElementById('today-empty');
  let filter = 'all';

  const normalize = (value) => value.toLowerCase()
    .normalize('NFD').replace(/\p{M}|ـ/gu, '').replace(/ى/g, 'ي');

  const entries = Array.from(document.querySelectorAll('section.day .ex[id]'), (card) => {
    const title = card.querySelector('h4').textContent.trim();
    const english = card.querySelector('.en').textContent.trim();
    const muscles = Array.from(card.querySelectorAll('.chips span'), (chip) => chip.textContent).join(' ');
    const day = card.closest('section').id.slice(1);
    return { id: card.id, title, english, day, terms: normalize([title, english, muscles].join(' ')) };
  });

  function findExercises() {
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    resultList.replaceChildren();
    results.hidden = !terms.length;
    if (!terms.length) return;
    const matches = entries.filter((entry) => terms.every((term) => entry.terms.includes(term)));
    resultCount.textContent = matches.length ? `النتائج: ${matches.length}` : 'ما لقينا تمرين بهذا الاسم.';
    for (const entry of matches) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + entry.id;
      const title = document.createElement('strong');
      title.textContent = entry.title;
      const english = document.createElement('small');
      english.textContent = entry.english;
      english.dir = 'ltr';
      const day = document.createElement('span');
      day.textContent = 'اليوم ' + entry.day;
      link.append(title, english, day);
      item.append(link);
      resultList.append(item);
    }
  }

  function updateToday() {
    let visible = 0;
    for (const item of todayList.querySelectorAll('.ti')) {
      const completed = item.classList.contains('ok');
      item.hidden = filter === 'complete' ? !completed : filter === 'pending' && completed;
      if (!item.hidden) visible++;
    }
    for (const button of filters.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    }
    empty.hidden = !!visible || filter === 'all';
    empty.textContent = filter === 'complete' ? 'التمارين التي تكملها تظهر هنا.' : 'أكملت كل تمارين هذا اليوم.';
    next.disabled = !todayList.querySelector('.ti.cur');
  }

  function updateRoute() {
    const hash = location.hash;
    const current = hash === '#today' ? 'today' : hash === '#track' ? 'track' :
      hash === '#m6' || /^#d[1-6](?:-|$)/.test(hash) ? 'library' : 'home';
    for (const link of dock.querySelectorAll('a')) {
      if (link.dataset.page === current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (hash === '#today') {
      filter = 'all';
      updateToday();
    }
    search.value = '';
    findExercises();
  }

  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    filter = button.dataset.filter;
    updateToday();
  });
  next.addEventListener('click', () => {
    if (filter === 'complete') {
      filter = 'pending';
      updateToday();
    }
    const item = todayList.querySelector('.ti.cur');
    if (!item) return;
    const heading = item.querySelector('h4');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    item.scrollIntoView({ block: 'center' });
  });
  search.addEventListener('input', findExercises);
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      search.value = '';
      findExercises();
    }
    if (event.key === 'Enter') resultList.querySelector('a')?.click();
  });
  new MutationObserver(updateToday).observe(todayList, { childList: true });
  window.addEventListener('hashchange', updateRoute);
  updateRoute();
})();
