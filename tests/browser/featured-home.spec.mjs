/* 首頁「精選旅程」區（票 10）：骨架 → 真卡高度與捲動位置不變、失敗同高、箭頭、手機露邊、不到 5 筆、語言嚴格相等。
 * 清單用 page.route 假的（想擋住載入就等一個 gate）；外部網域一律擋掉。 */
import { test, expect as baseExpect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { serveStaged } from '../helpers/staged-site.mjs';

const expect = baseExpect.configure({ timeout: 15_000 });
const seed = JSON.parse(readFileSync(new URL('../../featured/index.json', import.meta.url), 'utf8'));
const PAGES = [['/', 'zh-Hant', 'zh-TW'], ['/zh-hk/', 'zh-Hant-HK', 'zh-HK'], ['/zh-cn/', 'zh-Hans', 'zh-CN'], ['/en/', 'en', 'en'], ['/ja/', 'ja', 'ja'], ['/ko/', 'ko', 'ko']];

const entry = (language, n, extra = {}) => ({ publisher: 'tripezgo', trip: `trip-${n}`, language, title: `T${language} ${n}`, dayCount: n, countries: ['JP'], author: { name: 'TripEZGo', avatar: '' },
  cover: '/@tripezgo/jp-nagoya-1d/cover.jpg', liveAt: `2026-12-23T06:${String(10 + n).padStart(2, '0')}:00.000Z`, ...extra });
const body = (entries) => JSON.stringify({ version: 1, generatedAt: '2026-12-23T08:00:00.000Z', entries });

/* ctl.status は gate が開いた時点で読む（待っている間に「失敗に切り替える」ため） */
async function setup(page, { index = body(seed.entries), gate = null, status = 200 } = {}) {
  const ctl = { status, index };
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.route('**/featured/index.json', async (route) => {
    if (gate) await gate;
    if (ctl.status !== 200) return route.fulfill({ status: ctl.status, body: 'x' });
    return route.fulfill({ body: ctl.index, contentType: 'application/json' });
  });
  return ctl;
}
const gateOf = () => { let open; const promise = new Promise((r) => { open = r; }); return { promise, open }; };
const box = async (locator) => (await locator.boundingBox());
async function geometry(page) {
  return page.evaluate(() => {
    const r = (el) => el.getBoundingClientRect();
    const section = document.getElementById('featured-home');
    const next = document.getElementById('announcements').hidden ? document.getElementById('roadmap') : document.getElementById('announcements');
    return { section: r(section).height, scroll: r(section.querySelector('.fh-scroll')).height, head: r(section.querySelector('.fh-head')).height, nextTop: r(next).top - r(section).top, y: scrollY, docH: document.documentElement.scrollHeight };
  });
}

/* 骨架 → 真卡：用「部署出來的語言站」量（標題行數的估值是部署時寫進去的），六種語言 × 三種寬度。 */
const SITES = { '/': 'zh-tw', '/zh-hk/': 'zh-hk', '/zh-cn/': 'zh-cn', '/en/': 'en', '/ja/': 'ja', '/ko/': 'ko' };
const staged = {};
test.beforeAll(async () => { for (const lang of new Set(Object.values(SITES))) staged[lang] = await serveStaged(lang); });
test.afterAll(async () => { for (const site of Object.values(staged)) await site.close(); });

for (const [path, code, locale] of PAGES) {
  for (const [label, viewport] of [['桌機', { width: 1280, height: 900 }], ['平板', { width: 768, height: 900 }], ['手機', { width: 390, height: 844 }]]) {
    test(`${path} ${label}：骨架換成真卡，區塊高度、後面區塊的位置、捲動位置都不變（部署出來的站）`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const gate = gateOf();
      await setup(page, { gate: gate.promise });
      await page.goto(staged[SITES[path]].base + '/');
      const section = page.locator('#featured-home');
      await expect(section.locator('.fh-item')).toHaveCount(5);
      await expect(section.locator('.fh-item .fx-sk').first()).toBeVisible();
      await expect(section.locator('.fh-arrow')).toHaveCount(2);
      await section.scrollIntoViewIfNeeded();
      const before = await geometry(page);
      gate.open();
      await expect(section.locator('a.fx-tp')).toHaveCount(5);
      await expect(section.locator('.fx-sk')).toHaveCount(0);
      await page.waitForTimeout(300);   // 圖片載入、字型就位之後再量一次
      const after = await geometry(page);
      expect(after).toEqual(before);
      // 內容就是這一站語言最新的 5 筆（不是別的語言）
      const expected = seed.entries.filter((e) => e.language === code).slice(0, 5).map((e) => e.title);
      expect(await section.locator('.fx-tp h3').allTextContents()).toEqual(expected);
    });
  }
}

