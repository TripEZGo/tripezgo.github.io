/* 精選旅程頁與作者頁（ticket S02，場景 W1–W5、W7）。CloudKit 與 MapKit 都是替身（tests/fixtures/featured/harness.js），
 * 資產下載與封面圖用 page.route 假的 icloud-content 網域；不打任何外部服務。
 * 截圖寫到 FEATURED_SHOTS_DIR（預設 test-results/featured-shots）。 */
import { test, expect as baseExpect } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { tezgo } from '../helpers/zip-builder.mjs';
import { throttle, observeShifts, readShifts, report } from '../helpers/layout-shift.mjs';
import { reportMailto, reportCategories } from '../../assets/js/featured/mail.js';

/* 開發機常常同時有很多別的工作在跑，5 秒的預設等不夠 */
const expect = baseExpect.configure({ timeout: 15_000 });
const SHOTS = process.env.FEATURED_SHOTS_DIR || 'test-results/featured-shots';
const ASSET = (name) => `https://cvws.icloud-content.com/B/test/${name}`;
/* 封面與頭像的假圖：一張有漸層的 SVG（<img> 看得出有沒有載入、截圖也有東西可看） */
const PICTURE = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 8" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0b99a"/><stop offset="1" stop-color="#7ab6b0"/></linearGradient></defs><rect width="21" height="8" fill="url(#g)"/></svg>');

/* 骨架量測用的描述：行數等於骨架畫的行數（390 寬 8 行、641 以上 5 行，見 featured.css 的 --fx-desc-sk），每行很短不折行。真描述的行數由資料決定，差幾行見下面的 B2。 */
const skeletonDescription = (width) => Array.from({ length: width <= 640 ? 8 : 5 }, (_, i) => `第 ${i + 1} 行。`).join('\n');
const DESCRIPTIONS = JSON.parse(readFileSync(new URL('../fixtures/featured/descriptions.json', import.meta.url), 'utf8'));
const CORS = { 'access-control-allow-origin': '*' };   // 真的資產網域回的就是這個
const ref = (recordName) => ({ recordName });
const asset = (name) => ({ downloadURL: ASSET(name) });

function bodyFor(title, extra = {}) {
  return tezgo({
    formatVersion: 1, exportedAt: '2026-12-10T00:00:00Z',
    trip: { name: title, dayCount: 3, days: [{ place: { name: 'Kyoto' } }, { place: null }, { place: null }] },
    events: [
      { id: 'e1', title: 'Fushimi Inari', when: { kind: 'timed', day: 1, startMinute: 540, endMinute: 600 }, place: { latitude: 34.9671, longitude: 135.7727 } },
      { id: 'e2', title: 'Nishiki Market', when: { kind: 'timed', day: 1, startMinute: 720, endMinute: 780 }, leg: { mode: 'walking', durationMinutes: 15 }, place: { latitude: 35.005, longitude: 135.764 } },
      { id: 'e3', title: 'Machiya Inn', when: { kind: 'allDay', fromDay: 1, toDay: 2 } },
      { id: 'e4', title: 'Kiyomizu-dera', when: { kind: 'unscheduled', durationMinutes: 60 } },
    ],
    overviewNote: { title: 'Slow rail trip', paragraphs: [{ text: 'Three days around Kyoto.' }] },
    files: [], ...extra,
  });
}

