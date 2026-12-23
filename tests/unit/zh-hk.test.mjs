/* 香港繁中站（zh-hk.tripezgo.com，2026-12-23 加）：用詞對照、產生的頁面、/open/、MapKit token、頁尾。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
await import('../../assets/js/zh-hk-vocab.js');
await import('../../assets/js/zh-hk.js');
const { hk, deep } = globalThis.tzHk;
const PAGES = ['zh-hk/index.html', 'zh-hk/privacy.html', 'zh-hk/terms.html', 'zh-hk/contact/index.html', 'zh-hk/announcements/index.html'];
/** 頁面上看得到的字（去掉 script、style、標籤） */
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '\n');

test('用詞對照：瀏覽器端的規則與 tools/zh-hk-vocab.json 是同一份', () => {
  const rules = JSON.parse(read('tools/zh-hk-vocab.json')).rules;
  assert.deepEqual(globalThis.tzHkRules, rules);
  assert.match(read('assets/js/zh-hk-vocab.js'), /^\/\/ 由 tools\/home-i18n-hk\.py/);
});

test('用詞對照：App 的 zh-Hant-HK 用詞（網絡、相片、帳戶、私隱、日曆、便利店、日），數字與「週」的特例', () => {
  assert.equal(hk('沒有網路時，用照片建立帳號；隱私權政策與行事曆；超商'), '沒有網絡時，用相片建立帳戶；私隱政策與日曆；便利店');
  assert.equal(hk('5 天 4 夜、第 2 天、每天、今天、一天一頁、天氣'), '5 日 4 夜、第 2 日、每日、今日、一日一頁、天氣');
  assert.equal(hk('使用者、電子郵件、行動網路'), '用戶、電郵、流動網絡');
  assert.equal(hk('每週、Premium 提供週、月、年自動續訂'), '每星期、Premium 提供每星期、每月、每年自動續訂');
  assert.equal(hk('Apple 日曆的週檢視'), 'Apple 日曆的週檢視');   // 週檢視是 iOS 日曆的名稱，不換
  const s = '隱私權政策與行事曆、5 天、今天、網路、帳號、照片、每週、使用者';
  assert.equal(hk(hk(s)), hk(s), '換過的再換一次不能再變（瀏覽器端的觀察器靠這個停下來）');
  assert.deepEqual(deep({ a: ['網路', () => '帳號'], n: 3 }).a[0], '網絡');
  assert.equal(deep(() => '照片')(), '相片');
});

test('每一頁都是香港版：html lang、canonical、hreflang、og:locale、沒有台灣用詞', () => {
  for (const file of PAGES) {
    const html = read(file);
    const url = 'https://tripezgo.com/' + file.replace(/index\.html$/, '');
    assert.match(html, /<html lang="zh-Hant-HK">/, file);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), file);
    assert.ok(html.includes(`<link rel="alternate" hreflang="zh-Hant-HK" href="${url}">`), file);
    assert.ok(html.includes('<meta property="og:locale" content="zh_HK">'), file);
    assert.ok(html.includes('https://tripezgo.com/assets/img/og-zh-hk.png'), file);
    const text = visible(html);
    // 這幾個詞在台灣繁中與香港繁中不同；頁面上看得到的字裡不能有台灣那一邊
    assert.doesNotMatch(text, /隱私權政策|行事曆|網路|照片|帳號|使用者|便利商店|超商|計程車|大眾運輸/, file);
  }
});

test('香港版的頁面字與瀏覽器端轉換器一致：把頁面上每段字再過一次 hk() 不會變（Python 建置與 JavaScript 規則同步）', () => {
  for (const file of PAGES) {
    const text = visible(read(file));
    for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) assert.equal(hk(line), line, file + '：' + line);
  }
});

test('香港版首頁：限時活動不放台灣的價格；FAQ 的語言列出台灣與香港；連結全指向 /zh-hk/', () => {
  const html = read('zh-hk/index.html');
  assert.doesNotMatch(html, /NT\$/);
  assert.match(html, /繁體中文（台灣、香港）、簡體中文、英文、日文與韓文/);
  assert.match(html, /<script src="\/assets\/js\/zh-hk-vocab\.js"><\/script>\s*<script src="\/assets\/js\/zh-hk\.js"><\/script>/);
  assert.ok(html.includes('class="brand" href="/zh-hk/"'));
  for (const href of ['/zh-hk/privacy.html', '/zh-hk/terms.html', '/zh-hk/contact/', '/zh-hk/announcements/']) assert.ok(html.includes(`href="${href}"`), href);
  assert.doesNotMatch(html, /href="\/(?:privacy\.html|terms\.html|contact\/|announcements\/)"/);
});