test('失敗：骨架留著、同一個高度顯示「讀取失敗」與「重試」，不收掉整區；重試後換成真卡', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const gate = gateOf();
  const ctl = await setup(page, { gate: gate.promise });
  await page.goto('/');
  const section = page.locator('#featured-home');
  await section.scrollIntoViewIfNeeded();
  const skeleton = await geometry(page);
  ctl.status = 500;   // 放行之後才回失敗
  gate.open();
  await expect(section.getByRole('alert')).toContainText('讀取失敗');
  await expect(section.getByTestId('fh-retry')).toHaveText('重試');
  expect(await geometry(page)).toEqual(skeleton);
  await expect(section.locator('.fh-arrows')).toHaveCSS('visibility', 'hidden');
  ctl.status = 200;
  await section.getByTestId('fh-retry').click();
  await expect(section.locator('a.fx-tp')).toHaveCount(5);
  expect(await geometry(page)).toEqual(skeleton);
});

test('清單格式不對也是讀取失敗，不是悄悄的空清單', async ({ page }) => {
  await setup(page, { index: '{"version":2,"entries":[]}' });
  await page.goto('/');
  await expect(page.locator('#featured-home').getByRole('alert')).toContainText('讀取失敗');
});

test('prefers-reduced-motion：骨架沒有動畫；平常有', async ({ page }) => {
  const gate = gateOf();
  await setup(page, { gate: gate.promise });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#featured-home .fx-sk').first()).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('#featured-home .fx-sk').first()).toHaveCSS('animation-name', 'fh-pulse');
  gate.open();
});

test('桌機：第一張對齊內容欄左緣、橫列延伸到右緣；箭頭一開始上一頁停用，到頭換下一頁停用', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page);
  await page.goto('/');
  const section = page.locator('#featured-home');
  const cards = section.locator('a.fx-tp');
  await expect(cards).toHaveCount(5);
  const h2 = await box(section.locator('h2'));
  const first = await box(cards.first());
  expect(first.x).toBe(h2.x);
  const scroller = await box(section.locator('.fh-scroll'));
  expect(scroller.x + scroller.width).toBeGreaterThanOrEqual(1440 - 16);   // 右緣（扣掉捲軸）
  const prev = section.getByRole('button', { name: '上一頁' });
  const next = section.getByRole('button', { name: '下一頁' });
  await expect(prev).toBeDisabled();
  await expect(next).toBeEnabled();
  await expect(section.locator('.fh-arrows')).toHaveCSS('visibility', 'visible');
  await next.click();
  await expect(prev).toBeEnabled();
  for (let i = 0; i < 6 && await next.isEnabled(); i++) { await next.click(); await page.waitForTimeout(400); }
  await expect(next).toBeDisabled();
  await expect(prev).toBeEnabled();
  await prev.click();
  await expect(next).toBeEnabled();
});