/* 一個發佈者、一趟上線（繁中原文＋英文）、一趟已下架、一趟只有一種語言 */
function records() {
  return {
    'publisher-nagi': { handle: 'nagi', name: '旅人小凪', languageCode: 'zh-Hant', bio: '住台南的上班族。', links: JSON.stringify([{ title: 'Instagram', url: 'https://www.instagram.com/nagi' }, { title: 'bad', url: 'javascript:alert(1)' }]), cover: asset('author-cover.png') },
    'trip-nagi-kyoto-3d': { publisher: ref('publisher-nagi'), handle: 'kyoto-3d', originalLanguage: 'zh-Hant', liveRevisions: [ref('rev-zh'), ref('rev-en')], liveLanguages: ['zh-Hant', 'en'], liveTitles: ['京都三日', 'Kyoto in 3 Days'], dayCount: 3, countryCodes: ['JP'], isTakenDown: 0, cover: asset('cover.png') },
    'trip-nagi-osaka-2d': { publisher: ref('publisher-nagi'), handle: 'osaka-2d', originalLanguage: 'zh-Hant', liveRevisions: [ref('rev-zh')], liveLanguages: ['zh-Hant'], liveTitles: ['大阪兩日'], dayCount: 2, countryCodes: ['JP'], isTakenDown: 1 },
    'trip-nagi-nara-1d': { publisher: ref('publisher-nagi'), handle: 'nara-1d', originalLanguage: 'ja', liveRevisions: [ref('rev-zh')], liveLanguages: ['ja'], liveTitles: ['奈良日帰り'], dayCount: 1, countryCodes: ['JP'], isTakenDown: 0, cover: asset('cover.png') },
    'publisher-wide': { handle: 'wide', name: '旅人小凪', languageCode: 'zh-Hant', bio: '住台南的上班族。', links: '[]', cover: asset('author-cover.png') },
    'trip-wide-long-title': { publisher: ref('publisher-wide'), handle: 'long-title', originalLanguage: 'zh-Hant', liveRevisions: [ref('rev-long')], liveLanguages: ['zh-Hant'], liveTitles: ['北海道 6 日｜札幌・定山溪・小樽・富良野美瑛・旭川・函館・洞爺湖・登別溫泉（冬季限定雪祭與滑雪行程）'], dayCount: 6, countryCodes: ['JP'], isTakenDown: 0, cover: asset('cover.png') },
    'rev-long': { languageCode: 'zh-Hant', body: asset('body-long'), attachmentIDs: [] },
    'rev-zh': { languageCode: 'zh-Hant', body: asset('body-zh'), attachmentIDs: [], description: '' },
    'rev-en': { languageCode: 'en', body: asset('body-en'), attachmentIDs: [] },
  };
}

async function setup(page, { scenario = {}, locale } = {}) {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.route('https://cvws.icloud-content.com/**', (route) => {
    const name = route.request().url().split('/').pop();
    if (name === 'body-long') return route.fulfill({ body: Buffer.from(bodyFor('北海道 6 日｜札幌・定山溪・小樽・富良野美瑛・旭川・函館・洞爺湖・登別溫泉（冬季限定雪祭與滑雪行程）')), headers: CORS });
    if (name === 'body-zh') return route.fulfill({ body: Buffer.from(bodyFor('京都三日')), headers: CORS });
    if (name === 'body-en') return route.fulfill({ body: Buffer.from(bodyFor('Kyoto in 3 Days')), headers: CORS });
    return route.fulfill({ body: PICTURE, contentType: 'image/svg+xml', headers: CORS });
  });
  await page.addInitScript((s) => { window.__featured = s; window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); }, { records: records(), ...scenario });
  if (locale) await page.setExtraHTTPHeaders({ 'Accept-Language': locale });
}
const violations = (page) => page.evaluate(() => window.__csp);

test('W1 旅程頁：上線版本畫出標題、作者、天數、三個分頁；沒有 CSP 違規', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  await expect(page.getByTestId('fx-title')).toHaveText('京都三日');
  await expect(page.getByTestId('fx-author')).toContainText('旅人小凪');
  await expect(page.getByTestId('fx-author')).toHaveAttribute('href', '/@nagi');
  await expect(page.getByRole('tab')).toHaveText(['總覽', '旅程', '地圖']);
  await expect(page.getByRole('tab', { name: '總覽' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('fx-overview')).toContainText('Slow rail trip');
  await expect(page.getByTestId('fx-overview')).toContainText('待排行程');
  await expect(page.getByTestId('fx-overview')).toContainText('Kiyomizu-dera');
  expect(await violations(page)).toEqual([]);
});

test('W1 旅程分頁：一天一區，時間、路程、全日項目都在', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  await page.getByRole('tab', { name: '旅程' }).click();
  const days = page.getByTestId('fx-days');
  await expect(days.locator('.fx-day')).toHaveCount(3);
  await expect(days.locator('.fx-day').first()).toContainText('第 1 天');
  await expect(days.locator('.fx-day').first()).toContainText('09:00～10:00');
  await expect(days.locator('.fx-day').first()).toContainText('步行 15 分');
  await expect(days.locator('.fx-day').first()).toContainText('Machiya Inn');
  await expect(days.locator('.fx-day').nth(1)).toContainText('Machiya Inn');
});

