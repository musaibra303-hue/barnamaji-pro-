const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium, webkit, devices } = require('playwright');

const basePath = '/barnamaji-pro-/';
const contentTypes = {
  '.html': 'text/html;charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
};
const server = http.createServer(async (req, res) => {
  const requested = new URL(req.url, 'http://localhost').pathname;
  const file = requested.slice(basePath.length) || 'index.html';
  if (!requested.startsWith(basePath) || !/^(?:(?:assets|fonts|gym|icons)\/[\w.-]+|index\.html|sw\.js|manifest\.webmanifest)$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await fs.readFile(path.join(__dirname, '..', file));
    res.writeHead(200, { 'Content-Type': contentTypes[path.extname(file)] }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});

async function catalog(page, address) {
  await page.goto(address + '#d1');
  const coverage = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((item) => item.id);
    const cards = [...document.querySelectorAll('.ex')];
    return {
      total: cards.length,
      distinct: new Set(cards.map((card) => card.dataset.motion)).size,
      duplicates: ids.filter((id, index) => ids.indexOf(id) !== index),
      invalid: cards.filter((card) => !document.getElementById('mv-' + card.dataset.motion) ||
        !card.querySelector('.va .ap') || !card.querySelector('.motion-legend') ||
        [...card.querySelectorAll('svg use')].some((use) =>
          !document.getElementById(use.getAttribute('href').slice(1)))).length,
    };
  });
  assert.deepEqual(coverage, { total: 88, distinct: 46, duplicates: [], invalid: 0 });
  for (let day = 1; day <= 6; day++) {
    await page.goto(address + '#d' + day);
    await page.locator('#d' + day + ' .ex').first().waitFor({ state: 'visible' });
    const count = await page.evaluate((dayNumber) => {
      const all = [...document.querySelectorAll('#d' + dayNumber + ' .ex')];
      for (const card of all) {
        const tab = card.querySelector('[data-v=m]');
        tab.click();
        const motion = card.querySelector('.vm.on svg');
        if (card.querySelectorAll('.technique-steps button').length !== 3) throw Error('Missing technique stages');
        if (!motion.classList.contains('anatomical-plate') || motion.firstElementChild?.tagName.toLowerCase() !== 'g') {
          throw Error('Missing motion ' + card.dataset.motion);
        }
        if (motion.querySelector('animate, animateTransform')) {
          // Native SVG must accept and advance the timeline for every pose template.
          motion.setCurrentTime(0.75);
          if (Math.abs(motion.getCurrentTime() - 0.75) > 0.05) throw Error('Invalid timeline');
        } else if (card.dataset.motion === 'lat_pulldown') {
          const cable = motion.querySelector('.cable');
          const start = Number(cable.getAttribute('y2'));
          const seek = card.querySelector('.plate-transport input');
          seek.value = '1.25';
          seek.dispatchEvent(new Event('input'));
          if (Number(cable.getAttribute('y2')) - start < 45) throw Error('Pulldown must lower the bar');
          seek.value = '4.2';
          seek.dispatchEvent(new Event('input'));
          if (Number(cable.getAttribute('y2')) !== start) throw Error('Pulldown must return to its starting position');
        } else if (!motion.querySelector('.human-head') || !motion.querySelector('.plate-fiber')) {
          throw Error('Missing anatomical cardio rig');
        }
        if (!motion.querySelector('[data-detail-diagram], .human-head .head-details')) throw Error('Missing illustrated human figure');
        if (card.dataset.motion === 'pec_deck') {
          const pectorals = [...motion.querySelectorAll('.hp animate[attributeName="d"]')];
          if (pectorals.length !== 2 || pectorals.some((track) => new Set(track.getAttribute('values').split(';')).size < 2)) {
            throw Error('Pectoral contours must move through the fly');
          }
        }
        card.querySelector('[data-v=a]').click();
      }
      return all.length;
    }, day);
    assert(count > 0);
  }
  return coverage;
}