test('手機：第一張對齊內容欄、露出下一張的邊', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await page.goto('/');
  const cards = page.locator('#featured-home a.fx-tp');
  await expect(cards).toHaveCount(5);
  const a = await box(cards.nth(0)); const b = await box(cards.nth(1));
  expect(a.x).toBe(20);
  expect(b.x).toBeLessThan(390 - 24);   // 第二張的左邊在畫面內、而且露出一截
  expect(b.x + b.width).toBeGreaterThan(390);
});

test('不到 5 筆：靠左、不出箭頭', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page, { index: body([entry('zh-Hant', 1), entry('zh-Hant', 2), entry('zh-Hant', 3)]) });
  await page.goto('/');
  const section = page.locator('#featured-home');
  await expect(section.locator('a.fx-tp')).toHaveCount(3);
  const h2 = await box(section.locator('h2'));
  expect((await box(section.locator('a.fx-tp').first())).x).toBe(h2.x);
  await expect(section.locator('.fh-arrows')).toHaveCSS('visibility', 'hidden');
  expect(await section.locator('.fh-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('只取最新 5 筆（liveAt 由新到舊），別的語言不混進來', async ({ page }) => {
  const entries = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => entry('en', n)).concat([entry('ja', 9), entry('zh-Hant', 10)]);
  await setup(page, { index: body(entries) });
  await page.goto('/en/');
  await expect(page.locator('#featured-home a.fx-tp')).toHaveCount(5);
  expect(await page.locator('#featured-home .fx-tp h3').allTextContents()).toEqual([8, 7, 6, 5, 4].map((n) => `Ten ${n}`));
});

test('語言嚴格相等、沒有退路：香港站只看 zh-Hant-HK，清單裡只有 zh-Hant 就不拿來湊（區塊收掉）', async ({ page }) => {
  await setup(page, { index: body([entry('zh-Hant', 1), entry('zh-Hant', 2)]) });
  await page.goto('/zh-hk/');
  await expect(page.locator('#featured-home')).toBeHidden();
  const other = await page.context().newPage();
  await setup(other, { index: body([entry('zh-Hant', 1), entry('zh-Hant-HK', 2)]) });
  await other.goto('/zh-hk/');
  await expect(other.locator('#featured-home .fx-tp h3')).toHaveText(['Tzh-Hant-HK 2'.replace('Tzh', 'Tzh')]);
});

test('卡片：連到 /@發佈者/旅程/、封面用 cover-600.jpg，載入失敗退回 cover.jpg；標題、地點、作者與作者頁卡片同一組元素', async ({ page }) => {
  await setup(page);
  await page.goto('/en/');
  const card = page.locator('#featured-home a.fx-tp').first();
  const first = seed.entries.filter((e) => e.language === 'en')[0];
  await expect(card).toHaveAttribute('href', `/@${first.publisher}/${first.trip}/?lang=en`);
  await expect(card.locator('.fx-tp-cv')).toHaveCSS('aspect-ratio', '4 / 3');
  await expect(card.locator('h3')).toHaveText(first.title);
  await expect(card.locator('.fx-pl')).toHaveText('5 days, Thailand');
  await expect(card.locator('.fx-tp-by')).toContainText('TripEZGo');
  // 本機沒有 cover-600.jpg（部署時才產）→ 退回原圖，而且圖真的載到了
  await card.scrollIntoViewIfNeeded();   // 圖是 lazy，捲到才載
  const img = card.locator('img.fx-cover-img');
  await expect(img).toHaveAttribute('src', first.cover);   // 退回原圖之後 src 就是 cover.jpg
  await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
});

test('讀螢幕：區塊有標題、卡片清單是 <ul>、箭頭與「查看全部」有可及名稱', async ({ page }) => {
  await setup(page);
  await page.goto('/en/');
  const section = page.getByRole('region', { name: 'Featured trips' });
  await expect(section).toBeVisible();
  await expect(section.getByRole('list').getByRole('listitem')).toHaveCount(5);
  await expect(section.getByRole('link', { name: 'View all featured trips' })).toHaveAttribute('href', '/featured/?lang=en');
  await expect(section.getByRole('button', { name: 'Previous' })).toBeVisible();
  await expect(section.getByRole('button', { name: 'Next' })).toBeVisible();
  await page.goto('/ja/');
  await expect(page.getByRole('link', { name: 'すべてのおすすめの旅程を見る' })).toBeVisible();
});