test('W1 地圖分頁：MapKit 畫出編號圖釘；切到沒有座標的那天只剩空清單；MapKit 載不到時只剩清單', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  await page.getByRole('tab', { name: '地圖' }).click();
  await expect(page.locator('#fx-map')).toBeVisible();
  const items = await page.evaluate(() => window.__mapCalls.find((c) => c.type === 'items'));
  expect(items.glyphs).toEqual(['1', '2']);
  expect(items.titles).toEqual(['Fushimi Inari', 'Nishiki Market']);
  await expect(page.locator('.fx-list li')).toHaveCount(2);
  await page.getByRole('button', { name: '第 2 天' }).click();
  await expect(page.locator('.fx-list li')).toHaveCount(0);
  await expect(page.locator('#fx-map')).toBeHidden();
});

test('W1 地圖分頁：MapKit 載不到時清單照常，地圖那塊底色留著（高度不變，清單不被推動；2026-12-23 起不再收起來）', async ({ page }) => {
  await setup(page, { scenario: { mapkit: false } });
  await page.goto('/@nagi/kyoto-3d');
  await page.getByRole('tab', { name: '地圖' }).click();
  await expect(page.locator('.fx-list li')).toHaveCount(2);
  await expect(page.locator('#fx-map')).toBeVisible();
  await expect(page.locator('#fx-map')).not.toHaveAttribute('aria-busy', 'true');
});

/* 單趟頁跳動的來源之一：地圖容器原本是 hidden，MapKit 載好才出現（把下面的清單往下推）；載不到就永遠不出現（清單比成功時高度少一截）。
 * 現在有圖釘的那一天，容器一開始就以最終高度（寬 × 7/16，手機寬 × 1.1）佔位：載入前、成功、失敗，三個高度與清單的位置完全一樣。 */
for (const [label, viewport, ratio] of [['桌機', { width: 1280, height: 900 }, 7 / 16], ['手機', { width: 390, height: 844 }, 1.1]]) {
  for (const [name, mapkit] of [['成功', 'gate'], ['失敗', 'gate-fail']]) {
    test(`W1 地圖骨架（${label}）：MapKit 載入前、載入${name}之後，地圖高度與清單位置相同（誤差 0）`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await setup(page, { scenario: { mapkit } });
      await page.goto('/@nagi/kyoto-3d');
      await page.getByRole('tab', { name: '地圖' }).click();
      const measure = () => page.evaluate(() => {
        const map = document.getElementById('fx-map').getBoundingClientRect();
        return { width: map.width, height: map.height, top: map.top + scrollY, listTop: document.querySelector('.fx-list').getBoundingClientRect().top + scrollY, doc: document.documentElement.scrollHeight };
      });
      await expect(page.locator('#fx-map')).toHaveAttribute('aria-busy', 'true');
      await expect(page.locator('#fx-map')).toBeVisible();
      const before = await measure();
      expect(Math.abs(before.height - before.width * ratio)).toBeLessThan(0.5);   // 就是最終高度，不是暫時的
      await page.evaluate(() => window.__releaseMap());
      await expect(page.locator('#fx-map')).not.toHaveAttribute('aria-busy', 'true');
      if (mapkit === 'gate') await expect.poll(() => page.evaluate(() => window.__mapCalls.some((c) => c.type === 'items'))).toBe(true);
      expect(await measure()).toEqual(before);
      await expect(page.locator('.fx-list li')).toHaveCount(2);
    });
  }
}

test('W1 地圖骨架：沒有圖釘的那一天沒有地圖容器（最終高度就是 0，不留空框）；有圖釘的天切回來又先佔位', async ({ page }) => {
  await setup(page, { scenario: { mapkit: 'gate' } });
  await page.goto('/@nagi/kyoto-3d');
  await page.getByRole('tab', { name: '地圖' }).click();
  await expect(page.locator('#fx-map')).toHaveAttribute('aria-busy', 'true');
  await page.getByRole('button', { name: '第 2 天' }).click();
  await expect(page.locator('#fx-map')).toBeHidden();
  await page.getByRole('button', { name: '第 1 天' }).click();
  await expect(page.locator('#fx-map')).toBeVisible();
  await expect(page.locator('#fx-map')).toHaveAttribute('aria-busy', 'true');
});

test.describe('語言挑選（W1）', () => {
  test.use({ locale: 'en-US' });
  test('瀏覽器是英文：挑 en 版本，介面也是英文', async ({ page }) => {
    await setup(page);
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-title')).toHaveText('Kyoto in 3 Days');
    await expect(page.getByRole('tab')).toHaveText(['Overview', 'Trip', 'Map']);
    await expect(page.getByTestId('fx-create')).toHaveText('Create this trip in TripEZGo');
  });
});