async function flows(browser, device, address) {
  const context = await browser.newContext({ ...device, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await context.newPage();
  const profile = `${browser.browserType().name()} / ${device.viewport.width}px`;
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(15000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let done;
  try {
    done = await catalog(page, address);
    console.log(`${profile}: catalog verified`);
    await page.goto(address + '#d1');
    const card = page.locator('#d1 .ex').first();
    await card.locator('[data-v=m]').click();
    await card.locator('.diagram-zoom').click();
    assert(await page.locator('#zoom.open .zf svg').isVisible());
    const zoom = page.locator('#zoom');
    const current = () => zoom.locator('svg').evaluate((svg) => svg.getCurrentTime());
    assert.equal(await zoom.locator('.motion-controls button').getAttribute('aria-pressed'), 'true');
    await zoom.locator('select').selectOption('2');
    await zoom.locator('.motion-controls button').click();
    await page.waitForFunction(() => document.querySelector('#zf svg').getCurrentTime() > 0.15);
    await zoom.locator('.motion-controls button').click();
    const frozen = await current();
    await page.waitForTimeout(125);
    assert.equal(await current(), frozen);
    await page.keyboard.press('Escape');
    assert(await card.locator('.diagram-zoom').evaluate((button) => button === document.activeElement));
    await page.locator('#ph2').click();
    assert.equal(await page.locator('#ph2').getAttribute('aria-pressed'), 'true');
    await page.locator('#ph1').click();

    await page.goto(address + '#today');
    await page.locator('#tdsel button').first().waitFor();
    assert.equal(await page.locator('#tdsel button').count(), 6);
    const selectedDay = await page.locator('#tdsel [aria-pressed=true]').getAttribute('data-d');
    const firstWorkout = page.locator('#tbody .ti').first();
    const skip = firstWorkout.getByRole('checkbox', { name: 'لم يتم عمل التمرين' });
    assert.equal(await page.locator('#tbody .ti').count(),
      await page.locator('#tbody').getByRole('checkbox', { name: 'لم يتم عمل التمرين' }).count());
    const progress = await page.locator('#tfc').textContent();
    await skip.click();
    assert.equal(await skip.isChecked(), true);
    assert.equal(await firstWorkout.locator('.sb').first().isDisabled(), true);
    assert.equal(await firstWorkout.evaluate((item) => item.classList.contains('cur')), false);
    assert.equal(await page.locator('#tfc').textContent(), progress);
    await page.reload();
    await page.locator(`#tdsel [data-d="${selectedDay}"]`).click();
    assert.equal(await skip.isChecked(), true);
    await page.getByRole('button', { name: 'المتبقي', exact: true }).click();
    assert.equal(await firstWorkout.isVisible(), false);
    await page.getByRole('button', { name: 'الكل', exact: true }).click();
    await skip.click();
    assert.equal(await skip.isChecked(), false);
    assert.equal(await firstWorkout.locator('.sb').first().isEnabled(), true);
    const focus = page.locator('#today-focus');
    await focus.click();
    assert.equal(await focus.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#tbody .ti:visible').count(), 1);
    await page.locator('#focus-summary').waitFor();
    await focus.click();
    assert(await page.locator('#tbody .ti:visible').count() > 1);

    await page.locator('.rest-panel summary').click();
    await page.locator('.rest-presets [data-rest="45"]').click();
    assert.equal(await page.locator('#rest-preview').textContent(), '0:45');
    await page.locator('#rest-toggle').click();
    assert.equal(await page.locator('#rest-status').textContent(), 'وقت الراحة');
    await page.locator('#rest-toggle').click();
    assert.equal(await page.locator('#rest-status').textContent(), 'متوقف مؤقتًا');
    await page.locator('#rest-reset').click();
    assert.equal(await page.locator('#rest-preview').textContent(), '0:45');
    await page.locator('.rest-panel summary').click();
    assert.equal(await page.locator('.app-dock [aria-current=page]').getAttribute('href'), '#today');
    await page.getByRole('button', { name: 'المكتمل', exact: true }).click();
    await page.locator('#today-empty').waitFor();
    assert.equal(await page.locator('#tbody .ti:visible').count(), 0);
    await page.locator('#today-next').click();
    assert.equal(await page.getByRole('button', { name: 'المتبقي', exact: true }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'الكل', exact: true }).click();
    const shoulderToggle = page.locator('#shoulder-warnings');
    for (const day of await page.locator('#tdsel button').all()) {
      await day.click();
      const number = await day.getAttribute('data-d');
      assert(await page.locator('#tbody .ti').count() > 0);
      const warningCards = await page.locator(`#d${number} .ex:has(.shoulder-caution)`)
        .evaluateAll((cards) => cards.map((card) => card.id.slice(3)).sort());
      const warningToday = await page.locator('#tbody .ti:has(.shoulder-caution)')
        .evaluateAll((items) => items.map((item) => item.dataset.exercise).sort());
      const hasMarkedStretch = warningCards.some((key) => key.startsWith('st_'));
      const expected = warningCards.filter((key) => !key.startsWith('st_') && key !== 'stretch');
      if (hasMarkedStretch) expected.push('stretch');
      assert.deepEqual(warningToday, expected.sort());
    }
    await page.locator('#tdsel [data-d="1"]').click();
    for (const key of ['overhead_triceps', 'cable_lateral']) {
      assert.match(await page.locator(`#tbody [data-exercise=${key}] .shoulder-caution`).textContent(), /حركة مشتبه فيها/);
    }
    await shoulderToggle.click();
    assert.equal(await page.locator('#tbody .shoulder-caution:visible').count(), 0);
    await page.reload();
    assert.equal(await shoulderToggle.getAttribute('aria-pressed'), 'false');
    await shoulderToggle.click();
    for (const day of [1, 4]) {
      await page.locator(`#tdsel [data-d="${day}"]`).click();
      const pushdown = page.locator(`#tbody .ti:has(a[href="#d${day}-rope_pushdown"])`);
      assert.equal(await pushdown.locator('h4').textContent(), 'ترايسبس بالحبل');
      assert.equal(await pushdown.locator('.tth img').getAttribute('src'), 'gym/24-dyton-multistation-rope.jpg');
      assert.equal(await page.locator('#tbody .ti').filter({ hasText: /غطس/ }).count(), 0);
    }
    await page.locator('#tdsel [data-d="2"]').click();
    const pullup = page.locator('#tbody .ti').filter({ hasText: 'عقلة على برج Hoist' });
    assert.equal(await pullup.locator('.tth img').getAttribute('src'), 'gym/28-hoist-power-tower-front.jpg');
    assert.equal(await pullup.locator('.tw input').count(), 0);
    for (const index of [3, 4]) {
      const row = page.locator('#tbody .ti').nth(index);
      const title = await row.locator('h4').textContent();
      const link = row.getByRole('link', { name: 'الشرح الكامل والصور ←' });
      const hash = await link.getAttribute('href');
      await link.click();
      await page.waitForURL('**/' + hash);
      await page.locator('body.r-exercise').waitFor();
      const card = page.locator(hash);
      assert.equal(await card.locator('h4').textContent(), title);
      assert.equal(await page.locator('#mtitle').textContent(), title);
      assert.equal(await page.locator('section.day .ex:visible').count(), 1);
      assert(await card.locator('.pic').isVisible());
      await page.getByRole('link', { name: '→ رجوع إلى تمرين اليوم' }).click();
      await page.locator('#tdsel [data-d="2"][aria-pressed=true]').waitFor();
    }
    await page.locator('#tbody .det[href="#d2-stretch"]').click();
    await page.waitForURL('**/#d2-stretch');
    await page.locator('#d2-stretch:target').waitFor();
    await page.goto(address + '#today');
    await page.locator('#tdsel [data-d="1"]').click();
    const item = page.locator('#tbody .ti').filter({ has: page.locator('.sets input') }).first();
    await item.locator('.sets input').fill('21.5');
    await item.locator('.sets input').press('Tab');
    await item.locator('.sb').first().click();
    await page.locator('.rpb.inr').first().click();
    assert(await item.locator('.sb.on').count() > 0);
    await page.reload();
    await page.locator('#tdsel [data-d="1"]').click();
    assert.equal(await item.locator('.sets input').inputValue(), '21.5');
    await item.locator('.tipb').click();
    await item.locator('.ttip svg.anatomical-plate g').first().waitFor();
    await item.locator('.ttip .plate-legend').waitFor();
    const diagram = item.locator('.ttip svg.anatomical-plate');
    assert.equal(await diagram.evaluate((svg) => svg.getCurrentTime()), 0);
    const transport = item.locator('.plate-transport');
    await transport.locator('input').evaluate((seek) => {
      seek.value = String(Number(seek.max) - 0.1);
      seek.dispatchEvent(new Event('input'));
    });
    await transport.locator('button').click();
    await page.waitForFunction(() => {
      const playing = [...document.querySelectorAll('.ttip .plate-transport button')].find(
        (button) => button.getClientRects().length && button.getAttribute('aria-pressed') === 'true'
      );
      const time = Number(playing?.nextElementSibling.value);
      return time > 0.1 && time < 1;
    });
    await transport.locator('button').click();
    assert.equal(await transport.locator('button').getAttribute('aria-pressed'), 'false');
    await item.locator('.altb').click();
    await item.locator('.talt .gpi').first().click();
    assert(await page.locator('#gz.open img').isVisible());
    await page.locator('#gz button').click();
    await item.locator('.sb.on').first().click();
    await page.locator('#rpdel').click();
    assert.equal(await item.locator('.sb.on').count(), 0);
    assert.equal(await page.locator('.tdp select').inputValue(), '2');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(address + '#d2');
    const librarySearch = page.locator('#exercise-search');
    await librarySearch.fill('تَجْدِيف جالس');
    const libraryResult = page.locator('#exercise-results a[href="#d2-seated_row"]');
    await libraryResult.waitFor();
    await libraryResult.click();
    await page.waitForURL('**/#d2-seated_row');
    assert.equal(await page.locator('.app-dock [aria-current=page]').getAttribute('href'), '#m6');
    await page.goto(address + '#d2');
    const animated = page.locator('#d2 .ex[data-motion=seated_row]').first();
    await animated.locator('[data-v=m]').click();
    await animated.locator('.vm svg').scrollIntoViewIfNeeded();
    await animated.locator('.plate-transport button[aria-pressed=true]').waitFor();
    await page.waitForFunction(() => document.querySelector('#d2 [data-motion=seated_row] .vm svg').getCurrentTime() > 0.2);
    await animated.locator('.technique-steps button').nth(1).click();
    assert.match(await animated.locator('.technique-cue').textContent(), /المقبض نحو البطن/);
    assert.equal(await animated.locator('.plate-transport button').getAttribute('aria-pressed'), 'false');
    const search = animated.locator('.exercise-video-search');
    const query = search.locator('input[name=search_query]');
    assert.equal(await query.inputValue(), 'Seated Cable Row V Handle');
    const isAppleMobile = /iPhone|iPad|iPod/.test(device.userAgent || '');
    const tiktok = search.getByRole('link', { name: isAppleMobile ? 'تيك توك عبر الويب' : 'ابحث في تيك توك' });
    const tiktokApp = search.getByRole('link', { name: 'افتح تطبيق تيك توك' });
    await query.fill('');
    assert.equal(await tiktok.count(), 0);
    const searchTerm = 'Seated Cable Row V Handle & proper form';
    await query.fill(searchTerm);
    if (isAppleMobile) {
      const appUrl = new URL(await tiktokApp.getAttribute('href'));
      assert.equal(appUrl.protocol, 'snssdk1233:');
      assert.equal(appUrl.hostname, 'search');
      assert.equal(appUrl.searchParams.get('keyword'), searchTerm);
      assert.equal(await tiktokApp.getAttribute('target'), null);
    } else {
      assert.equal(await tiktokApp.count(), 0);
    }
    const context = page.context();
    const exerciseUrl = page.url();
    for (const [control, endpoint, parameter] of [
      [tiktok, 'https://www.tiktok.com/search', 'q'],
      [search.getByRole('button', { name: 'ابحث في يوتيوب' }), 'https://www.youtube.com/results', 'search_query'],
    ]) {
      const route = endpoint + '?*';
      const response = (request) => request.fulfill({ body: 'Video search destination' });
      await context.route(route, response);
      const [popup] = await Promise.all([page.waitForEvent('popup'), control.click()]);
      await popup.waitForLoadState();
      const destination = new URL(popup.url());
      assert.equal(destination.origin + destination.pathname, endpoint);
      assert.equal(destination.searchParams.get(parameter), searchTerm);
      assert.equal(page.url(), exerciseUrl);
      await popup.close();
      await context.unroute(route, response);
    }

    await page.goto(address + '#track');
    for (const [date, weight] of [['2026-11-20', '68.2'], ['2026-11-27', '67.8']]) {
      await page.locator('#tdate').fill(date);
      await page.locator('#tw').fill(weight);
      await page.locator('#twa').fill('84');
      await page.locator('#tadd').click();
    }
    assert.equal(await page.locator('#measurements tr').count(), 2);
    await page.locator('#tchart polyline').first().waitFor();
    const [backup] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.locator('#bkout').click()]);
    const data = JSON.parse(await fs.readFile(await backup.path(), 'utf8'));
    assert.equal(data.entries.length, 2);
    await page.locator('#measurements button').first().click();
    assert.equal(await page.locator('#measurements tr').count(), 1);
    await page.locator('#bkin').setInputFiles({
      name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
    });
    await page.locator('#measurements tr').nth(1).waitFor();

    await page.goto(address + '#map');
    await page.locator('.mbtn[data-m=chest]').click();
    assert(await page.locator('#mlist li').count() > 0);
    await page.locator('.mbtn[data-m=chest]').click();
    assert.equal(await page.locator('#mlist li').count(), 0);
    await page.locator('#mzb').click();
    assert.equal(await page.locator('#mzg button').count(), 5);
    await page.locator('#mzplay').click();
    assert.equal(await page.locator('#mzplay').getAttribute('aria-pressed'), 'true');
    await page.locator('#mzplay').click();
    assert.equal(await page.locator('#mzplay').getAttribute('aria-pressed'), 'false');
    await page.locator('#mzx').click();

    await page.goto(address);
    assert(await page.locator('.pro-hero').isVisible());
    if (/iphone/i.test(device.userAgent || '')) {
      assert(await page.locator('#install').isVisible());
      await page.locator('#installok').click();
      assert.equal(await page.locator('#install').isVisible(), false);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await page.evaluate(() => localStorage.getItem('trk')), null);
    console.log(`${profile}: interactive flows verified`);
    await page.waitForFunction(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return registration?.active?.state === 'activated';
    }, undefined, { timeout: 15000 });
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.locator('.pro-hero').waitFor();
    await page.waitForFunction(() => document.querySelector('.pro-cover img')?.naturalWidth > 0);
    await page.goto(address + '#d6');
    assert(await page.locator('#d6 .motion-legend').first().isVisible());
    assert.deepEqual(errors, []);
    console.log(`${profile}: ${done.total} cards, ${done.distinct} motions, and functional flows passed`);
  } finally {
    await context.close();
  }
}

async function main() {
  if (!process.env.BARNAMAJI_URL) await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = process.env.BARNAMAJI_URL || `http://127.0.0.1:${server.address().port}${basePath}`;
  try {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    try {
      await flows(browser, { viewport: { width: 1440, height: 900 } }, address);
      await flows(browser, devices['iPhone 13'], address);
    } finally {
      await browser.close();
    }
    if (process.env.TEST_WEBKIT === '1') {
      const safari = await webkit.launch();
      try { await flows(safari, devices['iPhone 13'], address); }
      finally { await safari.close(); }
    }
  } finally {
    if (server.listening) server.close();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
