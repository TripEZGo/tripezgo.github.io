/* 票 12：單趟頁與作者頁的方向 A（封面先行）——描述、作者封面、版權宣告。CloudKit 與 MapKit 是替身（harness.js），
 * 資料與文字用 tests/fixtures/featured/descriptions.json（brain 的 1223 定稿描述）。不打任何外部服務。 */
import { test, expect as baseExpect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { tezgo } from '../helpers/zip-builder.mjs';
import { reportMailto } from '../../assets/js/featured/mail.js';

const expect = baseExpect.configure({ timeout: 15_000 });
const D = JSON.parse(readFileSync(new URL('../fixtures/featured/descriptions.json', import.meta.url), 'utf8'));
const ASSET = (name) => `https://cvws.icloud-content.com/B/test/${name}`;
const PICTURE = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 8" preserveAspectRatio="none"><rect width="21" height="8" fill="#7ab6b0"/></svg>');
const CORS = { 'access-control-allow-origin': '*' };
const ref = (recordName) => ({ recordName });
const asset = (name) => ({ downloadURL: ASSET(name) });
const ms = (iso) => Date.parse(iso);

const CODES = ['zh-Hant', 'zh-Hant-HK', 'zh-Hans', 'en', 'ja', 'ko'];
const UI = { 'zh-Hant': 'zh', 'zh-Hant-HK': 'zh-hk', 'zh-Hans': 'zh-cn', en: 'en', ja: 'ja', ko: 'ko' };
const KYUSHU = D.trips['jp-kyushu-loop-8d'];
const SUBURBS = D.trips['jp-tokyo-suburbs-summer-5d'];

const body = () => tezgo({ formatVersion: 1, exportedAt: '2026-12-22T08:00:00Z', trip: { name: 'T', dayCount: 2, days: [{ place: { name: 'A' } }, { place: null }] }, events: [], files: [], overviewNote: { title: 'Note', paragraphs: [{ text: 'p' }] } });
const NOTE_IMAGE_ID = 'aaaaaaaa-1111-2222-3333-444444444444';
const bodyWithImage = () => tezgo({ formatVersion: 1, exportedAt: '2026-12-22T08:00:00Z', trip: { name: 'T', dayCount: 1, days: [{ place: null }] }, events: [], files: [],
  overviewNote: { title: 'Note', paragraphs: [{ text: '前' }, { image: NOTE_IMAGE_ID, width: 400, height: 300 }, { text: '後' }] } }, [{ name: `files/${NOTE_IMAGE_ID}`, data: Buffer.from(PICTURE) }]);
const liveTrip = (publisher, handle, revPrefix, created) => ({
  publisher: ref(publisher), handle, originalLanguage: 'zh-Hant',
  liveRevisions: CODES.map((c) => ref(`${revPrefix}-${c}`)), liveLanguages: CODES, isTakenDown: 0,
  liveTitles: CODES.map((c) => `標題 ${c}`), dayCount: 2, countryCodes: ['JP', 'KR'], cover: asset('cover.png'),
});
const revisions = (prefix, descriptions) => Object.fromEntries(CODES.map((c) => [`${prefix}-${c}`, { languageCode: c, body: asset('body'), attachmentIDs: [], ...(descriptions?.[c] !== undefined ? { description: descriptions[c] } : {}) }]));
const lines = (n) => Array.from({ length: n }, (_, i) => `第${i + 1}行`).join('\n');
const onlyZh = (text) => ({ 'zh-Hant': text });

function records() {
  const author = {
    handle: 'rich', name: '旅人小凪', languageCode: 'zh-Hant', links: '[]',
    bioLanguages: CODES, bios: CODES.map((c) => D.author[c]),
    copyrightLanguages: ['en'], copyrights: ['© 2026 Rich Co. Photos CC BY 4.0.'],
    coverFocusX: 0.2, coverFocusY: 0.8, cover: asset('author-cover.png'), avatar: asset('avatar.png'),
  };
  return {
    'publisher-rich': author,
    'trip-rich-long': liveTrip('publisher-rich', 'long', 'rl'), ...revisions('rl', Object.fromEntries(CODES.map((c) => [c, KYUSHU[c]]))),
    'trip-rich-suburbs': liveTrip('publisher-rich', 'suburbs', 'rs'), ...revisions('rs', Object.fromEntries(CODES.map((c) => [c, SUBURBS[c]]))),
    'trip-rich-l12': liveTrip('publisher-rich', 'l12', 'r4'), ...revisions('r4', onlyZh(lines(12))),
    'trip-rich-l13': liveTrip('publisher-rich', 'l13', 'r5'), ...revisions('r5', onlyZh(lines(13))),
    'trip-rich-twelve': liveTrip('publisher-rich', 'twelve', 'rw'), ...revisions('rw', Object.fromEntries(CODES.map((c) => [c, lines(14)]))),   // 超過 12 行，六種語言都收合
    // 第十行是空行：收到有字的第九行
    'trip-rich-blank10': liveTrip('publisher-rich', 'blank10', 'rb10'), ...revisions('rb10', onlyZh(`${lines(9)}\n\n${lines(5)}`)),
    // 九行短字，第十行起是一條 57 字元的網址（390 寬會折成兩三行）再接四行字（總共超過 12 行）：切點落在網址中間
    'trip-rich-urlcut': liveTrip('publisher-rich', 'urlcut', 'ru'), ...revisions('ru', onlyZh(`${lines(9)}\nhttps://zhgchg.li/posts/958599363857/?utm_source=tripezgo\n${lines(4)}`)),
    // 網址從第一行就開始，長到超過十行
    // 英文長單字：第 10 行落在一個折成多行的長單字中間（390 寬）
    'trip-rich-longword': liveTrip('publisher-rich', 'longword', 'rlw'), ...revisions('rlw', Object.fromEntries(CODES.map((c) => [c, `${lines(9)}\n${'Supercalifragilisticexpialidocious'.repeat(4)}\n${lines(5)}`]))),
    'trip-rich-urlfirst': liveTrip('publisher-rich', 'urlfirst', 'rf'), ...revisions('rf', onlyZh(`https://example.com/${'a'.repeat(900)}\n${lines(3)}`)),
    'trip-rich-links': liveTrip('publisher-rich', 'links', 'rk'), ...revisions('rk', onlyZh('看 https://example.com/a?b=1&c=2。 還有 javascript:alert(1) 與 <b>粗</b>')),
    'trip-rich-note': liveTrip('publisher-rich', 'note', 'rn2'), ...Object.fromEntries(CODES.map((c) => [`rn2-${c}`, { languageCode: c, body: asset('body-note'), attachmentIDs: [] }])),
    'trip-rich-nodesc': liveTrip('publisher-rich', 'nodesc', 'rn'), ...revisions('rn', {}),          // 範本沒有描述：退回作者描述
    // 作者只有日文描述：中文頁兩者都沒有，整塊不出現（不跨語言）
    'publisher-jaonly': { handle: 'jaonly', name: '日本の人', languageCode: 'ja', links: '[]', bioLanguages: ['ja'], bios: ['日本語だけ'] },
    'trip-jaonly-x': liveTrip('publisher-jaonly', 'x', 'rj'), ...revisions('rj', {}),
    // 作者名「TripEZGo」：200% 大字時不能從字中間斷開
    'publisher-tripezgo': { handle: 'tripezgo', name: 'TripEZGo', languageCode: 'zh-Hant', links: '[]', avatar: asset('avatar.png') },
    'trip-tripezgo-x': liveTrip('publisher-tripezgo', 'x', 'rt'), ...revisions('rt', {}),
    // 國家篩選：日本 4（含一趟日韓）、南韓 2、泰國 1，共 6 趟
    'publisher-geo': { handle: 'geo', name: '地理人', languageCode: 'zh-Hant', links: '[]' },
    ...Object.fromEntries([['a', ['JP']], ['b', ['JP']], ['c', ['JP']], ['d', ['KR']], ['e', ['TH']], ['f', ['JP', 'KR']]].flatMap(([h, codes]) => [
      [`trip-geo-${h}`, { ...liveTrip('publisher-geo', h, `rg${h}`), countryCodes: codes }], ...Object.entries(revisions(`rg${h}`, {}))])),
    'publisher-one': { handle: 'one', name: '單一國', languageCode: 'zh-Hant', links: '[]' },
    'trip-one-a': { ...liveTrip('publisher-one', 'a', 'ro'), countryCodes: ['JP'] }, ...revisions('ro', {}),
    // 沒有封面、沒有描述、沒有版權文字的作者
    'publisher-bare': { handle: 'bare', name: '素人', languageCode: 'zh-Hant', links: '[]' },
    'trip-bare-x': liveTrip('publisher-bare', 'x', 'rb'), ...revisions('rb', {}),
  };
}
const created = {
  'trip-rich-note': ms('2026-01-01T00:00:00Z'),
  'trip-rich-long': ms('2026-05-01T00:00:00Z'), 'trip-rich-suburbs': ms('2025-03-01T00:00:00Z'), 'trip-rich-four': ms('2026-01-01T00:00:00Z'),
  'trip-rich-five': ms('2026-01-01T00:00:00Z'), 'trip-rich-links': ms('2026-01-01T00:00:00Z'), 'trip-rich-nodesc': ms('2026-01-01T00:00:00Z'),
  'trip-bare-x': ms('2024-12-31T23:59:59Z'),
};

async function setup(page, { scenario = {}, failCover = false } = {}) {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.route('https://cvws.icloud-content.com/**', (route) => {
    const name = route.request().url().split('/').pop();
    if (name === 'body-note') return route.fulfill({ body: Buffer.from(bodyWithImage()), headers: CORS });
    if (name === 'body') return route.fulfill({ body: Buffer.from(body()), headers: CORS });
    if (failCover && name === 'author-cover.png') return route.abort();
    return route.fulfill({ body: PICTURE, contentType: 'image/svg+xml', headers: CORS });
  });
  await page.addInitScript((s) => { window.__featured = s; }, { records: records(), created, qr: true, ...scenario });
}
const text = (locator) => locator.evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
const boxHeight = (page, selector) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().height);