test.describe('語言挑選：簡體中文瀏覽器', () => {
  test.use({ locale: 'zh-CN' });
  test('介面簡體、頁尾簡體；沒有簡中版就顯示「没有这个语言的版本」＋作者入口，不讀英文或繁中（使用者 2026-12-23）', async ({ page }) => {
    await setup(page);
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-nolang')).toContainText('没有这个语言的版本');
    await expect(page.getByTestId('fx-title')).toHaveCount(0);
    await expect(page.getByTestId('fx-author-entry')).toHaveAttribute('href', '/@nagi');
    await expect(page.locator('.footer-heading').first()).toHaveText('网站');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  });
});

test.describe('語言挑選：日文瀏覽器沒有日文版', () => {
  test.use({ locale: 'ja-JP' });
  test('不退回英文版：日文介面顯示「この言語の版はありません」＋作者入口', async ({ page }) => {
    await setup(page);
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-nolang')).toContainText('この言語の版はありません');
    await expect(page.getByText('Kyoto in 3 Days')).toHaveCount(0);
    await expect(page.getByTestId('fx-author-entry')).toHaveText('旅人小凪のほかの旅程を見る');
  });
});

test('頁首語言下拉：換成英文後讀英文版、介面換掉、記在 tez.lang；換成沒有版本的日文就顯示沒有這個語言的版本', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  await page.getByTestId('fx-lang').locator('summary').click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByTestId('fx-title')).toHaveText('Kyoto in 3 Days');
  await expect(page.getByRole('tab')).toHaveText(['Overview', 'Trip', 'Map']);
  expect(await page.evaluate(() => localStorage.getItem('tez.lang'))).toBe('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByTestId('fx-lang').locator('summary').click();
  await page.getByRole('button', { name: '日本語' }).click();
  await expect(page.getByTestId('fx-nolang')).toContainText('この言語の版はありません');
  expect(await page.evaluate(() => localStorage.getItem('tez.lang'))).toBe('ja');
});

test('W5 ⋯ 選單：複製連結、回報往下展開五類，每一類是 mailto', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  await expect(page.getByTestId('fx-menu')).toHaveCount(0);
  await page.getByTestId('fx-more').click();
  await expect(page.getByTestId('fx-copy')).toBeVisible();
  await expect(page.getByTestId('fx-report-wrong')).toHaveCount(0);
  await page.getByTestId('fx-report').click();
  for (const category of reportCategories) {
    const expected = reportMailto({ publisher: 'nagi', trip: 'kyoto-3d', category, language: 'zh-Hant', pageURL: 'http://localhost:4173/@nagi/kyoto-3d' });
    await expect(page.getByTestId(`fx-report-${category}`)).toHaveAttribute('href', expected);
  }
  const href = await page.getByTestId('fx-report-wrong').getAttribute('href');
  expect(href).toMatch(/^mailto:contact@tripezgo\.com\?subject=/);
  expect(decodeURIComponent(href)).toContain('@nagi/kyoto-3d');
  await expect(page.getByTestId('fx-report-wrong')).toHaveText('內容有誤');
  await page.getByTestId('fx-copy').click();
  await expect(page.getByTestId('fx-toast')).toHaveText('已複製連結');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('http://localhost:4173/@nagi/kyoto-3d');
  await expect(page.getByTestId('fx-menu')).toHaveCount(0);
});

test('⋯ 選單：Esc 與點別處都會收起來', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  await page.getByTestId('fx-more').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('fx-menu')).toHaveCount(0);
  await page.getByTestId('fx-more').click();
  await page.getByTestId('fx-title').click();
  await expect(page.getByTestId('fx-menu')).toHaveCount(0);
});

test('建立鈕：走 /open/，帶著 www 的精選旅程連結；/open/ 認得它並給「在 TripEZGo 中打開」', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  const href = await page.getByTestId('fx-create').getAttribute('href');
  expect(href).toBe('/open/#' + encodeURIComponent('https://www.tripezgo.com/@nagi/kyoto-3d'));
  await page.unroute(/^https?:\/\/(?!localhost)/);
  await page.goto(href);
  await expect(page.getByTestId('open-kind')).toHaveText('精選旅程');
  await expect(page.getByTestId('open-app')).toHaveAttribute('href', 'https://www.tripezgo.com/@nagi/kyoto-3d');
});

