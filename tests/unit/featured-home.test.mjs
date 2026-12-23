/* 票 10：首頁「精選旅程」區（部署時才決定放不放）、/featured/ 頁、種子清單 featured/index.json。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stageFeaturedHome, siteLanguageCode, titleLineVars, estimateTitleLines } from '../../tools/featured-home.mjs';
import { featuredCsp } from '../../tools/featured-csp.mjs';
import { cspMismatches } from '../../tools/csp-hashes.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const LANGS = ['router', 'zh-tw', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko'];
const SIX = ['zh-Hant', 'zh-Hant-HK', 'zh-Hans', 'en', 'ja', 'ko'];
const build = (lang) => {
  const out = mkdtempSync(join(tmpdir(), 'tripezgo-fh-'));
  execFileSync('node', [join(repo, 'tools/stage-pages.mjs'), out], { cwd: repo, env: { ...process.env, DEPLOY_LANG: lang }, stdio: 'pipe' });
  return out;
};
const seed = JSON.parse(readFileSync(join(repo, 'featured/index.json'), 'utf8'));

test('種子清單：15 趟 × 6 語言，格式照票 10 第 1 節，liveAt 由新到舊', () => {
  assert.equal(seed.version, 1);
  assert.match(seed.generatedAt, /^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
  assert.equal(seed.entries.length, 90);
  const trips = new Set(seed.entries.map((e) => e.trip));
  assert.equal(trips.size, 15);
  for (const trip of trips) assert.deepEqual(seed.entries.filter((e) => e.trip === trip).map((e) => e.language).sort(), [...SIX].sort(), trip);
  for (const e of seed.entries) {
    assert.deepEqual(Object.keys(e), ['publisher', 'trip', 'language', 'title', 'dayCount', 'countries', 'author', 'cover', 'liveAt']);
    assert.equal(e.publisher, 'tripezgo');
    assert.deepEqual(e.author, { name: 'TripEZGo', avatar: '' });
    assert.equal(e.cover, `/@tripezgo/${e.trip}/cover.jpg`);
    assert.ok(existsSync(join(repo, e.cover.slice(1))), e.cover);
    assert.ok(existsSync(join(repo, `@tripezgo/${e.trip}/index.html`)), e.trip);
    assert.match(e.liveAt, /^2026-12-23T06:\d\d:00\.000Z$/);
  }
  assert.equal(seed.entries.find((e) => e.trip === 'jp-nagoya-1d').liveAt, '2026-12-23T06:41:00.000Z');
  const times = seed.entries.map((e) => e.liveAt);
  assert.deepEqual(times, [...times].sort().reverse());
});

test('站的語言 → 清單的語言代碼：router 用 en，六個語言站各自的語言，沒有退路', () => {
  assert.deepEqual(Object.fromEntries(LANGS.map((l) => [l, siteLanguageCode(l)])),
    { router: 'en', 'zh-tw': 'zh-Hant', 'zh-hk': 'zh-Hant-HK', 'zh-cn': 'zh-Hans', en: 'en', ja: 'ja', ko: 'ko' });
});

test('七站的首頁都有「精選旅程」區：骨架 5 張、標題、查看全部、箭頭、preload、home.js（帶 ?v=）', () => {
  for (const lang of LANGS) {
    const out = build(lang);
    try {
      const html = readFileSync(join(out, 'index.html'), 'utf8');
      assert.equal((html.match(/id="featured-home"/g) ?? []).length, 1, lang);
      const section = html.match(/<section class="section fh" id="featured-home"[\s\S]*?<\/section>/)[0];
      assert.equal((section.match(/<li class="fh-item"/g) ?? []).length, 5, lang);
      assert.match(section, /<h2 id="fh-title">[^<]+<\/h2>/);
      assert.match(section, /<a class="fh-all" href="\/featured\/\?lang=(zh|zh-hk|zh-cn|en|ja|ko)" aria-label="[^"]+">/);
      assert.match(section, /^<section[^>]* style="--fh-tl-s:[1-4];--fh-tl-m:[1-4];--fh-tl-l:[1-4]"/);
      assert.equal((section.match(/class="fh-arrow"/g) ?? []).length, 2);
      assert.match(html, /<link rel="preload" as="fetch" href="\/featured\/index\.json" crossorigin>/);
      assert.match(html, /<script type="module" src="\/assets\/js\/featured\/home\.js\?v=[0-9a-f]{10}"><\/script>/);
      assert.deepEqual(cspMismatches(html), []);
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
});

test('這一站語言在清單裡一筆都沒有 → 區塊、preload、home.js 都不進 HTML；有就留著', () => {
  const root = mkdtempSync(join(tmpdir(), 'tripezgo-fh-unit-'));
  try {
    mkdirSync(join(root, 'featured'));
    const page = readFileSync(join(repo, 'index.html'), 'utf8');
    const entry = (language) => ({ publisher: 'p', trip: 't', language, title: 'x', dayCount: 1, countries: ['JP'], author: { name: 'a', avatar: '' }, cover: '/@p/t/cover.jpg', liveAt: '2026-12-23T06:41:00.000Z' });
    const write = (entries) => { writeFileSync(join(root, 'index.html'), page); writeFileSync(join(root, 'featured/index.json'), JSON.stringify({ version: 1, generatedAt: '2026-12-23T00:00:00.000Z', entries })); };
    write([entry('en')]);
    stageFeaturedHome(root, 'ja');
    const without = readFileSync(join(root, 'index.html'), 'utf8');
    for (const needle of ['featured-home', 'fh-', '/featured/index.json', 'featured/home.js', 'featured-card.css']) assert.ok(!without.includes(needle), needle);
    assert.ok(without.includes('id="announcements"'), '其他區塊不受影響');
    write([entry('en'), entry('ja')]);
    stageFeaturedHome(root, 'ja');
    assert.ok(readFileSync(join(root, 'index.html'), 'utf8').includes('id="featured-home"'));
    // 嚴格相等：只有 zh-Hant 的清單，香港站沒有
    write([entry('zh-Hant')]);
    stageFeaturedHome(root, 'zh-hk');
    assert.ok(!readFileSync(join(root, 'index.html'), 'utf8').includes('id="featured-home"'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('清單檔不見或壞掉：不放這一區（部署不因此失敗，也不會先出骨架再消失）', () => {
  const root = mkdtempSync(join(tmpdir(), 'tripezgo-fh-missing-'));
  try {
    writeFileSync(join(root, 'index.html'), readFileSync(join(repo, 'index.html'), 'utf8'));
    stageFeaturedHome(root, 'en');
    assert.ok(!readFileSync(join(root, 'index.html'), 'utf8').includes('id="featured-home"'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('/featured/ 七站都有：CSP 與精選殼一字不差、per-site canonical 與 lang、script 帶 ?v=、清單照抄進 _site', () => {
  const expected = { router: ['en', 'https://tripezgo.com/featured/'], 'zh-tw': ['zh-Hant-TW', 'https://zh-tw.tripezgo.com/featured/'], 'zh-hk': ['zh-Hant-HK', 'https://zh-hk.tripezgo.com/featured/'],
    'zh-cn': ['zh-Hans', 'https://zh-cn.tripezgo.com/featured/'], en: ['en', 'https://en.tripezgo.com/featured/'], ja: ['ja', 'https://ja.tripezgo.com/featured/'], ko: ['ko', 'https://ko.tripezgo.com/featured/'] };
  for (const lang of LANGS) {
    const out = build(lang);
    try {
      const html = readFileSync(join(out, 'featured/index.html'), 'utf8');
      assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${featuredCsp().replaceAll("'", '&#39;')}">`) || html.includes(`content="${featuredCsp()}"`), lang + ' CSP');
      assert.match(html, new RegExp(`<html lang="${expected[lang][0]}">`), lang);
      assert.ok(html.includes(`<link rel="canonical" href="${expected[lang][1]}">`), lang + ' canonical');
      assert.match(html, /<script type="module" src="\/assets\/js\/featured\/all\.js\?v=[0-9a-f]{10}"><\/script>/);
      assert.match(html, /<div id="featured-root"/);
      assert.equal(readFileSync(join(out, 'featured/index.json'), 'utf8'), readFileSync(join(repo, 'featured/index.json'), 'utf8'));
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
});

test('sitemap：各語言站各列一次 /featured/（不列篩選組合），router 的是索引', () => {
  for (const lang of LANGS.filter((l) => l !== 'router')) {
    const out = build(lang);
    try {
      const xml = readFileSync(join(out, 'sitemap.xml'), 'utf8');
      const hits = xml.match(new RegExp(`<loc>https://${lang}\\.tripezgo\\.com/featured/</loc>`, 'g')) ?? [];
      assert.equal(hits.length, 1, lang);
      assert.equal((xml.match(/\/featured\//g) ?? []).length, 1, lang + '：只有這一筆');
      assert.ok(!xml.includes('?country='));
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
  const out = build('router');
  try { assert.ok(!readFileSync(join(out, 'sitemap.xml'), 'utf8').includes('/featured/')); } finally { rmSync(out, { recursive: true, force: true }); }
});

test('書籤（左側章節導覽）：精選旅程在「最新消息」那組、公告之前；區塊不在 HTML 時 nav.js 自己略過', () => {
  const nav = readFileSync(join(repo, 'assets/js/redesign/nav.js'), 'utf8');
  assert.ok(nav.indexOf("'featured-home'") > 0 && nav.indexOf("'featured-home'") < nav.indexOf("['announcements'"));
  assert.match(nav, /filter\(\(x\) => x\.el && !x\.el\.hidden\)/);
});

test('原始的首頁母版與五個語言版都有同一個區塊（產生器跑過，沒人手改輸出）', () => {
  for (const page of ['index.html', 'en/index.html', 'ja/index.html', 'ko/index.html', 'zh-cn/index.html', 'zh-hk/index.html']) {
    const html = readFileSync(join(repo, page), 'utf8');
    assert.equal((html.match(/id="featured-home"/g) ?? []).length, 1, page);
    assert.ok(html.indexOf('id="featured-home"') < html.indexOf('id="announcements"'), page + '：在公告之前');
    assert.ok(html.indexOf('id="featured-home"') > html.indexOf('id="more"'), page + '：在功能區最後之後');
  }
  const en = readFileSync(join(repo, 'en/index.html'), 'utf8');
  assert.match(en, /<h2 id="fh-title">Featured trips<\/h2>/);
  assert.match(en, /aria-label="View all featured trips"/);
  assert.match(en, /aria-label="Previous"/);
  assert.match(readFileSync(join(repo, 'ja/index.html'), 'utf8'), /aria-label="すべてのおすすめの旅程を見る"/);
  assert.match(readFileSync(join(repo, 'ko/index.html'), 'utf8'), /aria-label="추천 여행 전체 보기"/);
  assert.match(readFileSync(join(repo, 'zh-cn/index.html'), 'utf8'), /aria-label="查看全部精选旅程"/);
});

test('「查看全部」帶這一頁的語言（?lang=）：六種語言頁各帶自己的，語言站與主站都一樣', () => {
  const expected = { 'index.html': 'zh', 'zh-hk/index.html': 'zh-hk', 'zh-cn/index.html': 'zh-cn', 'en/index.html': 'en', 'ja/index.html': 'ja', 'ko/index.html': 'ko' };
  for (const [page, ui] of Object.entries(expected)) assert.ok(readFileSync(join(repo, page), 'utf8').includes(`class="fh-all" href="/featured/?lang=${ui}"`), page);
});

test('骨架標題行數的估值：部署時依這一站語言前 5 張標題的字數算，三個斷點各一個值，1～4 行', () => {
  const short = ['京都 3 日'];
  assert.deepEqual(titleLineVars(short), { s: 1, m: 1, l: 1 });
  const long = ['北海道 6 日｜札幌・定山溪・小樽・富良野美瑛・旭川・函館・洞爺湖・登別溫泉（冬季限定雪祭與滑雪行程）'];
  const v = titleLineVars(long);
  assert.ok(v.s >= v.m && v.m >= v.l && v.l >= 3 && v.s <= 4, JSON.stringify(v));
  assert.deepEqual(titleLineVars(['x'.repeat(400)]), { s: 4, m: 4, l: 4 });   // 夾在 4
  // 取最長的那張（前 5 張）
  assert.deepEqual(titleLineVars(['京都 3 日', long[0]]), v);
  assert.equal(estimateTitleLines('Tokyo', 280), 1);
});

test('部署時把估值寫進區塊的 style；這一站語言沒有資料就整區不在', () => {
  const root = mkdtempSync(join(tmpdir(), 'tripezgo-fh-lines-'));
  try {
    mkdirSync(join(root, 'featured'));
    const entry = (language, title) => ({ publisher: 'p', trip: title, language, title, dayCount: 1, countries: ['JP'], author: { name: 'a', avatar: '' }, cover: '/@p/t/cover.jpg', liveAt: '2026-12-23T06:41:00.000Z' });
    writeFileSync(join(root, 'featured/index.json'), JSON.stringify({ version: 1, generatedAt: 'x', entries: [entry('en', 'Short'), entry('ja', 'バンコク 5 日間｜王宮・ワット・アルン・チャトゥチャック・アイコンサイアム')] }));
    writeFileSync(join(root, 'index.html'), readFileSync(join(repo, 'index.html'), 'utf8'));
    stageFeaturedHome(root, 'ja');
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    assert.match(html, /id="featured-home" aria-labelledby="fh-title" style="--fh-tl-s:4;--fh-tl-m:\d;--fh-tl-l:\d"/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