/* ───── 描述 ───── */
test('描述：超過 12 行才收合成 10 行，收合只是框高（沒有刪節號、沒有 line-clamp），按鈕「閱讀更多」；展開後變「收合」', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/@rich/twelve');
  const desc = page.getByTestId('fx-desc');
  const more = desc.locator('.fx-desc-more');
  await expect(more).toHaveText('閱讀更多');
  const geometry = () => page.evaluate(() => {
    const box = document.querySelector('.fx-desc-box'); const p = document.querySelector('.fx-desc-t'); const cs = getComputedStyle(p);
    return { box: box.getBoundingClientRect().height, text: p.getBoundingClientRect().height, lh: parseFloat(cs.lineHeight), clamp: cs.webkitLineClamp, overflowBox: getComputedStyle(box).overflow, ellipsis: cs.textOverflow };
  });
  const cut = await geometry();
  expect(Math.abs(cut.box - 10 * cut.lh)).toBeLessThan(1);
  expect(cut.text).toBeGreaterThan(cut.box);
  expect(cut.clamp).toBe('none'); expect(cut.ellipsis).toBe('clip'); expect(cut.overflowBox).toBe('hidden');
  await more.click();
  await expect(more).toHaveText('收合');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  const open = await geometry();
  expect(Math.abs(open.box - open.text)).toBeLessThan(1);
  await more.click();
  await expect(more).toHaveText('閱讀更多');
  expect(Math.abs((await geometry()).box - 10 * cut.lh)).toBeLessThan(1);
});