test.describe('W4 QR Code', () => {
  test('電腦寬度有 QR（指向同一網址）、手機寬度不顯示', async ({ page }) => {
    await setup(page, { scenario: { qr: true } });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-qr')).toBeVisible();
    await expect(page.getByTestId('fx-qr').locator('svg')).toHaveAttribute('data-url', 'http://localhost:4173/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-qr')).toContainText('用 iPhone 掃描');
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.getByTestId('fx-qr')).toBeHidden();
  });
  test('預設用內嵌的 qrcode-generator：畫出 SVG；旅程頁與作者頁的 QR 各存一張 PNG 給掃描驗證', async ({ page }) => {
    mkdirSync(SHOTS, { recursive: true });
    await setup(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-qr').locator('svg path')).toHaveCount(1);
    await page.getByTestId('fx-qr').locator('.fx-qr-box').screenshot({ path: `${SHOTS}/qr-trip.png`, scale: 'device' });
    await page.goto('/@nagi');
    await expect(page.getByTestId('fx-qr')).toBeVisible();
    await page.getByTestId('fx-qr').locator('.fx-qr-box').screenshot({ path: `${SHOTS}/qr-author.png`, scale: 'device' });
  });
  test('殼的 meta 有 apple-itunes-app 的 App Clip 卡片', async ({ page }) => {
    await setup(page);
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute('content', /app-clip-display=card/);
  });
});

test('W2 已下架：有作者入口；網址不存在的旅程也是已下架（作者還在）', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/osaka-2d');
  await expect(page.getByTestId('fx-down')).toContainText('已下架');
  await expect(page.getByTestId('fx-author-entry')).toHaveText('看旅人小凪的其他旅程');
  await expect(page.getByTestId('fx-author-entry')).toHaveAttribute('href', '/@nagi');
  await page.goto('/@nagi/nope');
  await expect(page.getByTestId('fx-down')).toBeVisible();
  await expect(page.getByTestId('fx-author-entry')).toHaveAttribute('href', '/@nagi');
});

test('沒有這個語言的版本：繁中介面開只有日文版的旅程，不顯示日文內容，標題＋作者頁入口，不是已下架（使用者 2026-12-23）', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/nara-1d');
  await expect(page.getByTestId('fx-nolang')).toContainText('沒有這個語言的版本');
  await expect(page.getByTestId('fx-down')).toHaveCount(0);
  await expect(page.getByText('奈良日帰り')).toHaveCount(0);
  await expect(page.getByTestId('fx-author-entry')).toHaveText('看旅人小凪的其他旅程');
  await expect(page.getByTestId('fx-author-entry')).toHaveAttribute('href', '/@nagi');
});

test('W2 已下架：作者也不存在就沒有入口', async ({ page }) => {
  await setup(page);
  await page.goto('/@ghost/nope');
  await expect(page.getByTestId('fx-down')).toBeVisible();
  await expect(page.getByTestId('fx-author-entry')).toHaveCount(0);
});

test('W2 讀取失敗：顯示重試，按了重讀，好了就畫出旅程', async ({ page }) => {
  await setup(page, { scenario: { failures: 1 } });
  await page.goto('/@nagi/kyoto-3d');
  await expect(page.getByTestId('fx-error')).toContainText('讀取失敗');
  await page.getByRole('button', { name: '重試' }).click();
  await expect(page.getByTestId('fx-title')).toHaveText('京都三日');
});

test('W2 沒有 API token（目前的正式設定）：照殼的方式載入，顯示讀取失敗而不是空白或下架', async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.goto('/@nagi/kyoto-3d?auto');
  await expect(page.getByTestId('fx-error')).toContainText('讀取失敗');
  await expect(page.getByRole('button', { name: '重試' })).toBeVisible();
});

test('載入中：先畫骨架與「正在打開這趟旅程」，不是空白', async ({ page }) => {
  await setup(page);
  await page.route('https://cvws.icloud-content.com/B/test/body-zh', async (route) => { await new Promise((r) => setTimeout(r, 600)); await route.fulfill({ body: Buffer.from(bodyFor('京都三日')), headers: CORS }); });
  await page.goto('/@nagi/kyoto-3d');
  await expect(page.getByTestId('fx-loading')).toContainText('正在打開這趟旅程');
  await expect(page.getByTestId('fx-title')).toBeVisible();
  await expect(page.getByTestId('fx-loading')).toHaveCount(0);
});

