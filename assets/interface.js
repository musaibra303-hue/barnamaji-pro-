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
  const focus = document.getElementById('today-focus');
  const summary = document.getElementById('focus-summary');
  let filter = 'all';
  let focused = false;

  const normalize = (value) => value.toLowerCase()
    .normalize('NFD').replace(/\p{M}|ـ/gu, '').replace(/ى/g, 'ي');

  const entries = Array.from(document.querySelectorAll('section.day .ex[id]'), (card) => {
    const title = card.querySelector('h4').textContent.trim();
    const english = card.querySelector('.en').textContent.trim();
    const muscles = Array.from(card.querySelectorAll('.chips span'), (chip) => chip.textContent).join(' ');
    const day = card.closest('section').id.slice(1);
    return { id: card.id, title, english, day, terms: normalize([title, english, muscles].join(' ')) };
  });

  const shoulderToggle = document.getElementById('shoulder-warnings');
  const shoulderCautions = {
    overhead_triceps: 'تثبيت الذراع فوق الرأس قد يثير الألم. أجّله مؤقتًا إذا أعاد نفس الألم.',
    cable_lateral: 'رفع الذراع جانبًا قد يثير الألم. أجّله مؤقتًا إذا أعاد نفس الألم.',
    reverse_pec: 'يحمّل العضلة الدالية الخلفية مباشرة.',
    face_pull: 'يحمّل خلف الكتف مع سحب الذراعين للخلف ودورانهما للخارج.',
    seated_row: 'يشرك خلف الكتف ومثبّتات لوح الكتف أثناء السحب.',
    shoulder_press: 'يحمّل الكتف أثناء الدفع فوق الرأس.',
    lat_pulldown: 'يبدأ والذراعان فوق الرأس ويشرك عضلات تثبيت الكتف.',
    hoist_chinup: 'يحمّل الكتف والذراعان فوق الرأس.',
    hoist_pullup: 'يحمّل الكتف والذراعان فوق الرأس.',
    chest_press: 'يحمّل الكتف؛ انتبه إذا ظهر نفس الألم عند رجوع المرفقين للخلف.',
    pec_deck: 'فتح الذراعين عند مستوى الكتف قد يعيد الألم.',
    captain_chair: 'الارتكاز على الساعدين يحمّل الكتفين.',
    pallof: 'تثبيت الذراعين أمام الجسم قد يثير الألم.',
    woodchopper: 'السحب القطري يحمّل الكتف إذا مرّت الذراع في مدى مؤلم.',
    stretch: 'بعض إطالات هذا اليوم ترفع الذراع أو تمدّ خلف الكتف. راجع العلامات في صور الإطالات.',
    st_shoulder: 'مدّ الذراع عبر الصدر يطيل أنسجة خلف الكتف.',
    st_chest: 'تثبيت الذراع عند مستوى الكتف قد يثير الألم.',
    st_triceps: 'الإطالة تتطلب إبقاء الذراع فوق الرأس.',
    st_lat: 'الإطالة تثبّت الذراعين في مدى مرفوع.',
    st_child: 'مدّ الذراعين للأمام طويلًا قد يثير الألم.',
    st_openbook: 'فتح الذراع أثناء دوران الجذع قد يثير الألم.',
    st_cobra: 'الارتكاز على اليدين يحمّل الكتفين.',
  };

  function addShoulderCaution(container, key) {
    const reason = shoulderCautions[key];
    if (!reason || !container || container.querySelector('.shoulder-caution')) return;
    const suspected = key === 'overhead_triceps' || key === 'cable_lateral';
    const caution = document.createElement('p');
    caution.className = 'shoulder-caution';
    const label = document.createElement('strong');
    label.textContent = suspected ? 'تنبيه الكتف · حركة مشتبه فيها' : 'تنبيه الكتف · حسب الأعراض';
    caution.append(label, ' ' + reason + (suspected ? '' : ' إذا رجع نفس الألم، خفّف أو تجاوز التمرين.'));
    const heading = container.querySelector('h4');
    if (heading) heading.after(caution);
    else container.append(caution);
  }

  function setShoulderWarnings(enabled) {
    document.documentElement.classList.toggle('hide-shoulder-cautions', !enabled);
    shoulderToggle.setAttribute('aria-pressed', String(enabled));
  }

  for (const entry of entries) {
    addShoulderCaution(document.getElementById(entry.id).querySelector('.txt'), entry.id.slice(3));
  }
  setShoulderWarnings(localStorage.getItem('barnamaji-shoulder-warnings') !== 'off');
  shoulderToggle.addEventListener('click', () => {
    const enabled = shoulderToggle.getAttribute('aria-pressed') !== 'true';
    localStorage.setItem('barnamaji-shoulder-warnings', enabled ? 'on' : 'off');
    setShoulderWarnings(enabled);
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
    const items = [...todayList.querySelectorAll('.ti')];
    const current = items.find((item) => item.classList.contains('cur'));
    if (focused && !current && items.length) focused = false;
    let visible = 0;
    for (const item of items) {
      const key = item.dataset.exercise;
      const stretchLink = key === 'stretch' ? item.querySelector('a.det') : null;
      const day = stretchLink?.hash.slice(1, 3);
      if (day && entries.some((entry) => entry.day === day.slice(1) &&
        entry.id.startsWith(day + '-st_') && shoulderCautions[entry.id.slice(3)])) {
        addShoulderCaution(item.querySelector('.today-caution-slot'), 'stretch');
      } else {
        addShoulderCaution(item.querySelector('.today-caution-slot'), key === 'stretch' ? '' : key);
      }
      const completed = item.classList.contains('ok');
      item.hidden = focused ? item !== current :
        filter === 'complete' ? !completed : filter === 'pending' && (completed || item.classList.contains('skipped'));
      if (!item.hidden) visible++;
    }
    for (const button of filters.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(!focused && button.dataset.filter === filter));
    }
    empty.hidden = !!visible || filter === 'all';
    empty.textContent = filter === 'complete' ? 'التمارين التي تكملها تظهر هنا.' : 'ما فيه تمارين متبقية في القائمة.';
    next.disabled = !current || focused;
    focus.disabled = !current;
    focus.setAttribute('aria-pressed', String(focused));
    focus.textContent = focused ? 'عرض كل التمارين' : 'وضع التركيز';
    summary.hidden = !focused || !current;
    if (focused && current) {
      summary.querySelector('strong').textContent = current.querySelector('h4').textContent;
      summary.querySelector('small').textContent = `التمرين ${items.indexOf(current) + 1} من ${items.length}`;
    }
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
    focused = false;
    filter = button.dataset.filter;
    updateToday();
  });
  focus.addEventListener('click', () => {
    focused = !focused;
    filter = 'all';
    updateToday();
    if (focused) goToCurrent();
  });
  next.addEventListener('click', () => {
    if (filter === 'complete') {
      filter = 'pending';
      updateToday();
    }
    goToCurrent();
  });

  function goToCurrent() {
    const item = todayList.querySelector('.ti.cur');
    if (!item) return;
    const heading = item.querySelector('h4');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    item.scrollIntoView({ block: 'center' });
  }

  const restPreview = document.getElementById('rest-preview');
  const restMeter = document.getElementById('rest-meter');
  const restStatus = document.getElementById('rest-status');
  const restToggle = document.getElementById('rest-toggle');
  const restReset = document.getElementById('rest-reset');
  const presets = document.querySelectorAll('.rest-presets button');
  let duration = 60;
  let remaining = duration;
  let deadline = 0;
  let ticker;

  function drawRestTimer() {
    const minutes = Math.floor(remaining / 60);
    restPreview.textContent = `${minutes}:${String(remaining % 60).padStart(2, '0')}`;
    restMeter.max = duration;
    restMeter.value = remaining;
    restToggle.textContent = deadline ? 'إيقاف مؤقت' : remaining > 0 && remaining < duration ? 'كمّل الراحة' : 'ابدأ الراحة';
  }

  function stopRestTimer() {
    deadline = 0;
    clearInterval(ticker);
  }

  function updateRestTimer() {
    remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (!remaining) {
      stopRestTimer();
      restStatus.textContent = 'انتهت الراحة. جاهز للمجموعة التالية؟';
    }
    drawRestTimer();
  }

  function resetRestTimer() {
    stopRestTimer();
    remaining = duration;
    restStatus.textContent = 'جاهز';
    drawRestTimer();
  }

  for (const preset of presets) {
    preset.addEventListener('click', () => {
      duration = Number(preset.dataset.rest);
      for (const button of presets) button.setAttribute('aria-pressed', String(button === preset));
      resetRestTimer();
    });
  }
  restToggle.addEventListener('click', () => {
    if (deadline) {
      updateRestTimer();
      stopRestTimer();
      if (remaining) restStatus.textContent = 'متوقف مؤقتًا';
    } else {
      if (!remaining) remaining = duration;
      deadline = Date.now() + remaining * 1000;
      restStatus.textContent = 'وقت الراحة';
      ticker = setInterval(updateRestTimer, 250);
    }
    drawRestTimer();
  });
  restReset.addEventListener('click', resetRestTimer);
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