test('描述：剛好 12 行整段顯示、沒有按鈕；13 行才收合成 10 行', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/@rich/l12');
  await expect(page.getByTestId('fx-desc')).toContainText('第12行');
  await expect(page.locator('.fx-desc-more')).toBeHidden();
  await expect(page.locator('.fx-desc.is-cut')).toHaveCount(0);
  await expect(page.getByTestId('fx-desc')).not.toContainText('閱讀更多');
  await page.goto('/@rich/l13');
  await expect(page.locator('.fx-desc-more')).toHaveText('閱讀更多');
  await expect(page.locator('.fx-desc.is-cut')).toHaveCount(1);
  const { box, lh } = await page.evaluate(() => ({ box: document.querySelector('.fx-desc-box').getBoundingClientRect().height, lh: parseFloat(getComputedStyle(document.querySelector('.fx-desc-t')).lineHeight) }));
  expect(Math.abs(box - 10 * lh)).toBeLessThan(1);   // 第十行有字：框剛好十行高
});

test('描述：第 10 行是空行時收到有字的第 9 行', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/@rich/blank10');
  await expect(page.getByTestId('fx-desc')).toBeVisible();
  const { box, lh } = await page.evaluate(() => ({ box: document.querySelector('.fx-desc-box').getBoundingClientRect().height, lh: parseFloat(getComputedStyle(document.querySelector('.fx-desc-t')).lineHeight) }));
  expect(Math.abs(box - 9 * lh)).toBeLessThan(1);
});

/* 切點不准落在網址中間：網址不跨過收合框的下緣（整條在上面可見，或整條在下面被蓋掉） */
const urlsAgainstCut = (page) => page.evaluate(() => {
  const bottom = document.querySelector('.fx-desc-box').getBoundingClientRect().bottom;
  return [...document.querySelectorAll('.fx-desc-t a')].map((a) => [...a.getClientRects()].map((r) => ({ top: r.top, bottom: r.bottom }))).map((rects) => ({
    crosses: rects.some((r) => r.top < bottom - 1 && r.bottom > bottom + 1), visibleLines: rects.filter((r) => r.bottom <= bottom + 1).length, lines: rects.length }));
});
test('描述：第 10 行落在網址裡面時，收在那個網址之前的行尾（390 寬）', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/@rich/urlcut');
  await expect(page.locator('.fx-desc-more')).toHaveText('閱讀更多');
  const [url] = await urlsAgainstCut(page);
  expect(url.lines).toBeGreaterThan(1);                 // 網址真的折行了，這個測試才有意義
  expect(url.crosses).toBe(false);
  expect(url.visibleLines).toBe(0);                     // 網址整條在被蓋掉的那一側
  const { box, lh } = await page.evaluate(() => ({ box: document.querySelector('.fx-desc-box').getBoundingClientRect().height, lh: parseFloat(getComputedStyle(document.querySelector('.fx-desc-t')).lineHeight) }));
  expect(Math.abs(box - 9 * lh)).toBeLessThan(1);       // 收在網址前的第九行
  await page.locator('.fx-desc-more').click();
  await expect(page.locator('.fx-desc-t a')).toBeVisible();
});

test('描述：網址從第一行就開始、長過 12 行：整條網址留在可見範圍內，不從中間切', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/@rich/urlfirst');
  await expect(page.getByTestId('fx-desc')).toBeVisible();
  const [url] = await urlsAgainstCut(page);
  expect(url.crosses).toBe(false);
  expect(url.visibleLines).toBe(url.lines);
});

test('描述：定稿的英文、日文（含最長的九州 8 日）在 390 寬整段看得到、不收合', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 900 });
  for (const [path, lang] of [['/@rich/suburbs', 'en'], ['/@rich/suburbs', 'ja'], ['/@rich/long', 'en'], ['/@rich/long', 'ja'], ['/@rich/long', 'zh']]) {
    await page.goto(`${path}?lang=${lang}`);
    await expect(page.getByTestId('fx-desc')).toBeVisible();
    await expect(page.locator('.fx-desc-more')).toBeHidden();
    await expect(page.locator('.fx-desc.is-cut')).toHaveCount(0);
    const full = await page.evaluate(() => { const b = document.querySelector('.fx-desc-box').getBoundingClientRect().height; const t = document.querySelector('.fx-desc-t').getBoundingClientRect().height; return Math.abs(b - t) < 1; });
    expect(full, `${path} ${lang}`).toBe(true);
  }
});

