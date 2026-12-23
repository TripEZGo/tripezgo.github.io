/* /featured/：全部精選旅程（票 10）。清單用 page.route 假的；外部網域一律擋掉。 */
import { test, expect as baseExpect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const expect = baseExpect.configure({ timeout: 15_000 });
const seed = JSON.parse(readFileSync(new URL('../../featured/index.json', import.meta.url), 'utf8'));

const entry = (n, countries, extra = {}) => ({ publisher: 'tripezgo', trip: `trip-${n}`, language: 'zh-Hant', title: `行程 ${n}`, dayCount: n, countries, author: { name: 'TripEZGo', avatar: '' },
  cover: '/@tripezgo/jp-nagoya-1d/cover.jpg', liveAt: `2026-12-23T06:${String(10 + n).padStart(2, '0')}:00.000Z`, ...extra });
const body = (entries) => JSON.stringify({ version: 1, generatedAt: '2026-12-23T08:00:00.000Z', entries });
const MIXED = body([entry(1, ['JP']), entry(2, ['JP']), entry(3, ['JP', 'KR'], { title: 'Tokyo 東京 3 日' }), entry(4, ['KR']), entry(5, ['TH'])]);

async function setup(page, { index = MIXED, gate = null, status = 200, lang = null } = {}) {
  const ctl = { status, index };
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.route('**/featured/index.json', async (route) => {
    if (gate) await gate;
    if (ctl.status !== 200) return route.fulfill({ status: ctl.status, body: 'x' });
    return route.fulfill({ body: ctl.index, contentType: 'application/json' });
  });
  if (lang) await page.addInitScript((l) => localStorage.setItem('tez.lang', l), lang);
  return ctl;
}
const gateOf = () => { let open; const promise = new Promise((r) => { open = r; }); return { promise, open }; };
const cards = (page) => page.getByTestId('fx-trip-card');
const titles = (page) => page.locator('[data-testid="fa-grid"] .fx-tp h3').allTextContents();

test('載入中：同一個骨架元件（6 張）、aria-busy；載好之後換成卡片', async ({ page }) => {
  const gate = gateOf();
  await setup(page, { gate: gate.promise });
  await page.goto('/featured/');
  await expect(page.getByTestId('fa-title')).toHaveText('精選旅程');
  await expect(page.getByTestId('fa-loading').locator('.fh-item')).toHaveCount(6);
  await expect(page.getByTestId('fa-loading')).toHaveAttribute('aria-busy', 'true');
  gate.open();
  await expect(cards(page)).toHaveCount(5);
  await expect(page.getByTestId('fa-loading')).toHaveCount(0);
});

test('國家篩選由資料產生：全部＋各國依筆數多到少，多國行程算進每一國', async ({ page }) => {
  await setup(page);
  await page.goto('/featured/');
  await expect(page.locator('.fa-chip')).toHaveText(['全部', '日本', '南韓', '泰國']);
  await expect(page.getByRole('button', { name: '全部' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '南韓' }).click();
  expect(await titles(page)).toEqual(['行程 4', 'Tokyo 東京 3 日']);   // 多國的 3 號也在南韓底下；liveAt 新到舊
  await expect(page.getByTestId('fa-count')).toHaveText('2 個結果');
  await expect(page).toHaveURL(/\?country=KR$/);
  await page.getByRole('button', { name: '日本' }).click();
  await expect(page.getByTestId('fa-count')).toHaveText('3 個結果');
  await page.getByRole('button', { name: '全部' }).click();
  await expect(page.getByTestId('fa-count')).toHaveText('');   // 沒篩選沒搜尋：不顯示「N 個結果」
  await expect(page).toHaveURL(/\/featured\/$/);
});

test('搜尋：標題比對、不分大小寫；結果數是 aria-live；網址帶 q，載入時照網址還原', async ({ page }) => {
  await setup(page);
  await page.goto('/featured/');
  await expect(page.getByTestId('fa-count')).toHaveAttribute('aria-live', 'polite');
  const search = page.getByPlaceholder('搜尋旅程');
  await search.fill('tOkYo');
  expect(await titles(page)).toEqual(['Tokyo 東京 3 日']);
  await expect(page.getByTestId('fa-count')).toHaveText('1 個結果');
  await expect(page).toHaveURL(/\?q=tOkYo$/);
  await page.getByRole('button', { name: '日本' }).click();
  await expect(page).toHaveURL(/\?country=JP&q=tOkYo$/);
  // 重新載入：照網址還原國家、搜尋字與結果
  await page.reload();
  await expect(page.getByRole('button', { name: '日本' })).toHaveAttribute('aria-pressed', 'true');
  await expect(search).toHaveValue('tOkYo');
  expect(await titles(page)).toEqual(['Tokyo 東京 3 日']);
  // 網址上的國家不在資料裡：當作全部
  await page.goto('/featured/?country=XX');
  await expect(page.getByRole('button', { name: '全部' })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(page)).toHaveCount(5);
});

test('搜尋沒有結果：「找不到符合的旅程」＋「清除」，清除後回到全部、網址乾淨', async ({ page }) => {
  await setup(page);
  await page.goto('/featured/?country=TH&q=zzz');
  await expect(page.getByTestId('fa-nomatch')).toContainText('找不到符合的旅程');
  await expect(page.getByTestId('fa-count')).toHaveText('0 個結果');
  await page.getByTestId('fa-clear').click();
  await expect(cards(page)).toHaveCount(5);
  await expect(page.getByPlaceholder('搜尋旅程')).toHaveValue('');
  await expect(page).toHaveURL(/\/featured\/$/);
});

test('這一站語言 0 筆：「還沒有精選旅程」', async ({ page }) => {
  await setup(page, { index: body([entry(1, ['JP'], { language: 'en' })]) });
  await page.goto('/featured/');
  await expect(page.getByTestId('fa-empty')).toContainText('還沒有精選旅程');
  await expect(page.locator('.fa-chip')).toHaveCount(0);
});

test('讀取失敗＋重試', async ({ page }) => {
  const ctl = await setup(page, { status: 500 });
  await page.goto('/featured/');
  await expect(page.getByTestId('fx-error')).toContainText('讀取失敗');
  ctl.status = 200;
  await page.getByRole('button', { name: '重試' }).click();
  await expect(cards(page)).toHaveCount(5);
});

test('語言：選過的語言（主站）決定內容；嚴格那一語，標題、搜尋框、結果數都是那一語', async ({ page }) => {
  const en = [1, 2, 3].map((n) => entry(n, ['JP'], { language: 'en', title: `Trip ${n}` })).concat([entry(9, ['JP'])]);
  await setup(page, { index: body(en), lang: 'en' });
  await page.goto('/featured/');
  await expect(page.getByTestId('fa-title')).toHaveText('Featured trips');
  await expect(page.getByPlaceholder('Search trips')).toBeVisible();
  expect(await titles(page)).toEqual(['Trip 3', 'Trip 2', 'Trip 1']);
  await page.getByRole('button', { name: 'Japan' }).click();
  await expect(page.getByTestId('fa-count')).toHaveText('3 results');
  await page.getByPlaceholder('Search trips').fill('trip 1');
  await expect(page.getByTestId('fa-count')).toHaveText('1 result');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Featured trips — TripEZGo');
  await expect(page.locator('.fx-pl').first()).toHaveText('1 day, Japan');
});

test('版面：桌機 3 欄、手機 1 欄', async ({ page }) => {
  await setup(page, { index: body([1, 2, 3, 4, 5, 6].map((n) => entry(n, ['JP']))) });
  const columns = () => page.getByTestId('fa-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/featured/');
  await expect(cards(page)).toHaveCount(6);
  expect(await columns()).toBe(3);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await columns()).toBe(1);
});

test('國家很多：篩選列單行可左右捲，右端出現玻璃箭頭鈕，捲到底就收起；200% 字級仍一行', async ({ page }) => {
  const codes = ['JP', 'KR', 'TH', 'TW', 'US', 'FR', 'DE', 'IT', 'ES', 'VN', 'SG', 'AU'];
  await setup(page, { index: body(codes.map((c, i) => entry(i + 1, [c]))) });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/featured/');
  const chips = page.locator('.fa-chip');
  await expect(chips).toHaveCount(codes.length + 1);
  const tops = await chips.evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  expect(tops).toBe(1);
  const more = page.getByTestId('fa-chips-next');
  await expect(more).toBeVisible();
  await expect(more).toHaveAttribute('aria-label', '下一頁');
  const row = page.getByTestId('fa-chips');
  for (let i = 0; i < 12 && await more.isVisible(); i++) { await more.click(); await page.waitForTimeout(350); }
  await expect(more).toBeHidden();
  expect(await row.evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1)).toBe(true);
  // 字級放大 200%：還是同一行（可左右滑），不折行
  await page.addStyleTag({ content: '.fa-chip { font-size: 32px; }' });
  const tops2 = await chips.evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  expect(tops2).toBe(1);
});

