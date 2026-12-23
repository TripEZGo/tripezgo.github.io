/* 首頁的公告與 /announcements/（使用者 2026-10-26）：tools/announcements.mjs 把 App 的公告 gist 整理成四語。
 * 規則照 App 的 Domain/Model/Announcement.swift——同一份 gist，兩邊看到的要是同一組公告、同一個順序。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, day, siteLink, PAGES, pagePath, renderPage, pageItems } from '../../tools/announcements.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const t = (zh, en, extra = {}) => ({ 'zh-Hant': zh, en, ...extra });

test('沒有 announcements 陣列是壞文件（回 null、沿用快照）；明確的空陣列才是「公告撤光了」', () => {
  assert.equal(build({}), null);
  assert.equal(build({ announcements: 'x' }), null);
  assert.equal(build(null), null);
  assert.deepEqual(build({ announcements: [] }), { zh: [], en: [], ja: [], ko: [] });
});

test('新的在前；沒 date（或寫壞）的排在後面；同一天照 gist 順序；沒 id 的不收', () => {
  const doc = { announcements: [
    { id: 'nodate', title: t('無日期', 'No date') },
    { id: 'old', date: '2026-10-01', title: t('舊', 'Old') },
    { id: 'same-a', date: '2026-10-20', title: t('甲', 'A') },
    { title: t('沒 id', 'No id'), date: '2026-12-01' },
    { id: 'same-b', date: '2026-10-20', title: t('乙', 'B') },
    { id: 'bad', date: '2026-02-30', title: t('壞日期', 'Bad date') },
    'not an object',
  ] };
  assert.deepEqual(build(doc).zh.map((a) => a.id), ['same-a', 'same-b', 'old', 'nodate', 'bad']);
  assert.equal(build(doc).zh.find((a) => a.id === 'bad').date, null);
});

test('兩份 gist（App、官網專用）合併後依日期排序；同一天 App 的在前；id 撞到留 App 那則；任何一份壞掉就整份回 null', () => {
  const app = { announcements: [
    { id: 'app-1020', date: '2026-10-20', title: t('App 10/20', 'App 10/20') },
    { id: 'same', date: '2026-10-25', title: t('App 版', 'App') },
    { id: 'app-1001', date: '2026-10-01', title: t('App 10/01', 'App 10/01') },
  ] };
  const web = { announcements: [
    { id: 'web-1022', date: '2026-10-22', title: t('官網 10/22', 'Web 10/22') },
    { id: 'web-1020', date: '2026-10-20', title: t('官網 10/20', 'Web 10/20') },
    { id: 'same', date: '2026-10-30', title: t('官網版', 'Web') },
    { id: 'web-nodate', title: t('官網無日期', 'Web no date') },
  ] };
  const out = build(app, web);
  assert.deepEqual(out.zh.map((a) => a.id), ['same', 'web-1022', 'app-1020', 'web-1020', 'app-1001', 'web-nodate']);
  assert.equal(out.zh[0].title, 'App 版');
  assert.deepEqual(build(app, { announcements: [] }), build(app));
  assert.equal(build(app, {}), null);
  assert.equal(build(), null);
});

test('日期只收 yyyy-MM-dd，不存在的日期也不收', () => {
  assert.equal(day('2026-11-01'), '2026-11-01');
  for (const bad of ['2026-11-1', '2026-11-01T00:00:00Z', '2026-02-29', 20261101, null]) assert.equal(day(bad), null, String(bad));
});

test('依語系逐欄挑字：zh-Hant-TW → zh-Hant → zh → en；標題與內文都挑不到的不列；按鈕文字挑不到就沒按鈕', () => {
  const doc = { announcements: [
    { id: 'a', title: { zh: '中', en: 'EN' }, body: { 'zh-Hant-TW': '台', ja: '日' }, button: { title: { en: 'Go' }, url: 'https://example.com/' } },
    { id: 'only-ja', title: { ja: 'だけ' } },
  ] };
  const out = build(doc);
  assert.deepEqual([out.zh[0].title, out.zh[0].body], ['中', '台']);
  assert.deepEqual([out.ja[0].title, out.ja[0].body], ['EN', '日']);
  assert.equal(out.ko[0].body, null);
  assert.equal(out.zh[0].button.title, 'Go');
  assert.deepEqual(out.ja.map((a) => a.id), ['a', 'only-ja']);
  assert.deepEqual(out.en.map((a) => a.id), ['a']);
  assert.equal(build({ announcements: [{ id: 'b', title: t('x', 'x'), button: { title: { ja: 'だけ' }, url: 'https://example.com/' } }] }).en[0].button, null);
});

test('圖與連結只收 https；tripezgo.com 的首頁連結換成這一語的首頁、同分頁，其他開新分頁', () => {
  const doc = { announcements: [
    { id: 'a', title: t('x', 'x'), imageURL: 'http://tripezgo.com/a.png', button: { title: t('去', 'Go'), url: 'javascript:alert(1)' } },
    { id: 'b', title: t('x', 'x'), imageURL: 'https://tripezgo.com/a.png', button: { title: t('去', 'Go'), url: 'https://tripezgo.com/#promo' } },
  ] };
  const out = build(doc);
  assert.equal(out.zh[0].image, null);
  assert.equal(out.zh[0].button, null);
  assert.equal(out.zh[1].image, 'https://tripezgo.com/a.png');
  assert.deepEqual(out.zh[1].button, { title: '去', url: '/#promo', external: false });
  assert.deepEqual(out.en[1].button, { title: 'Go', url: '/en/#promo', external: false });
  assert.deepEqual(siteLink(new URL('https://tripezgo.com/privacy.html'), 'ja'), { url: '/privacy.html', external: false });
  assert.deepEqual(siteLink(new URL('https://apps.apple.com/app/id6801536372')), { url: 'https://apps.apple.com/app/id6801536372', external: true });
});

test('/announcements/ 四頁跟產生器、快照與首頁同步（改了首頁或快照要跑 node tools/announcements.mjs --offline）', () => {
  const data = JSON.parse(read('assets/data/announcements.json'));
  for (const page of PAGES) {
    const file = pagePath(page.key).slice(1) + 'index.html';
    assert.equal(read(file), renderPage(page, pageItems(page, data)), file);
  }
});

test('快照裡沒有 gist 的網址（secret gist 永不公開）', () => {
  for (const p of ['assets/data/announcements.json', 'tools/announcements.mjs', '.github/workflows/pages.yml', 'index.html', 'README.md']) {
    assert.ok(!/gist\.github(usercontent)?\.com\/[\w-]+\/[0-9a-f]{20,}/.test(read(p)), p);
  }
});

test('每一語的首頁：導覽列是 功能(#privacy)・公告・藍圖・方案・關於，頁尾與區塊都連到同一語的公告頁', () => {
  for (const page of PAGES) {
    const home = read(pagePath(page.key).replace('announcements/', '').slice(1) + 'index.html');
    const nav = home.slice(home.indexOf('<nav class="site-nav"'), home.indexOf('<details class="nav-menu">'));
    assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['#privacy', '#announcements', '#roadmap', '#plans', '#about'], page.key);
    assert.ok(home.includes(`<a class="ann-all" href="${pagePath(page.key)}">`), page.key);
    assert.ok(home.includes(`<a href="${pagePath(page.key)}">`), page.key + ' footer');
  }
});

test('新版本介紹（ios-releases.json）：同一列表依日期排、帶版本號；壞版本與壞日期不收；壞頁略過；沒有頁的版本不收；同版本留先列的', () => {
  const app = { announcements: [{ id: 'a', date: '2026-12-10', title: t('公告', 'Ann') }, { id: 'b', date: '2026-12-25', title: t('晚', 'Late') }] };
  const rel = { releases: [
    { version: '1.12.0', date: '2026-12-20', pages: [
      { imageURL: t('https://x.test/zh.png', 'https://x.test/en.png'), title: t('一', 'One'), body: t('內文', 'Body') },
      { title: { ja: '只有日文' } },
      { imageURL: { en: 'http://x.test/insecure.png' }, title: t('二', 'Two') },
    ] },
    { version: '1.12.0', date: '2026-12-21', pages: [{ title: t('重複', 'Dup') }] },
    { version: 'abc', date: '2026-12-20', pages: [{ title: t('壞版本', 'Bad') }] },
    { version: '1.11.0', date: '2026-2-30', pages: [{ title: t('壞日期', 'Bad') }] },
    { version: '1.10.0', date: '2026-11-01', pages: [{ title: { ja: '無' } }] },
  ] };
  const out = build(app, rel);
  assert.deepEqual(out.zh.map((a) => a.id), ['b', 'release-1.12.0', 'a']);
  const r = out.zh[1];
  assert.equal(r.kind, 'release'); assert.equal(r.version, '1.12.0'); assert.equal(r.date, '2026-12-20');
  assert.deepEqual(r.pages, [{ image: 'https://x.test/zh.png', title: '一', body: '內文' }, { image: null, title: '二', body: null }]);
  assert.deepEqual(out.ja.find((a) => a.kind === 'release').pages.map((p) => p.title), ['One', '只有日文', 'Two']);
  assert.equal(build(rel).en[0].pages[1].image, null);
  assert.deepEqual(build({ releases: [] }), { zh: [], en: [], ja: [], ko: [] });
});

test('公告按鈕是 tripezgo:// 就拿掉按鈕（官網只收 https），其他照舊', () => {
  const out = build({ announcements: [{ id: 'a', title: t('x', 'x'), button: { title: t('去', 'Go'), url: 'tripezgo://open/premium' } }] });
  assert.equal(out.zh[0].button, null);
  assert.equal(out.zh[0].title, 'x');
});

test('新版本介紹的列：版本號在日期旁、各頁直列（圖、標題、說明）、公告列標「公告」；沒有截斷樣式', () => {
  const html = renderPage(PAGES[0], build({ announcements: [{ id: 'a', date: '2026-12-10', title: t('公告', 'Ann') }], releases: [
    { version: '1.12.0', date: '2026-12-20', pages: [{ imageURL: t('https://x.test/a.png', 'x'), title: t('標', 'T'), body: t('說', 'B') }] }] }).zh);
  assert.match(html, /<span class="an-kind">1\.12\.0<\/span>/);
  assert.match(html, /<span class="an-kind">公告<\/span>/);
  assert.match(html, /<img src="https:\/\/x\.test\/a\.png"[^>]*><h3>標<\/h3><p>說<\/p>/);
  assert.doesNotMatch(html, /text-overflow|line-clamp/);
});

test('新版本介紹的列標題：有 title 畫「<版本> 新功能：<title>」（各語系自己的語序），挑不到就只畫「<版本> 新功能」；展開後最後有 App Store 連結', () => {
  const doc = { releases: [
    { version: '1.12.0', date: '2026-12-20', title: { 'zh-Hant': '全新地圖', ja: '新しい地図' }, pages: [{ title: t('標', 'T') }] },
    { version: '1.11.0', date: '2026-11-20', pages: [{ title: t('標', 'T') }] },
  ] };
  const out = build(doc);
  assert.equal(out.zh[0].title, '全新地圖');
  assert.equal(out.zh[1].title, null);
  const html = (i) => renderPage(PAGES[i], build(doc)[PAGES[i].key]);
  assert.match(html(0), /<h2>1\.12\.0 新功能：全新地圖<\/h2>/);
  assert.match(html(0), /<h2>1\.11\.0 新功能<\/h2>/);
  assert.match(html(1), /<h2>What’s new in 1\.12\.0<\/h2>/);   // en：沒 en 標題、不退到 zh
  assert.match(html(2), /<h2>1\.12\.0 の新機能：新しい地図<\/h2>/);
  assert.match(html(3), /<h2>1\.12\.0 새로운 기능<\/h2>/);
  assert.match(html(0), /<a href="https:\/\/apps\.apple\.com\/app\/id6801536372" target="_blank" rel="noopener">App Store<\/a>/);
});