test('描述：英文長單字不被切在中間（第 10 行落在折成多行的單字裡，收在單字之前）', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/@rich/longword?lang=en');
  await expect(page.locator('.fx-desc-more')).toHaveText('Read more');
  const r = await page.evaluate(() => {
    const p = document.querySelector('.fx-desc-t'); const box = document.querySelector('.fx-desc-box').getBoundingClientRect(); const lh = parseFloat(getComputedStyle(p).lineHeight);
    const node = [...p.childNodes].find((n) => n.nodeType === 3); const m = /Supercali\S+/.exec(node.data);
    const range = document.createRange(); range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
    const rects = [...range.getClientRects()].filter((x) => x.width > 0);
    return { lines: rects.length, crosses: rects.some((x) => x.top < box.bottom - 1 && x.bottom > box.bottom + 1), visible: rects.filter((x) => x.bottom <= box.bottom + 1).length, boxLines: Math.round(box.height / lh) };
  });
  expect(r.lines).toBeGreaterThan(1);       // 單字真的折行了
  expect(r.crosses).toBe(false);
  expect(r.visible).toBe(0);                // 整個字在被蓋掉的那一側
  expect(r.boxLines).toBe(9);
});

test('描述：收合與展開用字六語（香港站收合用「收起」）', async ({ page }) => {
  await setup(page);
  const expected = { zh: ['閱讀更多', '收合'], 'zh-hk': ['閱讀更多', '收起'], 'zh-cn': ['阅读更多', '收起'], en: ['Read more', 'Collapse'], ja: ['続きを読む', '閉じる'], ko: ['더 보기', '접기'] };
  for (const [ui, [more, less]] of Object.entries(expected)) {
    await page.goto(`/@rich/twelve?lang=${ui}`);
    const button = page.locator('.fx-desc-more');
    await expect(button).toHaveText(more);
    await button.click();
    await expect(button).toHaveText(less);
  }
});

test('描述：網址只收 http(s)、尾端標點不算、其餘一律當文字（含標籤）', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/links');
  const links = page.locator('.fx-desc-t a');
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAttribute('href', 'https://example.com/a?b=1&c=2');
  await expect(links).toHaveText('https://example.com/a?b=1&c=2');
  await expect(links).toHaveAttribute('rel', 'noopener noreferrer nofollow');
  await expect(page.locator('.fx-desc-t')).toContainText('javascript:alert(1)');
  await expect(page.locator('.fx-desc-t')).toContainText('<b>粗</b>');
  await expect(page.locator('.fx-desc-t b')).toHaveCount(0);
});

for (const width of [390, 768, 1280]) {
  test(`描述：最長的真網址在任何位置換行，不撐破版面（寬 ${width}）`, async ({ page }) => {
    await setup(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/@rich/suburbs');
    const more = page.locator('.fx-desc-more');
    if (await more.isVisible()) await more.click();
    const link = page.locator('.fx-desc-t a');
    await expect(link).toHaveText(/https:\/\/zhgchg\.li\/posts\/958599363857\/\?utm_source=tripezgo/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const fits = await page.evaluate(() => { const box = document.querySelector('.fx-desc-t').getBoundingClientRect(); return [...document.querySelectorAll('.fx-desc-t a')[0].getClientRects()].every((r) => r.right <= box.right + 1); });
    expect(fits).toBe(true);
  });
}

test('描述：範本沒有描述就退回作者描述（同一個語言）；不加「關於作者」小標', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/nodesc');
  await expect(page.getByTestId('fx-desc')).toContainText('這裡的旅程都來自小編實際走過的遊記');
  await page.goto('/@rich/nodesc?lang=en');
  await expect(page.getByTestId('fx-desc')).toContainText('Every trip here comes from a journey');
  await expect(page.getByText('關於作者')).toHaveCount(0);
});

test('描述：兩者都沒有（或只有別的語言）整塊不出現，不留空的區塊', async ({ page }) => {
  await setup(page);
  for (const path of ['/@bare/x', '/@jaonly/x']) {
    await page.goto(path);
    await expect(page.getByTestId('fx-title')).toBeVisible();
    await expect(page.getByTestId('fx-desc')).toHaveCount(0);
    await expect(page.locator('.fx-desc')).toHaveCount(0);
  }
});

test('語言：?lang= 帶進來時描述、版權都跟著那個語言', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/long?lang=ja');
  await expect(page.getByTestId('fx-desc')).toContainText('8日で九州をひと回り');
  await expect(page.getByTestId('fx-copyright')).toContainText('ここの文章と写真は作成者が提供したもの');
  await page.goto('/@rich/long?lang=ko');
  await expect(page.getByTestId('fx-desc')).toContainText(KYUSHU.ko.slice(0, 12));
  await expect(page.getByTestId('fx-copyright')).toContainText('이 글과 사진은 작성자가 제공한 것이며');
});