test('國家不多（放得下）：沒有箭頭鈕', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/featured/');
  await expect(cards(page)).toHaveCount(5);
  await expect(page.getByTestId('fa-chips-next')).toBeHidden();
});

test('大字時語言選單的全名放不下 → 只顯示短名稱（完整名稱還在 aria-label）；放得下就顯示全名', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/featured/');
  const summary = page.locator('.lang-menu > summary');
  await expect(summary).toHaveText('繁體中文（台灣）');
  const spills = () => page.evaluate(() => { const w = document.querySelector('.site-header .wrap'); return document.querySelector('.lang-menu > summary').getBoundingClientRect().right > w.getBoundingClientRect().right - parseFloat(getComputedStyle(w).paddingRight) + 1; });
  expect(await spills()).toBe(false);
  await page.addStyleTag({ content: '.site-header .wrap { max-width: 330px; }' });   // 模擬大字級：頁首那一列放不下全名
  expect(await spills()).toBe(true);
  await page.setViewportSize({ width: 1281, height: 900 });   // 觸發 resize 重量
  await expect(summary).toHaveText('繁中');
  await expect(summary).toHaveAttribute('aria-label', '語言：繁體中文（台灣）');
  expect(await spills()).toBe(false);
  await page.addStyleTag({ content: '.site-header .wrap { max-width: var(--wrap); }' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(summary).toHaveText('繁體中文（台灣）');
});

test('頁首與頁尾跟精選頁同一份；沒有 CSP 違規、沒有頁面錯誤', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await setup(page);
  await page.goto('/featured/');
  await expect(page.locator('header.site-header .brand')).toBeVisible();
  await expect(page.locator('footer.site-footer a').first()).toBeVisible();
  await expect(cards(page)).toHaveCount(5);
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
  expect(errors).toEqual([]);
});

test('真正的種子清單：繁中 15 趟，國家依筆數多到少（日本、南韓、泰國）', async ({ page }) => {
  await setup(page, { index: JSON.stringify(seed) });
  await page.goto('/featured/');
  await expect(cards(page)).toHaveCount(15);
  await expect(page.locator('.fa-chip')).toHaveText(['全部', '日本', '南韓', '泰國']);
});

for (const [label, failure] of [['兩個網址都 404', (route) => route.fulfill({ status: 404, body: 'no' })], ['連線中斷', (route) => route.abort('connectionreset')]]) {
  test(`/featured/ 卡片封面：${label} → 沒有破圖示，底色框高度不變`, async ({ page }) => {
    await setup(page);
    await page.route('**/@tripezgo/**/cover*.jpg', failure);
    await page.goto('/featured/');
    await expect(cards(page)).toHaveCount(5);
    const box = cards(page).first().locator('.fx-tp-cv');
    const before = await box.boundingBox();
    await expect.poll(() => cards(page).first().locator('img.fx-cover-img').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    for (const img of await page.locator('img.fx-cover-img').all()) await expect(img).toBeHidden();
    expect(await box.boundingBox()).toEqual(before);
  });
}