test('W3 作者頁：作者資料、只收 http(s) 連結、未下架的旅程卡（用 liveTitles／天數／國家）', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi');
  await expect(page.getByTestId('fx-author-name')).toHaveText('旅人小凪');
  await expect(page.locator('.fx-handle')).toHaveText('@nagi');
  await expect(page.locator('.fx-bio')).toHaveText('住台南的上班族。');
  await expect(page.locator('.fx-links a')).toHaveCount(1);
  await expect(page.locator('.fx-links a')).toHaveAttribute('href', 'https://www.instagram.com/nagi');
  const cards = page.getByTestId('fx-trip-card');
  // 只依語系篩選（2026-12-23）：繁中頁只列有 zh-Hant 版本的旅程，只有日文版的奈良不出現
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('京都三日');
  await expect(cards.first()).toContainText('3 天，日本');
  await expect(cards.first()).toHaveAttribute('href', '/@nagi/kyoto-3d');
  await expect(page.getByText('奈良日帰り')).toHaveCount(0);
  await expect(page.getByText('大阪兩日')).toHaveCount(0);
});

test('W3 作者頁：代稱不存在 → 已下架畫面，沒有入口', async ({ page }) => {
  await setup(page);
  await page.goto('/@ghost');
  await expect(page.getByTestId('fx-down')).toBeVisible();
  await expect(page.getByTestId('fx-author-entry')).toHaveCount(0);
});