test('隱私權與條款：只換用詞，法律內容一個字不動（準據法、引用的法規名稱）', () => {
  const tw = read('terms.html'), terms = read('zh-hk/terms.html');
  assert.ok(tw.includes('中華民國（台灣）法律為準據法') && terms.includes('中華民國（台灣）法律為準據法'));
  assert.ok(terms.includes('台灣台北地方法院'));
  assert.ok(read('zh-hk/privacy.html').includes('中華民國《個人資料保護法》'));
  // 章節數與段落數與台灣那份一樣：沒有多一段、少一段
  for (const page of ['privacy.html', 'terms.html']) {
    const count = (html, tag) => (html.match(new RegExp('<' + tag + '[ >]', 'g')) || []).length;
    for (const tag of ['h2', 'h3', 'p', 'li', 'section']) assert.equal(count(read('zh-hk/' + page), tag), count(read(page), tag), page + ' <' + tag + '>');
  }
});

test('/open/：主站依選過的語言＞瀏覽器（zh-HK／zh-MO 走香港、簡體走 zh-cn、韓文走 ko）；語言子網域一律用自己的語言', () => {
  const html = read('open/index.html');
  assert.ok(html.includes("disabled: '此連結已停用'"));   // 香港書面語（使用者 2026-12-23：全站書面語，不用 App 的粵語口語）
  const block = html.slice(html.indexOf('  var HOSTS = '), html.indexOf('\n', html.indexOf('  var key = ')));
  const run = (tag, saved = null, hostname = 'tripezgo.com') => new Function('STRINGS', 'localStorage', 'navigator', 'location', `${block}; return key;`)(
    { zh: 1, 'zh-hk': 1, 'zh-cn': 1, en: 1, ja: 1, ko: 1 }, { getItem: () => saved }, { language: tag }, { hostname });
  for (const [tag, key] of [['zh-hk', 'zh-hk'], ['zh-mo', 'zh-hk'], ['zh-hant-hk', 'zh-hk'], ['zh-hant-mo', 'zh-hk'], ['zh-tw', 'zh'], ['zh-hant', 'zh'], ['zh-hans-hk', 'zh-cn'], ['zh-cn', 'zh-cn'], ['zh', 'zh'], ['ja-jp', 'ja'], ['ko-kr', 'ko'], ['fr', 'en']]) assert.equal(run(tag), key, tag);
  assert.equal(run('en-us', 'zh-hk'), 'zh-hk', '主站：公開頁上選過的語言（tez.lang）優先');
  for (const [sub, key] of [['en', 'en'], ['ja', 'ja'], ['ko', 'ko'], ['zh-tw', 'zh'], ['zh-cn', 'zh-cn'], ['zh-hk', 'zh-hk']]) {
    assert.equal(run('fr', sub === 'ja' ? 'en' : 'ja', sub + '.tripezgo.com'), key, sub + '：子網域蓋過選過的語言與瀏覽器');
  }
});

test('MapKit：香港站有自己的 token，origin 限 https://zh-hk.tripezgo.com，與其他站同一把 key、同樣到期', () => {
  const config = read('trip/config.js');
  const claims = (origin) => {
    const token = config.match(new RegExp("'" + origin.replace(/[.]/g, '\\.') + "': '([^']+)'"))[1];
    return { header: JSON.parse(Buffer.from(token.split('.')[0], 'base64url')), claims: JSON.parse(Buffer.from(token.split('.')[1], 'base64url')) };
  };
  const hkToken = claims('https://zh-hk.tripezgo.com'), tw = claims('https://zh-tw.tripezgo.com');
  assert.equal(hkToken.claims.origin, 'https://zh-hk.tripezgo.com');
  assert.equal(hkToken.header.kid, tw.header.kid);
  assert.equal(hkToken.claims.iss, tw.claims.iss);
  assert.equal(hkToken.claims.exp, tw.claims.exp);
});