/* ───── 版權宣告 ───── */
/* 以 App main 的版權文字為準（brain 2026-12-24）：Scripts/i18n/maps/FeaturedTrip.json 的 featuredtrip.copyright.*。
 * App 單趟頁與作者頁用同一句預設句（「這裡的文字與照片…」）；沒有年份（讀不到第一次上線年份）時省略年份。 */
const FIRST = {
  zh: '© 2026 旅人小凪。這裡的文字與照片由作者提供，著作權屬於作者或原權利人。', 'zh-hk': '© 2026 旅人小凪。此處的文字與照片由作者提供，著作權屬於作者或原權利人。',
  'zh-cn': '© 2026 旅人小凪。这里的文字与照片由作者提供，著作权属于作者或原权利人。',
  en: '© 2026 旅人小凪. Text and photos here were provided by the author; copyright belongs to the author or the original rights holders.',
  ja: '© 2026 旅人小凪。ここの文章と写真は作成者が提供したもので、著作権は作成者または元の権利者に帰属します。',
  ko: '© 2026 旅人小凪. 이 글과 사진은 작성자가 제공한 것이며, 저작권은 작성자 또는 원 권리자에게 있습니다.',
};
const TRIP_FIRST = FIRST;
const REST = {
  zh: '你可以把它建立成自己的旅程供個人使用；轉載、商業使用等其他用途，請先取得作者同意。', 'zh-hk': '你可以將它建立成自己的旅程供個人使用；轉載、商業使用等其他用途，請先取得作者同意。',
  'zh-cn': '你可以把它创建成自己的旅程供个人使用；转载、商业使用等其他用途，请先征得作者同意。', en: 'You can create your own trip from it for personal use. For other uses, such as republishing or commercial use, ask the author first.',
  ja: '自分の旅程として作成し、個人で使うことができます。転載や商用利用などそのほかの用途には、作成者の許可を得てください。', ko: '이 여행을 바탕으로 내 여행을 만들어 개인용으로 사용할 수 있습니다. 재게시나 상업적 이용 등 그 밖의 용도는 먼저 작성자의 허락을 받아 주세요.',
};
const LINK = { zh: '回報侵權', 'zh-hk': '回報侵權', 'zh-cn': '举报侵权', en: 'Report infringement', ja: '権利侵害を報告', ko: '권리 침해 신고' };

test('版權：單趟頁預設句（年份＝第一次上線那年、作者名）六語逐字，後面固定一句加回報連結', async ({ page }) => {
  await setup(page);
  for (const ui of ['zh', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko']) {
    if (ui === 'en') continue;   // 英文版 rich 有自訂版權文字，另測
    await page.goto(`/@rich/long?lang=${ui}`);
    const sep = ui === 'ko' ? ' ' : '';
    expect(await text(page.getByTestId('fx-copyright'))).toBe(`${TRIP_FIRST[ui]}${sep}${REST[ui]}${sep}${LINK[ui]}`);
    await expect(page.getByTestId('fx-copyright-report')).toHaveText(LINK[ui]);
  }
});

test('版權：作者自訂版權文字（英文）整句換掉第一句，固定句與回報連結照常；沒有自訂的語言用預設句', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/long?lang=en');
  expect(await text(page.getByTestId('fx-copyright'))).toBe(`© 2026 Rich Co. Photos CC BY 4.0. ${REST.en} ${LINK.en}`);
  await expect(page.getByTestId('fx-copyright')).not.toContainText('Text and photos in this trip');
  await page.goto('/@rich/long');
  await expect(page.getByTestId('fx-copyright')).toContainText(TRIP_FIRST.zh);
});

test('版權：作者頁用自己的第一句；年份是這位作者最早上線那一趟的年份（UTC）', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich');
  expect(await text(page.getByTestId('fx-copyright'))).toBe(`© 2025 旅人小凪。這裡的文字與照片由作者提供，著作權屬於作者或原權利人。${REST.zh}${LINK.zh}`);
  for (const ui of ['zh-hk', 'zh-cn', 'ja', 'ko']) {   // 作者頁與單趟頁同一句預設句（App）
    await page.goto(`/@rich?lang=${ui}`);
    const sep = ui === 'ko' ? ' ' : '';
    expect(await text(page.getByTestId('fx-copyright'))).toBe(`${FIRST[ui].replace('2026', '2025')}${sep}${REST[ui]}${sep}${LINK[ui]}`);
  }
  await page.goto('/@rich');
  await page.goto('/@rich?lang=en');
  expect(await text(page.getByTestId('fx-copyright'))).toBe(`© 2026 Rich Co. Photos CC BY 4.0. ${REST.en} ${LINK.en}`);
  await page.goto('/@bare');   // 23:59:59 UTC 的最後一秒仍是 2024
  await expect(page.getByTestId('fx-copyright')).toContainText('© 2024 素人。這裡的文字與照片由作者提供');
});

test('版權：「回報侵權」開現有的回報信，預選「侵權」分類（單趟頁與作者頁）', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/long');
  const href = await page.getByTestId('fx-copyright-report').getAttribute('href');
  expect(href).toBe(reportMailto({ publisher: 'rich', trip: 'long', category: 'infringement', language: 'zh-Hant', pageURL: 'http://localhost:4173/@rich/long' }));
  expect(decodeURIComponent(href)).toContain('回報範本：@rich/long（侵權）');
  await page.goto('/@rich?lang=en');
  const author = await page.getByTestId('fx-copyright-report').getAttribute('href');
  expect(decodeURIComponent(author)).toContain('Template report: @rich (Infringement)');
});

