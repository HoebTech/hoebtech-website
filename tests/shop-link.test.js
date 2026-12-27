// Shop link regression checks. Needs Playwright with Chromium; run: node tests/shop-link.test.js
// The site is served from disk and every outside request is blocked, so nothing live is contacted.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOP = 'https://store.hoebtech.com/?brand=ht';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
const LINKS = {
  '.nav': ['#services', '#game-night-guild', '#about', SHOP, '#contact'],
  '.sheet': ['#services', '#game-night-guild', '#about', SHOP, '#contact'],
  '.ftnav': ['#services', '#about', '#game-night-guild', SHOP, '#contact', '#top'],
};
// [name, width, height, fold ('book' or 'table'), hinge thickness]
const SCREENS = [
  ['small phone', 320, 568], ['phone', 390, 844], ['landscape phone', 740, 360], ['tablet', 820, 1180],
  ['smallest desktop nav', 861, 700], ['laptop', 1280, 800], ['desktop', 1440, 900],
  ['Fold cover', 344, 882], ['Fold open', 673, 841], ['Fold open, landscape', 884, 1104],
  ['Fold book', 673, 841, 'book', 0], ['Fold landscape book', 884, 1104, 'book', 0],
  ['narrow book nav', 876, 700, 'book', 0], ['last compact book nav', 1024, 700, 'book', 34], ['first full book nav', 1025, 700, 'book', 34],
  ['Duo', 540, 720], ['Duo spanned', 1114, 720, 'book', 34], ['Duo spanned, tall', 720, 1114, 'table', 34],
  ['tabletop', 540, 720, 'table', 0], ['Fold tabletop', 884, 1104, 'table', 0],
  ['short tabletop', 390, 500, 'table', 0], ['short wide tabletop', 740, 360, 'table', 0], ['short nav tabletop', 884, 344, 'table', 0],
];

let passed = 0;
const failures = [];
const check = (ok, message) => { if (ok) passed++; else failures.push(message); };

async function open(browser, [, width, height, fold, gap], options = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', ...options });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const file = path.join(ROOT, url.pathname === '/' ? 'index.html' : url.pathname);
    if (url.host !== 'site.test' || !fs.existsSync(file)) return route.abort();
    return route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  if (fold) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false,
      displayFeature: { orientation: fold === 'book' ? 'vertical' : 'horizontal', offset: Math.floor(((fold === 'book' ? width : height) - gap) / 2), maskLength: gap } });
  }
  await page.goto('http://site.test/');
  return page;
}

async function checkScreen(browser, screen) {
  const [name, width, height, fold, gap] = screen;
  const page = await open(browser, screen);
  const foldStart = fold ? Math.floor(((fold === 'book' ? width : height) - gap) / 2) : 0;
  if (fold) check(await page.evaluate((q) => matchMedia(q).matches, `(${fold === 'book' ? 'horizontal' : 'vertical'}-viewport-segments: 2)`), `${name}: fold not emulated`);

  const before = failures.length;
  for (const [selector, expected] of Object.entries(LINKS)) {
    const actual = await page.$$eval(`${selector} a`, (links) => links.map((a) => a.getAttribute('href')));
    check(actual.join() === expected.join(), `${name}: ${selector} links are ${actual}`);
  }
  if (failures.length > before) return page.context().close();
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: page scrolls sideways`);

  // The visible navigation: every link whole, uncovered, on one line, off the fold, contact last and still the only button
  const drawer = await page.locator('.burger').isVisible();
  if (drawer) { await page.locator('.burger').focus(); await page.keyboard.press('Enter'); }
  const nav = drawer ? '.sheet' : '.nav';
  const boxes = await page.$$eval(`${nav} a`, (links) => links.map((a) => {
    const r = a.getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(a.firstChild);
    const hit = (y) => { const e = document.elementFromPoint(r.left + r.width / 2, y); return !!e && a.contains(e); };
    return { text: a.textContent.trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, button: a.matches('.btn.solid'),
      whole: hit(r.top + 3) && hit(r.bottom - 3), lines: range.getClientRects().length };
  }));
  boxes.forEach((b, i) => {
    const what = `${name}: ${nav} "${b.text}"`;
    check(b.left >= 0 && b.right <= width && b.top >= 0 && b.bottom <= height && b.whole, `${what} is cut off or covered`);
    check(b.bottom - b.top >= (b.button && !drawer ? 40 : 44) - 0.5, `${what} is too short to tap`);
    check(b.lines === 1, `${what} wraps`);
    check(b.button === (i === boxes.length - 1), `${what} button style changed`);
    if (i && !drawer) check(b.left - boxes[i - 1].right >= 8, `${what} crowds its neighbour`);
    if (fold === 'book') check(b.right <= foldStart || b.left >= foldStart + gap, `${what} is on the fold`);
    if (fold === 'table') check(b.bottom <= foldStart, `${what} is below the fold`);
  });

  // Keyboard: from Services, Tab reaches Shop, then the contact button, each with a visible outline
  await page.locator(`${nav} a[href="#services"]`).focus();
  const stops = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    stops.push(await page.evaluate(() => [document.activeElement.getAttribute('href'), getComputedStyle(document.activeElement).outlineStyle].join(' ')));
  }
  check(stops[2] === `${SHOP} solid` && stops[3] === '#contact solid', `${name}: Tab order is ${stops}`);
  if (drawer) {
    await page.keyboard.press('Escape');
    check(await page.evaluate(() => document.activeElement.matches('.burger') && !document.querySelector('.menu.open')), `${name}: Escape does not close the menu`);
  }

  const footer = page.locator(`.ftnav a[href="${SHOP}"]`);
  await footer.evaluate((a) => a.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const f = await footer.boundingBox();
  check(f.x >= 0 && f.x + f.width <= width && f.height >= 43.5, `${name}: footer Shop is cut off or too short`);
  if (fold === 'book') check(f.x + f.width <= foldStart || f.x >= foldStart + gap, `${name}: footer Shop is on the fold`);
  await page.context().close();
}

// Following each Shop link asks for the exact store address in the same tab (the request itself is blocked)
async function checkClicks(browser) {
  for (const [selector, screen] of [['.nav', ['', 1440, 900]], ['.sheet', ['', 390, 844]], ['.ftnav', ['', 1440, 900]]]) {
    const page = await open(browser, screen);
    if (selector === '.sheet') await page.locator('.burger').click();
    const request = page.waitForRequest((r) => r.isNavigationRequest() && r.url() === SHOP, { timeout: 5000 }).catch(() => null);
    await page.locator(`${selector} a`, { hasText: /^Shop$/ }).click().catch(() => {});
    check(await request, `${selector} Shop does not open ${SHOP}`);
    check(page.context().pages().length === 1, `${selector} Shop opens another tab`);
    await page.context().close();
  }
  const page = await open(browser, ['', 390, 844], { javaScriptEnabled: false });
  check(await page.locator(`.sheet a[href="${SHOP}"]`).isVisible(), 'Shop is missing without JavaScript');
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch();
  for (const screen of SCREENS) await checkScreen(browser, screen);
  await checkClicks(browser);
  await browser.close();
  console.log(`${passed} passed, ${failures.length} failed`);
  failures.forEach((f) => console.log(`FAIL ${f}`));
  process.exitCode = failures.length ? 1 : 0;
})();