test('作者資料與旅程標題裡的 HTML 不會被當成標籤', async ({ page }) => {
  const r = records();
  r['publisher-nagi'].name = '<img src=x onerror="window.__xss=1">';
  await setup(page);
  await page.addInitScript((rec) => { window.__featured.records = rec; }, r);
  await page.goto('/@nagi');
  await expect(page.getByTestId('fx-author-name')).toHaveText('<img src=x onerror="window.__xss=1">');
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

/* ---- W7 截圖：390／1280 × 淺色（交付）＋深色，旅程頁、作者頁、三種狀態 ---- */
for (const [width, height] of [[390, 844], [1280, 900]]) {
  for (const scheme of ['light', 'dark']) {
    test(`W7 截圖 ${width} ${scheme}`, async ({ page }) => {
      mkdirSync(SHOTS, { recursive: true });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      await setup(page);
      const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}-${width}-${scheme}.png`, fullPage: true });
      await page.goto('/@nagi/kyoto-3d');
      await expect(page.getByTestId('fx-title')).toBeVisible();
      await expect(page.locator('img.fx-cover-img')).toHaveJSProperty('complete', true);
      await shot('trip-overview');
      await page.getByRole('tab', { name: '旅程' }).click(); await shot('trip-days');
      await page.getByRole('tab', { name: '地圖' }).click(); await shot('trip-map');
      await page.getByRole('tab', { name: '總覽' }).click();
      await page.getByTestId('fx-more').click(); await page.getByTestId('fx-report').click(); await shot('trip-report-menu');
      await page.goto('/@nagi'); await expect(page.getByTestId('fx-author-name')).toBeVisible(); await shot('author');
      await page.goto('/@nagi/osaka-2d'); await expect(page.getByTestId('fx-down')).toBeVisible(); await shot('state-down');
      await page.goto('/@nagi/kyoto-3d?auto'); await expect(page.getByTestId('fx-error')).toBeVisible(); await shot('state-error');
    });
  }
}

test('頁面在 390 與 1280 都不會橫向捲動', async ({ page }) => {
  await setup(page, { scenario: { qr: true } });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/@nagi/kyoto-3d', '/@nagi']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} @${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('footer 四種語言各畫一次（韓文有自己的）', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  for (const [lang, heading] of [['日本語', 'サイト'], ['한국어', '사이트'], ['English', 'Site']]) {
    await page.locator('summary').click();
    await page.getByRole('button', { name: lang }).click();
    await expect(page.locator('.footer-heading').first()).toHaveText(heading);
  }
});

/* 票 10 追加 B：讀取中的整頁骨架跟真頁同尺寸。逐塊比（封面、標題、作者列、描述、更新日期、CTA＋QR、分頁列）的上緣與高度，差 0；
 * 分頁底下的內容（總覽卡、清單）高度由資料決定，骨架只佔一塊，不在比對裡。 */
const HERO_BLOCKS = ['.fx-cover', '.fx-hero h1', '.fx-by', '.fx-desc', '.fx-stamp', '.fx-acts', '.fx-qr', '.fx-cta', '.fx-seg'];
const heroGeometry = (page) => page.evaluate((selectors) => Object.fromEntries(selectors.map((s) => {
  const el = document.querySelector(s); if (!el) return [s, null];
  const r = el.getBoundingClientRect(); return [s, { top: Math.round((r.top + scrollY) * 100) / 100, height: Math.round(r.height * 100) / 100 }];
})), HERO_BLOCKS);
for (const width of [390, 768, 1280]) {
  test(`B 單趟頁讀取中的骨架（寬 ${width}）：封面、標題、作者列、描述、更新日期、CTA＋QR、分頁列的位置與高度跟真頁一樣（差 0）`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page, { scenario: { gate: true, qr: true } });
    await page.addInitScript((text) => { window.__featured.records['rev-zh'].description = text; }, skeletonDescription(width));
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-loading')).toBeVisible();
    const skeleton = await heroGeometry(page);
    await page.evaluate(() => window.__releaseData());
    await expect(page.getByTestId('fx-title')).toHaveText('京都三日');
    const real = await heroGeometry(page);
    for (const selector of HERO_BLOCKS) { expect(skeleton[selector], `骨架缺 ${selector}`).not.toBeNull(); expect(real[selector], `真頁缺 ${selector}`).not.toBeNull(); }
    // 骨架的標題預留最常見的行數（手機 2 行、桌機 1 行），真頁用自然高度：單行標題時差 shift 這一段，其餘區塊高度一樣、位置整體平移 shift（票 12 覆核）
    const shift = Math.round((skeleton['.fx-hero h1'].height - real['.fx-hero h1'].height) * 100) / 100;
    console.log(`B|${width}|title skeleton ${skeleton['.fx-hero h1'].height}|real ${real['.fx-hero h1'].height}|shift ${shift}`);
    expect(shift).toBeGreaterThanOrEqual(0);
    for (const selector of HERO_BLOCKS) {
      if (selector === '.fx-hero h1') continue;
      expect(skeleton[selector].height, `${selector} 高度`).toBeCloseTo(real[selector].height, 1);
      if (real[selector].height === 0) continue;   // 這個寬度不顯示的（手機的 QR）
      const expectedTop = selector === '.fx-cover' ? real[selector].top : real[selector].top + shift;
      expect(skeleton[selector].top, `${selector} 位置`).toBeCloseTo(expectedTop, 1);
    }
  });
}

/* B2：真描述（九州 8 日）的行數由資料決定，骨架畫固定行數：把差距量出來（印成 B2| 開頭的行）。 */
for (const width of [390, 768, 1280]) {
  test(`B2 骨架與真描述（九州 8 日，寬 ${width}）：量出差幾行`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page, { scenario: { gate: true, qr: true } });
    await page.route('https://cvws.icloud-content.com/B/test/body-zh', (route) => route.fulfill({ body: Buffer.from(bodyFor('京都三日')), headers: CORS }));
    await page.addInitScript((text) => { const r = window.__featured.records['rev-zh']; r.description = text; }, DESCRIPTIONS.trips['jp-kyushu-loop-8d']['zh-Hant']);
    await page.goto('/@nagi/kyoto-3d');
    await expect(page.getByTestId('fx-loading')).toBeVisible();
    const skeleton = await heroGeometry(page);
    await page.evaluate(() => window.__releaseData());
    await expect(page.getByTestId('fx-title')).toHaveText('京都三日');
    const real = await heroGeometry(page);
    const line = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.fx-desc-t')).lineHeight));
    const diff = Math.round((skeleton['.fx-seg'].top - real['.fx-seg'].top) * 100) / 100;
    console.log(`B2|${width}|skeleton seg top ${skeleton['.fx-seg'].top}|real ${real['.fx-seg'].top}|diff ${diff}|line ${line}`);
    expect(Math.abs(diff)).toBeLessThanOrEqual(3 * line + 0.1);   // 描述行數由資料決定：差距最多三行（真描述 5–9 行、骨架 8／5 行）
  });
}

/* B3：作者頁讀取中的骨架（封面、頭像、名稱、代稱）跟真頁同位置同高度（差 0）；描述與旅程卡的高度由資料決定，只量出來不比。 */
const AUTHOR_BLOCKS = ['.fx-cover', '.fx-av.xl', '.fx-prof h1', '.fx-handle', '.fx-desc'];
for (const width of [390, 768, 1280]) {
  test(`B3 作者頁骨架（寬 ${width}）：封面、頭像、名稱、代稱的位置與高度跟真頁一樣（差 0）`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page, { scenario: { gate: true, qr: true } });
    await page.goto('/@nagi');
    await expect(page.getByTestId('fx-loading')).toBeVisible();
    const geometry = () => page.evaluate((selectors) => Object.fromEntries(selectors.map((s) => { const el = document.querySelector(s); if (!el) return [s, null]; const r = el.getBoundingClientRect(); return [s, { top: Math.round((r.top + scrollY) * 100) / 100, height: Math.round(r.height * 100) / 100 }]; })), AUTHOR_BLOCKS);
    const skeleton = await geometry();
    await page.evaluate(() => window.__releaseData());
    await expect(page.getByTestId('fx-author-name')).toHaveText('旅人小凪');
    const real = await geometry();
    for (const s of AUTHOR_BLOCKS.slice(0, 4)) { expect(skeleton[s], `骨架缺 ${s}`).not.toBeNull(); expect(skeleton[s], s).toEqual(real[s]); }
    console.log(`B3|${width}|desc skeleton ${skeleton['.fx-desc'].height}|real ${real['.fx-desc'].height}`);
  });
}

test('C 總覽本文圖：有寬高就用真的比例（aspect-ratio），沒有就固定 4:3 並 object-fit，圖還沒載入框就是最終大小', async ({ page }) => {
  await setup(page);
  await page.goto('/@nagi/kyoto-3d');
  await expect(page.getByTestId('fx-overview')).toBeVisible();
  const sizes = await page.evaluate(() => {
    const host = document.querySelector('[data-testid="fx-overview"] .fx-card') ?? document.querySelector('[data-testid="fx-overview"]');
    const make = (style) => { const img = document.createElement('img'); img.className = 'fx-note-img'; if (style) img.setAttribute('style', style); host.appendChild(img); const r = img.getBoundingClientRect(); const out = { width: r.width, height: r.height, fit: getComputedStyle(img).objectFit }; img.remove(); return out; };
    return { none: make(''), wide: make('aspect-ratio: 2000 / 1000'), tall: make('aspect-ratio: 1000 / 2000') };
  });
  expect(Math.abs(sizes.none.height - sizes.none.width * 3 / 4)).toBeLessThan(0.5);
  expect(sizes.none.fit).toBe('cover');
  expect(Math.abs(sizes.wide.height - sizes.wide.width / 2)).toBeLessThan(0.5);
  expect(Math.abs(sizes.tall.height - sizes.tall.width * 2)).toBeLessThan(0.5);
});

/* 票 10 追加 D：載入過程的版面位移（CLS）與骨架 → 真頁的 document 高度變化。CPU 4 倍慢、網路慢；三種寬度；一般、長標題、英文站。
 * 數字印成 SHIFT| 開頭的行；斷言只擋「整頁骨架 → 真頁」這個 B、C 修的位移不能大。 */
for (const width of [390, 768, 1280]) {
  for (const [label, path, locale] of [['一般', '/@nagi/kyoto-3d', 'zh-TW'], ['長標題', '/@wide/long-title', 'zh-TW'], ['英文', '/@nagi/kyoto-3d', 'en-US']]) {
    test.describe(`D 單趟頁 ${width} ${label}`, () => {
      test.use({ locale });
      test('量 CLS 與高度', async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await setup(page, { scenario: { gate: true, qr: true } });
        await observeShifts(page, '[data-testid="fx-loading"]');
        await throttle(page);
        await page.goto(path);
        await expect(page.getByTestId('fx-loading')).toBeVisible();
        await page.waitForTimeout(800);
        await page.evaluate(() => window.__releaseData());
        await expect(page.getByTestId('fx-title')).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(1500);
        const r = await readShifts(page);
        report('單趟頁', width, label, r);
        expect(r.cls).toBeLessThan(0.1);
      });
    });
  }
  for (const [label, path, locale] of [['一般', '/@nagi', 'zh-TW'], ['英文', '/@nagi', 'en-US']]) {
    test.describe(`D 作者頁 ${width} ${label}`, () => {
      test.use({ locale });
      test('量 CLS 與高度', async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await setup(page, { scenario: { gate: true } });
        await observeShifts(page, '[data-testid="fx-loading"]');
        await throttle(page);
        await page.goto(path);
        await expect(page.getByTestId('fx-loading')).toBeVisible();
        await page.waitForTimeout(800);
        await page.evaluate(() => window.__releaseData());
        await expect(page.getByTestId('fx-author-name')).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(1500);
        report('作者頁', width, label, await readShifts(page));
      });
    });
  }
}