test('版權：小字、不收合、不是卡片、上方沒有分隔線、在頁尾正上方；對比夠', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/long');
  const cpr = page.getByTestId('fx-copyright');
  await expect(cpr).toBeVisible();
  const s = await cpr.evaluate((el) => {
    const cs = getComputedStyle(el); const wrap = el.parentElement; const wcs = getComputedStyle(wrap); const footer = document.querySelector('.site-footer');
    return { top: cs.borderTopWidth, all: cs.borderTopStyle + cs.borderBottomStyle + cs.borderLeftStyle, bg: cs.backgroundColor, shadow: cs.boxShadow, wrapTop: wcs.borderTopWidth, fontSize: parseFloat(cs.fontSize), bodySize: parseFloat(getComputedStyle(document.body).fontSize),
      gap: footer.getBoundingClientRect().top - wrap.getBoundingClientRect().bottom, clamp: cs.webkitLineClamp };
  });
  expect(s.top).toBe('0px'); expect(s.wrapTop).toBe('0px'); expect(s.all).toBe('nonenonenone');
  expect(s.bg).toBe('rgba(0, 0, 0, 0)'); expect(s.shadow).toBe('none'); expect(s.clamp).toBe('none');
  expect(s.fontSize).toBeLessThan(s.bodySize);
  expect(s.gap).toBeLessThan(120);
  // 版權宣告前的最後一個元素不是 <hr>
  expect(await page.locator('hr').count()).toBe(0);
});

/* ───── 作者封面 ───── */
test('作者封面：依作者指定的焦點裁（沒指定是正中間）；桌機 3:1、手機 2:1', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/@rich');
  const img = page.locator('[data-testid="fx-author-cover"] img');
  await expect(img).toHaveCSS('object-position', '20% 80%');
  await expect(img).toHaveCSS('object-fit', 'cover');
  let box = await page.getByTestId('fx-author-cover').boundingBox();
  expect(Math.abs(box.width / box.height - 3)).toBeLessThan(0.05);
  await page.setViewportSize({ width: 390, height: 900 });
  box = await page.getByTestId('fx-author-cover').boundingBox();
  expect(Math.abs(box.width / box.height - 2)).toBeLessThan(0.05);
});

test('作者封面：沒有封面就沒有封面區，不留空色塊', async ({ page }) => {
  await setup(page);
  await page.goto('/@bare');
  await expect(page.getByTestId('fx-author-name')).toBeVisible();
  await expect(page.getByTestId('fx-author-cover')).toHaveCount(0);
  await expect(page.locator('.fx-apg > .fx-wrap > .fx-cover')).toHaveCount(0);
});

for (const width of [390, 1280]) {
  test(`作者封面：載入失敗時保持同高，只留底色（寬 ${width}）`, async ({ page, browser }) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page);
    await page.goto('/@rich');
    await expect(page.locator('[data-testid="fx-author-cover"] img')).toBeVisible();
    await page.waitForTimeout(300);
    const good = await boxHeight(page, '[data-testid="fx-author-cover"]');
    const failing = await browser.newPage({ viewport: { width, height: 900 } });
    await setup(failing, { failCover: true });
    await failing.goto('/@rich');
    await expect(failing.getByTestId('fx-author-name')).toBeVisible();
    await failing.waitForTimeout(500);
    expect(Math.abs((await boxHeight(failing, '[data-testid="fx-author-cover"]')) - good)).toBeLessThan(0.5);
    await expect(failing.getByTestId('fx-author-cover')).toHaveCSS('background-color', /rgb/);
    await failing.close();
  });
}

/* ───── 旅程頁抬頭（方向 A） ───── */
test('旅程頁：封面上有天數與國家籌碼；作者列在標題下一行、沒有分隔線也不顯示代稱', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/long');
  await expect(page.getByTestId('fx-pills')).toHaveText(/2 天.*日本.*南韓/);
  await expect(page.locator('.fx-cover .fx-pills')).toHaveCount(1);
  const by = page.getByTestId('fx-author');
  await expect(by).not.toContainText('@rich');
  const border = await by.evaluate((el) => getComputedStyle(el).borderTopWidth + getComputedStyle(el).borderBottomWidth);
  expect(border).toBe('0px0px');
  const order = await page.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return [y('.fx-cover'), y('.fx-hero h1'), y('.fx-by'), y('.fx-desc'), y('.fx-acts'), y('.fx-seg')]; });
  expect([...order].sort((a, b) => a - b)).toEqual(order);
});

/* ───── 作者名「TripEZGo」在字級 200% ─────
 * 200% 的等效：390 寬的視窗放大到 200%，版面是 195 CSS px 寬、裝置像素比 2。名稱只有放不下時才整個詞換到下一行，不從字中間斷開，也不被截掉。 */