test('沒有 JavaScript：「查看全部」連結照樣可用，骨架與箭頭不留著', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, locale: 'zh-TW' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('link', { name: '查看全部精選旅程' })).toBeVisible();
  await expect(page.locator('#featured-home .fh-scroll')).toBeHidden();
  await page.getByRole('link', { name: '查看全部精選旅程' }).click();
  await expect(page).toHaveURL(/\/featured\/\?lang=zh$/);
  await context.close();
});

test('左側章節導覽：「精選旅程」在「最新消息」那組、公告之前', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page);
  await page.goto('/en/');
  await expect(page.locator('.bm-rail')).toBeAttached();
  const items = await page.locator('.bm-rail .bm-items a').evaluateAll((as) => as.map((a) => a.dataset.id));
  expect(items.indexOf('featured-home')).toBeGreaterThan(-1);
  expect(items.indexOf('featured-home')).toBe(items.indexOf('announcements') - 1);
  await page.locator('.bm-rail .bm-items a[data-id="featured-home"]').evaluate((a) => a.textContent).then((t) => expect(t).toBe('Featured trips'));
});

/* 封面縮圖與原圖都載不到（404 或連線中斷）：不留破圖示、不露 alt，只剩底色框，框的高度不變。 */
for (const [label, failure] of [['兩個網址都 404', (route) => route.fulfill({ status: 404, body: 'no' })], ['連線中斷', (route) => route.abort('connectionreset')]]) {
  test(`首頁卡片封面：${label} → 圖被隱藏、只留底色框，高度不變`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await setup(page);
    await page.route('**/@tripezgo/**/cover*.jpg', failure);
    await page.goto('/en/');
    const cards = page.locator('#featured-home a.fx-tp');
    await expect(cards).toHaveCount(5);
    await cards.first().scrollIntoViewIfNeeded();
    const box = cards.first().locator('.fx-tp-cv');
    const before = await box.boundingBox();
    await expect.poll(() => cards.first().locator('img.fx-cover-img').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    for (let i = 0; i < 3; i++) await expect(cards.nth(i).locator('img.fx-cover-img')).toBeHidden();   // 畫面上看得到的前三張（其餘 lazy，還沒載）
    const after = await box.boundingBox();
    expect(after).toEqual(before);
    expect(Math.abs(after.height - after.width * 3 / 4)).toBeLessThan(0.5);
  });
}

/* 標題行數：載入後卡片高度＝這 5 張裡最高的標題，同一排都不到三行就不留空白。 */
for (const width of [390, 768, 1280]) {
  for (const [path, code] of [['/', 'zh-Hant'], ['/en/', 'en'], ['/ja/', 'ja']]) {
    test(`首頁精選區 ${path} 寬 ${width}：標題區的高度＝最高那張的實際行數（沒有多餘的行）`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await setup(page);
      await page.goto(path);
      await expect(page.locator('#featured-home a.fx-tp')).toHaveCount(5);
      const r = await page.evaluate(() => {
        const hs = [...document.querySelectorAll('#featured-home .fx-tp h3')];
        const box = hs.map((h) => h.getBoundingClientRect().height);
        const natural = hs.map((h) => { h.style.minHeight = '0'; const n = h.getBoundingClientRect().height; h.style.minHeight = ''; return n; });
        return { box, tallest: Math.max(...natural) };
      });
      for (const b of r.box) expect(b).toBe(r.tallest);   // 5 張一樣高，而且就是最高那張的自然高度（沒有多餘的行）
    });
  }
}
