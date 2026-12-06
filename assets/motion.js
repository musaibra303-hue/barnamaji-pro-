(() => {
  const svgNS = 'http://www.w3.org/2000/svg';
  const cards = document.querySelectorAll('.ex');
  const zoom = document.getElementById('zoom');
  const zoomFigure = document.getElementById('zf');
  const closeButton = document.getElementById('zc');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = [...document.querySelectorAll('[data-motion-controls]')];
  const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
  const players = new Map();
  let speed = 1;
  let paused = reduced.matches;
  let frame = 0;
  let previousTime;
  let trigger;

  try {
    const saved = Number(localStorage.getItem('barnamaji-pro-speed'));
    if (speeds.includes(saved)) speed = saved;
  } catch {}

  function element(name, attributes = {}, parent) {
    const node = document.createElementNS(svgNS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent?.append(node);
    return node;
  }

  function line(parent, className, thickness) {
    const shape = element('line', { class: className, 'stroke-width': thickness, 'stroke-linecap': 'round' }, parent);
    return (a, b) => {
      shape.setAttribute('x1', a[0]);
      shape.setAttribute('y1', a[1]);
      shape.setAttribute('x2', b[0]);
      shape.setAttribute('y2', b[1]);
    };
  }

  // Solve the knee/elbow from its two endpoints and fixed segment lengths.
  function joint(anchor, endpoint, upper, lower, side) {
    const dx = endpoint[0] - anchor[0];
    const dy = endpoint[1] - anchor[1];
    const distance = Math.hypot(dx, dy);
    const projection = (distance ** 2 + upper ** 2 - lower ** 2) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upper ** 2 - projection ** 2)) * side;
    return [
      anchor[0] + (dx * projection - dy * height) / distance,
      anchor[1] + (dy * projection + dx * height) / distance,
    ];
  }

  function cardio(svg, elliptical) {
    const scene = element('g', {}, svg);
    line(scene, 'floor', 1)([12, 186], [248, 186]);
    line(scene, 'frame', 6)([42, 180], [220, 180]);
    line(scene, 'frame', 5)([216, 178], [194, 62]);
    line(scene, 'frame', 4)([188, 66], [206, 58]);
    const belt = line(scene, 'pro-belt', 2);
    if (!elliptical) {
      line(scene, 'pad', 7)([49, 174], [207, 174]);
      belt([52, 170], [204, 170]);
    }
    const limbs = [0, 1].map((near) => ({
      thigh: line(scene, near ? 'hp' : 'hpf', near ? 13 : 10),
      shin: line(scene, near ? (elliptical ? 'hs' : 'hp') : 'hsf', near ? 9 : 7),
      foot: line(scene, 'pad', 5),
      pedal: line(scene, 'frame', 5),
      arm: line(scene, elliptical ? 'hs' : 'mus', 8),
      forearm: line(scene, 'mus', 6),
      handle: line(scene, 'frame', 4),
    }));
    const trunk = line(scene, 'mus', 23);
    const neck = line(scene, 'mus', 10);
    const head = element('ellipse', { rx: 9, ry: 12, class: 'pro-joint' }, scene);
    const dash = scene.querySelector('.pro-belt');
    return (time) => {
      const cycle = time / (elliptical ? 1.65 : 1.2);
      const wobble = elliptical ? 0 : 2 * Math.cos(cycle * Math.PI * 4);
      const hip = [122, 101 + wobble];
      const shoulder = [132, 60 + wobble];
      limbs.forEach((limb, index) => {
        const phase = (cycle + index / 2) % 1;
        const angle = phase * Math.PI * 2;
        // Contact on the walking belt occupies 60% of the stride.
        const stance = phase < 0.6;
        const swing = (phase - 0.6) / 0.4;
        const ankle = elliptical
          ? [124 + 23 * Math.cos(angle), 154 + 8 * Math.sin(angle)]
          : [stance ? 142 - 40 * phase / 0.6 : 102 + 40 * swing, 165 - (stance ? 0 : 19 * Math.sin(Math.PI * swing))];
        const knee = joint(hip, ankle, 34, 35, -1);
        const wrist = elliptical
          ? [165 - 14 * Math.cos(angle), 67 - 5 * Math.cos(angle)]
          : [137 - 18 * Math.cos(angle), 88 + 5 * Math.cos(angle)];
        const elbow = joint(shoulder, wrist, 23, 22, 1);
        limb.thigh(hip, knee);
        limb.shin(knee, ankle);
        limb.foot([ankle[0] - 4, ankle[1] + 3], [ankle[0] + 12, ankle[1] + 4]);
        limb.arm(shoulder, elbow);
        limb.forearm(elbow, wrist);
        if (elliptical) {
          limb.pedal([ankle[0] - 10, ankle[1] + 7], [ankle[0] + 18, ankle[1] + 7]);
          limb.handle(wrist, [194, 106]);
        }
      });
      trunk(hip, shoulder);
      neck(shoulder, [137, 43 + wobble]);
      head.setAttribute('cx', 138);
      head.setAttribute('cy', 36 + wobble);
      if (dash) dash.style.strokeDashoffset = String(23 * (cycle % 1));
    };
  }

  function mount(svg) {
    const reference = svg.querySelector('use')?.getAttribute('href');
    if (!reference?.startsWith('#mv-')) return;
    const source = document.getElementById(reference.slice(1));
    if (!source) return;
    svg.replaceChildren();
    svg.pauseAnimations();
    const walking = source.id === 'mv-treadmill';
    const elliptical = source.id === 'mv-elliptical';
    let render;
    if (walking || elliptical) {
      render = cardio(svg, elliptical);
    } else {
      const figure = source.cloneNode(true);
      figure.removeAttribute('id');
      svg.append(figure);
      render = (time) => svg.setCurrentTime(time);
    }
    players.set(svg, { time: 0, render });
    render(0);
  }

  function refresh() {
    for (const svg of document.querySelectorAll('.vm.on svg.an, .ttip .tan, #zf svg.an')) {
      if (!players.has(svg) && svg.getClientRects().length) mount(svg);
    }
    for (const svg of players.keys()) {
      if (!svg.isConnected) players.delete(svg);
    }
    if (!paused && !frame) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    const delta = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, 0.05);
    previousTime = now;
    let active = false;
    for (const [svg, player] of players) {
      const rect = svg.getBoundingClientRect();
      if (!rect.height || rect.bottom < 0 || rect.top > innerHeight) continue;
      active = true;
      player.time += delta * speed;
      player.render(player.time);
    }
    frame = active && !paused ? requestAnimationFrame(tick) : 0;
    if (!frame) previousTime = undefined;
  }

  function updateControls() {
    for (const bar of controls) {
      const button = bar.querySelector('button');
      button.textContent = paused ? 'تشغيل الحركة' : 'إيقاف الحركة';
      button.setAttribute('aria-pressed', String(paused));
      bar.querySelector('select').value = String(speed);
    }
    if (paused) {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = undefined;
    } else {
      refresh();
    }
  }

  for (const bar of controls) {
    bar.innerHTML = '<button type="button">إيقاف الحركة</button><label>السرعة <select>' +
      speeds.map((rate) => `<option value="${rate}">${rate}×</option>`).join('') + '</select></label>';
    bar.querySelector('button').addEventListener('click', () => {
      paused = !paused;
      updateControls();
    });
    bar.querySelector('select').addEventListener('change', (event) => {
      speed = Number(event.target.value);
      try { localStorage.setItem('barnamaji-pro-speed', String(speed)); } catch {}
      updateControls();
    });
  }

  function open(card, button) {
    const figure = card.querySelector('.view.on svg');
    if (!figure) return;
    const copy = figure.cloneNode(true);
    if (figure.classList.contains('an') && players.has(figure)) {
      const key = card.dataset.motion;
      copy.replaceChildren(element('use', { href: '#mv-' + key }));
    }
    zoomFigure.replaceChildren(copy);
    document.getElementById('zt').textContent = card.querySelector('h4').textContent;
    trigger = button;
    zoom.classList.add('open');
    const background = [...document.body.children].filter((node) => node !== zoom && !node.inert);
    background.forEach((node) => { node.inert = true; });
    zoom.addEventListener('diagram-close', () => {
      background.forEach((node) => { node.inert = false; });
    }, { once: true });
    refresh();
    closeButton.focus();
  }

  function close() {
    if (!zoom.classList.contains('open')) return;
    zoom.classList.remove('open');
    zoomFigure.replaceChildren();
    refresh();
    zoom.dispatchEvent(new Event('diagram-close'));
    trigger.focus();
  }

  document.getElementById('mv-chest_press').ownerSVGElement.pauseAnimations();

  for (const card of cards) {
    const movement = card.querySelector('.vm use');
    if (!movement) continue;
    card.dataset.motion = movement.getAttribute('href').slice(4);
    const muscles = card.querySelector('.va');
    muscles.querySelector('svg').removeAttribute('aria-hidden');
    muscles.querySelector('svg').setAttribute('role', 'img');
    muscles.querySelector('svg').setAttribute('aria-label',
      [...card.querySelectorAll('.chips span')].map((chip) =>
        (chip.classList.contains('cp') ? 'أساسية: ' : 'مساعدة: ') + chip.textContent
      ).join('، '));
    const legend = document.createElement('div');
    legend.className = 'motion-legend';
    const stretch = card.dataset.motion.startsWith('st_');
    legend.innerHTML = stretch
      ? '<span class="primary">موضع الإطالة الأساسي</span><span class="secondary">موضع الإطالة الثانوي</span>'
      : '<span class="primary">عضلات أساسية</span><span class="secondary">عضلات مساعدة</span>';
    card.querySelector('.pic').append(legend);
    const buttons = card.querySelectorAll('.tb');
    for (const button of buttons) {
      button.addEventListener('click', () => {
        for (const tab of buttons) {
          tab.classList.toggle('on', tab === button);
          tab.setAttribute('aria-pressed', String(tab === button));
        }
        card.querySelector('.va').classList.toggle('on', button.dataset.v === 'a');
        card.querySelector('.vm').classList.toggle('on', button.dataset.v === 'm');
        refresh();
      });
    }
    const magnify = card.querySelector('.diagram-zoom');
    magnify.addEventListener('click', () => open(card, magnify));
    card.querySelectorAll('.view').forEach((view) => view.addEventListener('click', () => open(card, magnify)));
  }

  closeButton.addEventListener('click', close);
  zoom.addEventListener('click', (event) => { if (event.target === zoom) close(); });
  zoom.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const focusable = [...zoom.querySelectorAll('button, select')].filter((item) => item.getClientRects().length);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  function updateRoute() {
    document.querySelectorAll('.mdays a').forEach((link) => {
      if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    refresh();
  }
  document.addEventListener('click', (event) => {
    if (event.target.closest('#tbody .tipb')) refresh();
  });
  new MutationObserver(refresh).observe(document.getElementById('tbody'), { childList: true });
  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('hashchange', updateRoute);
  const libraryHeader = document.querySelector('.mhead');
  const measureHeader = () => {
    document.documentElement.style.setProperty('--library-offset', libraryHeader.offsetHeight + 12 + 'px');
  };
  new ResizeObserver(measureHeader).observe(libraryHeader);
  measureHeader();
  reduced.addEventListener('change', (event) => {
    paused = event.matches;
    updateControls();
  });
  updateRoute();
  updateControls();
})();
