(() => {
  const svgNS = 'http://www.w3.org/2000/svg';
  const cards = document.querySelectorAll('.ex');
  const zoom = document.getElementById('zoom');
  const zoomFigure = document.getElementById('zf');
  const closeButton = document.getElementById('zc');
  const controls = [...document.querySelectorAll('[data-motion-controls]')];
  const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
  const players = new Map();
  let speed = 1;
  let activePlayer;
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

  // The plate uses the same joints as the performance diagram. The
  // muscle belly and its fibers move as one shape around those joints.
  function muscle(parent, tone, width) {
    const part = element('g', { class: 'plate-limb' }, parent);
    element('path', {
      class: 'sk',
      d: 'M -0.06,0 Q .12,-.42 .38,-.48 Q .68,-.55 .94,-.13 Q 1.06,0 .97,.15 Q .7,.47 .43,.43 Q .13,.36 -.06,0 Z',
    }, part);
    element('path', {
      class: tone,
      d: 'M .06,0 Q .26,-.49 .54,-.37 Q .8,-.26 .91,-.04 Q .65,.37 .38,.31 Q .2,.23 .06,0 Z',
    }, part);
    element('path', {
      class: 'plate-fiber',
      d: 'M .16,-.03 Q .5,-.29 .85,-.06 M .15,.03 Q .5,-.1 .84,-.02 M .18,.09 Q .53,.15 .78,.06',
    }, part);
    return (a, b) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      part.setAttribute('transform', `translate(${a.join(' ')}) rotate(${angle}) scale(${Math.hypot(dx, dy)} ${width})`);
    };
  }

  function shapeDeltoids(figure, symmetrical) {
    for (const oval of figure.querySelectorAll('ellipse.hp, ellipse.hs, ellipse.hpf, ellipse.hsf')) {
      // Some views animate the center. Retain those native coordinates.
      if (oval.querySelector('animate')) continue;
      const { cx, cy, rx, ry } = oval;
      const group = element('g', {
        class: 'plate-deltoid',
        transform: `translate(${cx.baseVal.value} ${cy.baseVal.value}) scale(${symmetrical && cx.baseVal.value > 130 ? -rx.baseVal.value : rx.baseVal.value} ${ry.baseVal.value})`,
      });
      oval.replaceWith(group);
      element('path', { class: oval.getAttribute('class'),
        d: 'M -1,-.03 Q -.89,-.81 -.24,-.94 Q .45,-1.04 .92,-.49 Q 1.04,-.19 .86,.1 Q .54,.33 .14,1 Q -.2,.78 -.45,.49 Q -.91,.37 -1,-.03 Z',
      }, group);
      element('path', { class: 'plate-fiber',
        d: 'M -.75,-.22 Q -.3,-.13 .12,.78 M -.42,-.62 Q .02,-.32 .19,.57 M .08,-.71 Q .31,-.35 .31,.32 M .56,-.47 Q .56,-.15 .41,.19',
      }, group);
    }
  }

  function pecFibers(figure) {
    const pectorals = [...figure.querySelectorAll('path.hp')];
    const torso = figure.querySelector('path.sk[d^="M108.0,72.0"]');
    torso?.setAttribute('d', 'M108,72 Q116,68 125,69 Q130,74 135,69 Q144,68 152,72 C151,84 148,92 145,101 Q141,111 144,122 Q150,129 144,133 Q137,139 130,132 Q123,139 116,133 Q110,129 116,122 Q119,111 115,101 C112,92 109,84 108,72 Z');
    const head = figure.querySelector('ellipse[cx="130.0"][cy="52.0"]');
    head?.replaceWith(element('path', {
      class: 'sk',
      d: 'M120.5,50 C119.5,44 124,40 130,40 C136,40 140.5,44 139.5,50 L138.8,55 Q137.4,61 132,63 Q130,64 128,63 Q122.6,61 121.2,55 Z',
    }));
    const poses = [
      'M129,75 Q122,73 113,75 Q116,83 121,86 Q125,87 129,82 Z',
      'M129,74 Q121,72 115,76 Q116,84 122,87 Q127,87 129,83 Z',
    ];
    const fiberPoses = [
      'M115,76 Q122,74 128,76 M116,78 Q122,77 128,78 M117,80 Q122,80 128,80 M119,82 Q123,83 127,82 M121,84 Q124,85 126,84',
      'M116,76 Q122,73 128,75 M117,78 Q122,76 128,77 M117,80 Q123,79 128,79 M119,83 Q124,82 128,81 M121,85 Q125,85 128,83',
    ];
    const armTiming = figure.querySelector('path.sk animate[attributeName="d"]');
    const abdominalWalls = [...figure.querySelectorAll('path.mus')].filter((path) =>
      path.getAttribute('d').startsWith('M125.8,89.0') || path.getAttribute('d').startsWith('M134.2,89.0')
    );
    for (const [index, wall] of abdominalWalls.entries()) {
      wall.nextElementSibling.remove();
      wall.setAttribute('d', 'M121,89 Q126,89 129,91 L129,98 Q124,99 121,97 Z M121,99 Q125,100 129,100 L129,107 Q124,108 122,106 Z M122,108 Q125,110 129,109 L129,117 Q126,118 123,115 Z M123,117 Q126,119 129,119 L129,127 Q126,128 124,124 Z');
      if (index === 1) wall.setAttribute('transform', 'translate(260 0) scale(-1 1)');
    }
    const keys = '0;.25;.35;.91;1';
    pectorals.forEach((path, index) => {
      const fibers = path.nextElementSibling;
      if (!fibers?.classList.contains('fibp')) return;
      if (index === 1) {
        for (const node of [path, fibers]) node.setAttribute('transform', 'translate(260 0) scale(-1 1)');
      }
      for (const [node, [open, closed]] of [[path, poses], [fibers, fiberPoses]]) {
        node.setAttribute('d', open);
        element('animate', {
          attributeName: 'd', dur: armTiming.getAttribute('dur'), repeatCount: 'indefinite',
          keyTimes: keys, values: [open, closed, closed, open, open].join(';'),
        }, node);
      }
    });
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
      thigh: muscle(scene, elliptical ? (near ? 'hp' : 'hpf') : 'hs', near ? 16 : 12),
      shin: muscle(scene, elliptical ? 'hs' : (near ? 'hp' : 'hpf'), near ? 11 : 8),
      foot: muscle(scene, 'mus', 6),
      pedal: line(scene, 'frame', 5),
      arm: muscle(scene, elliptical ? 'hs' : 'mus', 9),
      forearm: muscle(scene, 'mus', 7),
      handle: line(scene, 'frame', 4),
    }));
    const trunk = muscle(scene, 'mus', 28);
    const neck = muscle(scene, 'mus', 11);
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

  function pulldown(svg) {
    svg.setAttribute('viewBox', '40 5 180 190');
    svg.setAttribute('aria-label', 'السحب الأمامي العالي من الخلف، عضلات الظهر العريضة بالأحمر');
    const scene = element('g', { class: 'pulldown-diagram' }, svg);
    const equipment = element('g', {}, scene);
    line(equipment, 'frame', 1)([130, 10], [130, 17]);
    element('circle', { cx: 130, cy: 15, r: 4, class: 'pulldown-pulley' }, equipment);
    line(equipment, 'floor', 1)([50, 185], [210, 185]);
    line(equipment, 'frame', 1)([130, 150], [130, 185]);
    element('path', { class: 'padsoft', d: 'M102,142 Q130,138 158,142 L157,150 Q130,155 103,150 Z' }, equipment);
    const cable = line(equipment, 'cable', 1.2);
    const hips = element('g', {}, scene);
    for (const side of [-1, 1]) {
      const leg = element('g', { transform: `translate(130 0) scale(${side} 1)` }, hips);
      element('path', {class: 'sk', d: 'M9,125 Q20,120 28,131 Q35,142 26,156 Q24,167 22,176 Q29,179 25,183 L12,183 Q9,181 12,175 Q12,165 15,154 Q8,145 9,125 Z'}, leg);
      element('path', {class: 'mus', d: 'M18,153 Q25,157 20,173 Q15,176 15,172 Q15,162 18,153 Z M13,131 Q24,127 26,136 Q26,144 17,148 Q11,141 13,131 Z'}, leg);
    }
    const arms = [-1, 1].map((side) => {
      const layer = element('g', {}, scene);
      return { side, upper: muscle(layer, 'hs', 13), lower: muscle(layer, 'hs', 10) };
    });
    const torso = element('g', {}, scene);
    element('path', { class: 'sk', d: 'M98,77 Q105,69 121,68 L124,60 L136,60 L139,68 Q155,69 162,77 Q160,91 154,103 Q146,118 148,129 Q151,137 143,142 L117,142 Q109,137 112,129 Q114,118 106,103 Q100,91 98,77 Z' }, torso);
    element('path', { class: 'sk', d: 'M119,55 Q117,43 124,39 Q130,35 136,39 Q143,43 141,55 Q140,62 135,64 L125,64 Q120,61 119,55 Z' }, torso);
    element('path', { class: 'hair', d: 'M119,53 Q116,45 124,39 Q130,34 137,39 Q144,44 141,53 L138,50 Q136,56 130,56 Q124,56 122,50 Z' }, torso);
    const lats = [-1, 1].map((side) => {
      const flank = element('g', { transform: `translate(130 0) scale(${side} 1)` }, torso);
      element('path', { class: 'mus', d: 'M1,69 Q4,65 6,62 Q10,72 23,74 Q17,76 15,84 Q9,89 1,100 Z M2,106 Q8,110 12,121 Q14,128 11,134 Q5,129 2,125 Z' }, flank);
      element('path', { class: 'hs', d: 'M24,74 Q28,72 32,77 Q34,83 28,88 Q26,85 21,82 Q22,77 24,74 Z' }, flank);
      const lat = element('path', { class: 'hp' }, flank);
      const fibers = element('path', { class: 'fibp' }, flank);
      return (effort) => {
        const top = 86 + 6 * effort;
        const edge = 27 + 2 * effort;
        lat.setAttribute('d', `M ${edge},${top} Q 26,97 21,110 Q 15,122 6,128 Q 10,118 9,109 Q 11,101 14,97 Q 21,95 ${edge},${top} Z`);
        fibers.setAttribute('d', `M ${edge - 1},${top + 3} Q 18,102 12,121 M ${edge - 3},${top + 5} Q 20,106 14,117 M ${edge - 5},${top + 7} Q 16,104 14,111`);
      };
    });
    element('path', { class: 'abl', d: 'M130,65 Q128,94 130,129 M116,130 Q123,135 130,132 Q137,135 144,130' }, torso);
    const bar = element('path', { class: 'pulldown-bar' }, scene);
    scene.insertBefore(bar, torso);
    const grips = [-1, 1].map(() => element('rect', { width: 8, height: 5, rx: 2.3, class: 'sk' }, scene));
    const ease = (t) => t * t * (3 - 2 * t);
    return (time) => {
      const effort = time < 1.25 ? ease(time / 1.25) : time <= 1.8 ? 1 : ease(Math.max(0, (4.2 - time) / 2.4));
      const barY = 29 + 50 * effort;
      cable([130, 15], [130, barY]);
      bar.setAttribute('d', `M 72,${barY + 4} L 81,${barY} H 179 L 188,${barY + 4}`);
      arms.forEach(({ side, upper, lower }, index) => {
        const shoulder = [130 + side * 26, 78];
        const wrist = [130 + side * 47, barY + 2];
        const elbow = joint(shoulder, wrist, 27, 29, side);
        upper(shoulder, elbow);
        lower(elbow, wrist);
        grips[index].setAttribute('x', wrist[0] - 4);
        grips[index].setAttribute('y', wrist[1] - 2);
        lats[index](effort);
      });
    };
  }

  function mount(svg) {
    const reference = svg.querySelector('use')?.getAttribute('href');
    if (!reference?.startsWith('#mv-')) return;
    const source = document.getElementById(reference.slice(1));
    if (!source) return;
    svg.replaceChildren();
    svg.classList.add('anatomical-plate');
    svg.pauseAnimations();
    const walking = source.id === 'mv-treadmill';
    const elliptical = source.id === 'mv-elliptical';
    let render;
    let duration;
    if (source.id === 'mv-lat_pulldown') {
      render = pulldown(svg);
      duration = 4.2;
    } else if (walking || elliptical) {
      render = cardio(svg, elliptical);
      duration = elliptical ? 1.65 : 1.2;
    } else {
      const figure = source.cloneNode(true);
      figure.removeAttribute('id');
      const pecDeck = source.id === 'mv-pec_deck';
      shapeDeltoids(figure, pecDeck);
      if (pecDeck) {
        pecFibers(figure);
        svg.setAttribute('viewBox', '34 22 192 172');
      }
      svg.append(figure);
      duration = parseFloat(figure.querySelector('animate')?.getAttribute('dur')) || 3.6;
      render = (time) => svg.setCurrentTime(time);
    }
    const player = { svg, time: 0, duration, render, playing: false };
    players.set(svg, player);
    render(0);
    if (!svg.closest('#zoom')) {
      const transport = document.createElement('div');
      transport.className = 'plate-transport';
      const play = document.createElement('button');
      play.type = 'button';
      play.addEventListener('click', () => toggle(player));
      const seek = document.createElement('input');
      seek.type = 'range';
      seek.min = '0';
      seek.max = String(duration);
      seek.step = '0.01';
      seek.value = '0';
      seek.setAttribute('aria-label', 'موضع الحركة');
      seek.addEventListener('input', () => {
        if (activePlayer) stop(activePlayer);
        player.time = Number(seek.value);
        player.render(player.time);
        showPlayer(player);
      });
      transport.append(play, seek);
      svg.after(transport);
      player.play = play;
      player.seek = seek;
      showPlayer(player);
    }
    if (svg.classList.contains('tan')) {
      const legend = document.createElement('div');
      legend.className = 'motion-legend plate-legend';
      const stretch = source.id.startsWith('mv-st_');
      legend.innerHTML = stretch
        ? '<span class="primary">موضع الإطالة الأساسي</span><span class="secondary">موضع الإطالة الثانوي</span>'
        : '<span class="primary">عضلة أساسية</span><span class="secondary">عضلة مساعدة</span>';
      svg.parentElement.querySelector('.plate-transport').after(legend);
    }
  }

  function refresh() {
    for (const svg of document.querySelectorAll('.vm.on svg.an, .ttip .tan, #zf svg.an')) {
      if (!players.has(svg) && svg.getClientRects().length) mount(svg);
    }
    for (const svg of players.keys()) {
      if (!svg.isConnected) players.delete(svg);
    }
    if (activePlayer && (!activePlayer.svg.isConnected || !activePlayer.svg.getClientRects().length)) {
      stop(activePlayer);
    }
  }

  function showPlayer(player) {
    if (!player.play) return;
    player.play.textContent = player.playing ? 'إيقاف' : (player.time >= player.duration ? 'إعادة العرض' : 'تشغيل الحركة');
    player.play.setAttribute('aria-pressed', String(player.playing));
    player.seek.value = String(player.time);
  }

  function stop(player) {
    player.playing = false;
    if (activePlayer === player) activePlayer = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = undefined;
    showPlayer(player);
    updateControls();
  }

  function toggle(player) {
    if (!player) return;
    if (player.playing) {
      stop(player);
      return;
    }
    if (activePlayer) stop(activePlayer);
    if (player.time >= player.duration) player.time = 0;
    activePlayer = player;
    player.playing = true;
    showPlayer(player);
    updateControls();
    frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    const player = activePlayer;
    if (!player) return;
    const delta = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, 0.05);
    previousTime = now;
    player.time = Math.min(player.duration, player.time + delta * speed);
    player.render(player.time);
    showPlayer(player);
    if (player.time >= player.duration) stop(player);
    else frame = requestAnimationFrame(tick);
  }

  function updateControls() {
    for (const bar of controls) {
      const button = bar.querySelector('button');
      const playing = bar.closest('#zoom') ? activePlayer?.svg.closest('#zoom') : activePlayer;
      button.textContent = playing ? 'إيقاف الحركة' : 'تشغيل الحركة';
      button.setAttribute('aria-pressed', String(!playing));
      bar.querySelector('select').value = String(speed);
    }
  }

  for (const bar of controls) {
    bar.innerHTML = '<button type="button">إيقاف الحركة</button><label>السرعة <select>' +
      speeds.map((rate) => `<option value="${rate}">${rate}×</option>`).join('') + '</select></label>';
    bar.querySelector('button').addEventListener('click', () => {
      const modal = bar.closest('#zoom');
      const candidates = [...players.values()].filter(({ svg }) => {
        if (modal) return modal.contains(svg);
        const rect = svg.getBoundingClientRect();
        return rect.height && rect.bottom > 0 && rect.top < innerHeight;
      });
      toggle(modal ? candidates[0] : activePlayer || candidates[0]);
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
    if (activePlayer) stop(activePlayer);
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
    if (activePlayer?.svg.closest('#zoom')) stop(activePlayer);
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
  updateRoute();
  updateControls();
})();