test('頁尾（精選旅程頁與 /open/ 畫的那一份）：香港繁中有自己的字；六種語言的介面都完整列出六個語言（含目前這個，稿上七站都列）', async () => {
  const { footerHtml, brandHtml } = await import('../../assets/js/chrome.js');
  const footer = footerHtml('zh-hk');
  assert.match(footer, /href="\/zh-hk\/privacy\.html">私隱政策</);
  assert.match(footer, /href="\/zh-hk\/terms\.html">用戶條款</);
  assert.match(brandHtml('zh-hk'), /href="\/zh-hk\/"/);
  const expected = [['/', 'zh-Hant', '繁體中文（台灣）'], ['/zh-hk/', 'zh-Hant-HK', '繁體中文（香港）'], ['/zh-cn/', 'zh-Hans', '简体中文'], ['/en/', 'en', 'English'], ['/ja/', 'ja', '日本語'], ['/ko/', 'ko', '한국어']];
  for (const lang of ['zh', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko']) {
    const html = footerHtml(lang);
    const listed = [...html.matchAll(/<a href="([^"]+)" hreflang="([^"]+)" lang="[^"]+">([^<]+)<\/a>/g)].map((m) => [m[1], m[2], m[3]]);
    assert.deepEqual(listed, expected, lang);
  }
});

test('/announcements/：香港頁用 zh 那一份公告，標題內文換成香港用詞，網址與日期不碰', async () => {
  const { pageItems, PAGES: pages } = await import('../../tools/announcements.mjs');
  const page = pages.find((p) => p.key === 'zh-hk');
  const items = pageItems(page, { zh: [{ id: 'a', date: '2026-12-01', title: '行事曆整合', body: '沒有網路也能用', image: 'https://x.test/照片.png', button: { title: '看照片', url: '/#promo', external: false } }] });
  assert.deepEqual(items[0], { id: 'a', date: '2026-12-01', title: '日曆整合', body: '沒有網絡也能用', image: 'https://x.test/照片.png', button: { title: '看相片', url: '/#promo', external: false } });
});

test('/announcements/：香港頁不放台灣的價格（NT$… → NT$…），跟香港首頁一致', async () => {
  const { pageItems, PAGES: pages } = await import('../../tools/announcements.mjs');
  const page = pages.find((p) => p.key === 'zh-hk');
  const items = pageItems(page, { zh: [{ id: 'p', date: '2026-12-01', title: '限時活動', body: '全部打開。\nNT$1,290 → NT$0，兌換到 12/31 為止。' }] });
  assert.equal(items[0].body, '全部打開。\n兌換到 12/31 為止。');
  const tw = pageItems(pages.find((p) => p.key === 'zh'), { zh: [{ id: 'p', date: '2026-12-01', title: '限時活動', body: 'NT$1,290 → NT$0，兌換到 12/31 為止。' }] });
  assert.equal(tw[0].body, 'NT$1,290 → NT$0，兌換到 12/31 為止。');
});

test('香港站全站書面語（使用者 2026-12-23）：/open/、精選旅程頁、回報信的 zh-hk 字串沒有粵語口語字', async () => {
  const CANTONESE = /[喺呢嘅唔冇睇咗撳埋嗰啲哋搵嚟咁佢]/;
  const { strings } = await import('../../assets/js/featured/strings.js');
  const { readFileSync } = await import('node:fs');
  const flat = (o) => Object.values(o).flatMap((v) => typeof v === 'function' ? [v('作者'), v(1)] : typeof v === 'object' ? flat(v) : [String(v)]);
  for (const s of flat(strings['zh-hk'])) assert.doesNotMatch(s, CANTONESE, s);
  const open = readFileSync(new URL('../../open/index.html', import.meta.url), 'utf8');
  const block = open.slice(open.indexOf("'zh-hk': {"), open.indexOf("home: '/zh-hk/'"));
  assert.doesNotMatch(block.replace(/\/\*[\s\S]*?\*\//g, ''), CANTONESE);
  const mail = readFileSync(new URL('../../assets/js/featured/mail.js', import.meta.url), 'utf8');
  const mb = mail.slice(mail.indexOf("'zh-hk': {"));
  assert.doesNotMatch(mb.slice(0, mb.indexOf('\n  },')), CANTONESE);
});