for (const width of [240, 195]) {
  test(`作者名 TripEZGo 在 200% 大字不從字中間斷開、不被截掉（版面寬 ${width}）`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await setup(page);
    for (const path of ['/@tripezgo/x', '/@tripezgo']) {
      await page.goto(path);
      await expect(page.locator('.fx-by span:not(.fx-av), .fx-tp-by span:not(.fx-av), [data-testid="fx-author-name"]').first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const report = await page.evaluate(() => [...document.querySelectorAll('.fx-by > span:not(.fx-av), .fx-tp-by > span:not(.fx-av), [data-testid="fx-author-name"]')]
        .filter((el) => el.textContent.trim() === 'TripEZGo').map((el) => {
          const range = document.createRange(); range.selectNodeContents(el);
          const rects = [...range.getClientRects()].filter((r) => r.width > 0);
          return { fragments: rects.length, clipped: el.scrollWidth > el.clientWidth + 1, right: Math.max(...rects.map((r) => r.right)), left: Math.min(...rects.map((r) => r.left)), wrap: getComputedStyle(el).whiteSpace };
        }));
      expect(report.length, path).toBeGreaterThan(0);
      for (const r of report) {
        expect(r.fragments, `${path} 名稱被拆成 ${r.fragments} 段`).toBe(1);
        expect(r.clipped, path).toBe(false);
        expect(r.wrap, '不准用 nowrap 去躲').not.toBe('nowrap');
        expect(r.left).toBeGreaterThanOrEqual(0);
        expect(r.right, `${path} 名稱超出視窗`).toBeLessThanOrEqual(width + 1);
      }
    }
    // 頭像、名稱、箭頭放不下一行時折成兩行，而不是撐出外框或疊在一起
    await page.goto('/@tripezgo/x');
    await expect(page.getByTestId('fx-author')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const contained = await page.evaluate(() => { const by = document.querySelector('.fx-by'); const box = by.getBoundingClientRect(); return [...by.children].every((c) => { const r = c.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1 && r.right <= innerWidth + 1; }); });
    expect(contained).toBe(true);
    await context.close();
  });
}

/* ───── 抬頭的細節（票 12 覆核） ───── */
test('旅程頁：「最後更新」在描述下面、主鈕上面', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/long');
  await expect(page.locator('.fx-stamp')).toHaveText('最後更新 2026/12/22');
  const y = await page.evaluate(() => { const top = (s) => document.querySelector(s).getBoundingClientRect().top; return [top('.fx-desc'), top('.fx-stamp'), top('.fx-acts')]; });
  expect([...y].sort((a, b) => a - b)).toEqual(y);
});

test('總覽：內容直接是頁面內容，不包卡片（沒有框、沒有內距、沒有底色），左緣跟封面對齊', async ({ page }) => {
  await setup(page);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/@rich/long');
    await expect(page.getByTestId('fx-overview')).toBeVisible();
    const r = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="fx-overview"] section'); const cs = getComputedStyle(card);
      return { border: cs.borderTopWidth + cs.borderLeftWidth, padding: cs.paddingTop + cs.paddingLeft, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius,
        cardLeft: card.getBoundingClientRect().left, coverLeft: document.querySelector('.fx-cover').getBoundingClientRect().left };
    });
    expect(r.border, `寬 ${width}`).toBe('0px0px'); expect(r.padding).toBe('0px0px'); expect(r.bg).toBe('rgba(0, 0, 0, 0)'); expect(r.radius).toBe('0px');
    expect(Math.abs(r.cardLeft - r.coverLeft)).toBeLessThan(1);
  }
});

test('標題只有一行時真頁用自然高度，不預留第二行（骨架才預留）', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/@rich/long');
  await expect(page.getByTestId('fx-title')).toBeVisible();
  const r = await page.evaluate(() => { const h = document.querySelector('.fx-hero h1'); const by = document.querySelector('.fx-by'); const lh = parseFloat(getComputedStyle(h).lineHeight);
    return { lines: Math.round(h.getBoundingClientRect().height / lh), gap: by.getBoundingClientRect().top - h.getBoundingClientRect().bottom }; });
  expect(r.lines).toBe(1);
  expect(r.gap).toBeLessThan(12);
});

/* ───── 作者頁的國家篩選 ───── */
test('作者頁國家篩選：「全部」加有旅程的國家（名稱＋數量，多的在前）；選了只剩那個國家的旅程，標題的總數不變', async ({ page }) => {
  await setup(page);
  await page.goto('/@geo');
  const chips = page.locator('[data-action="country"]');
  await expect(chips).toHaveText(['全部', '日本 4', '南韓 2', '泰國 1']);
  await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('fx-trip-card')).toHaveCount(6);
  await page.getByTestId('fx-country-KR').click();
  await expect(page.getByTestId('fx-trip-card')).toHaveCount(2);
  await expect(page.getByTestId('fx-country-KR')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('fx-country-all')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('fx-country-KR')).toBeFocused();
  await expect(page.locator('.fx-trips h2 .fx-n')).toHaveText('6');
  await page.getByTestId('fx-country-TH').click();
  await expect(page.getByTestId('fx-trip-card')).toHaveCount(1);
  await page.getByTestId('fx-country-all').click();
  await expect(page.getByTestId('fx-trip-card')).toHaveCount(6);
});

test('作者頁國家篩選：版權宣告在清單最底；只有一個國家時沒有篩選', async ({ page }) => {
  await setup(page);
  await page.goto('/@geo');
  await page.getByTestId('fx-country-KR').click();
  const order = await page.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return [y('.fx-filter'), y('.fx-grid'), y('.fx-cpr'), y('.site-footer')]; });
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  await page.goto('/@one');
  await expect(page.getByTestId('fx-trip-card')).toHaveCount(1);
  await expect(page.getByTestId('fx-filter')).toHaveCount(0);
});

test('作者頁國家篩選：排不下就換行，不橫向捲動；每顆至少 44 高', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 240, height: 900 });
  await page.goto('/@geo');
  await expect(page.getByTestId('fx-filter')).toBeVisible();
  const r = await page.evaluate(() => { const f = document.querySelector('.fx-filter'); const rows = new Set([...f.children].map((c) => Math.round(c.getBoundingClientRect().top)));
    return { overflow: f.scrollWidth - f.clientWidth, rows: rows.size, minH: Math.min(...[...f.children].map((c) => c.getBoundingClientRect().height)), page: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  expect(r.overflow).toBeLessThanOrEqual(0); expect(r.rows).toBeGreaterThan(1); expect(r.minH).toBeGreaterThanOrEqual(44); expect(r.page).toBeLessThanOrEqual(0);
});

/* ───── 總覽的閱讀欄（稿 A23：max-width 720，約內容寬的七成；圖跟著欄寬） ───── */
test('總覽：1280 寬是限寬的閱讀欄（約內容寬七成、720px），圖跟著欄寬；390、768 照舊滿欄', async ({ page }) => {
  await setup(page);
  const measure = () => page.evaluate(() => {
    const content = document.querySelector('.fx-hero .fx-cover').getBoundingClientRect().width;   // 內容寬（封面是滿內容寬）
    const col = document.querySelector('[data-testid="fx-overview"]').getBoundingClientRect().width;
    const card = document.querySelector('[data-testid="fx-overview"] .fx-card').getBoundingClientRect();
    const img = document.querySelector('.fx-note-img').getBoundingClientRect();
    return { content, col, ratio: col / content, imgWidth: img.width, cardWidth: card.width, imgInside: img.left >= card.left - 0.5 && img.right <= card.right + 0.5 };
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/@rich/note');
  await expect(page.getByTestId('fx-overview')).toBeVisible();
  await expect(page.locator('.fx-note-img')).toBeVisible();
  const wide = await measure();
  expect(wide.ratio).toBeGreaterThan(0.66); expect(wide.ratio).toBeLessThan(0.72);
  expect(Math.abs(wide.col - 720)).toBeLessThan(1);
  expect(Math.abs(wide.imgWidth - wide.cardWidth)).toBeLessThan(1); expect(wide.imgInside).toBe(true);
  expect(wide.imgWidth).toBeLessThan(wide.content * 0.72);
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const r = await measure();
    expect(r.ratio, `寬 ${width}`).toBeGreaterThan(0.98);
  }
});

/* ───── 封面重複（App 的規則：封面在頁首，總覽的卡片不再放同一張封面；總覽本文裡的圖照常） ───── */
test('總覽：頁首已經是封面，總覽開頭不再放同一張封面圖（390、1280）', async ({ page }) => {
  await setup(page);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/@rich/long');
    await expect(page.getByTestId('fx-overview')).toBeVisible();
    const r = await page.evaluate(() => { const cover = document.querySelector('.fx-cover-img')?.src; const imgs = [...document.querySelectorAll('[data-testid="fx-overview"] img')];
      return { cover, inOverview: imgs.length, sameAsCover: imgs.filter((i) => i.src === cover).length, headCovers: document.querySelectorAll('.fx-hero .fx-cover-img').length }; });
    expect(r.headCovers, `寬 ${width}`).toBe(1);
    expect(r.sameAsCover).toBe(0);
    expect(r.inOverview).toBe(0);
  }
});

test('總覽：本文裡的圖（跟封面不同的圖）照常顯示，位置在它的段落之間', async ({ page }) => {
  await setup(page);
  await page.goto('/@rich/note');
  const imgs = page.locator('[data-testid="fx-overview"] img');
  await expect(imgs).toHaveCount(1);
  await expect(imgs.first()).toHaveClass(/fx-note-img/);
  const src = await imgs.first().getAttribute('src');
  expect(src.startsWith('blob:')).toBe(true);
  const order = await page.evaluate(() => { const ps = [...document.querySelectorAll('[data-testid="fx-overview"] .fx-card > *')].map((e) => e.tagName + ':' + (e.textContent || '')); return ps; });
  expect(order.join('|')).toMatch(/P:前\|IMG:\|P:後/);
});

/* ───── 版權：英文預設句、沒有年份時省略年份（App：featuredtrip.copyright.default.noyear） ───── */
test('版權：英文預設句；讀不到第一次上線年份時省略年份', async ({ page }) => {
  await setup(page);
  await page.goto('/@bare/x?lang=en');
  expect(await text(page.getByTestId('fx-copyright'))).toBe(`© 2024 素人. Text and photos here were provided by the author; copyright belongs to the author or the original rights holders. ${REST.en} ${LINK.en}`);
  await page.goto('/@jaonly/x?lang=ja');   // 這趟沒有建立時間
  expect(await text(page.getByTestId('fx-copyright'))).toBe(`© 日本の人。ここの文章と写真は作成者が提供したもので、著作権は作成者または元の権利者に帰属します。${REST.ja}${LINK.ja}`);
});
