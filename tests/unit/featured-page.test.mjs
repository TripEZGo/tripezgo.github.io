/* 精選旅程頁的純邏輯：.tezgo 內容 → 畫面資料、四種語言字串的完整度、CSP 政策與測試殼一致、HTML 跳脫（ticket S02）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTrip, clock, dateLabel } from '../../assets/js/featured/content.js';
import { strings, LANGS, uiLanguage, pickLanguage, queryLanguage, withLanguageInURL } from '../../assets/js/featured/strings.js';
import { esc, tripPath, authorPath, overviewHtml } from '../../assets/js/featured/view.js';
import { featuredCsp, featuredCspDirectives } from '../../tools/featured-csp.mjs';
import { reportCategories } from '../../assets/js/featured/mail.js';

const content = {
  exportedAt: '2026-12-22T00:00:00Z',
  trip: { name: '京都三日', dayCount: 3, days: [{ place: { name: '京都' } }, { place: null }, { place: null }] },
  events: [
    { id: 'c', title: '午餐', when: { kind: 'timed', day: 1, startMinute: 720, endMinute: 780 }, leg: { mode: 'walking', durationMinutes: 15 }, place: { latitude: 35.0, longitude: 135.7 } },
    { id: 'a', title: '伏見稻荷', when: { kind: 'timed', day: 1, startMinute: 540, endMinute: 600 }, place: { latitude: 34.96, longitude: 135.77 } },
    { id: 'h', title: '町家旅宿', when: { kind: 'allDay', fromDay: 2, toDay: 3 } },
    { id: 'u', title: '清水寺', when: { kind: 'unscheduled', durationMinutes: 60 } },
    { id: 'n', title: '夜車', when: { kind: 'timed', day: 3, startMinute: 1380, endMinute: 1500 }, closingLeg: { mode: 'driving', durationMinutes: 80 } },
    { id: 'x', title: '超出天數', when: { kind: 'timed', day: 9, startMinute: 60 } },
  ],
  overviewNote: { title: '總覽', paragraphs: [{ text: '三天兩夜' }, { text: '  ' }, { image: 'F1', width: 1, height: 1 }] },
};

test('buildTrip：一天一區、依時間排、路程掛在抵達的那一站前面、全日跨天各天都有', () => {
  const t = buildTrip(content);
  assert.equal(t.title, '京都三日');
  assert.equal(t.dayCount, 3);
  assert.equal(t.updated, '2026/12/22');
  assert.deepEqual(t.days[0].items.map((i) => i.type === 'leg' ? `leg:${i.mode}:${i.minutes}` : `${i.time} ${i.title}`),
    ['09:00～10:00 伏見稻荷', 'leg:walking:15', '12:00～13:00 午餐']);
  assert.equal(t.days[0].place, '京都');
  assert.deepEqual(t.days[1].allDay, [{ title: '町家旅宿' }]);
  assert.deepEqual(t.days[2].allDay, [{ title: '町家旅宿' }]);
  assert.deepEqual(t.unscheduled, [{ title: '清水寺' }]);
});

test('buildTrip：跨午夜的分鐘取餘數、收尾路程在最後一站後面、超出天數的略過', () => {
  const t = buildTrip(content);
  assert.deepEqual(t.days[2].items.map((i) => (i.type === 'leg' ? `leg:${i.mode}` : i.time)), ['23:00～01:00', 'leg:driving']);
  assert.equal(clock(1500), '01:00');
  assert.equal(t.days.flatMap((d) => d.items).some((i) => i.title === '超出天數'), false);
});

test('buildTrip：地圖的圖釘只有有座標的、天內從 1 起編號；總覽留有字的段落與圖（圖的 id 轉小寫，對 files/ 條目）', () => {
  const t = buildTrip(content);
  assert.deepEqual(t.days[0].pins.map((p) => [p.number, p.title]), [[1, '伏見稻荷'], [2, '午餐']]);
  assert.deepEqual(t.overview, { title: '總覽', paragraphs: [{ style: 'body', text: '三天兩夜' }, { style: 'image', image: 'f1', width: 1, height: 1 }] });
});

test('buildTrip：壞資料不丟錯（沒有 trip、events 不是陣列）', () => {
  assert.equal(buildTrip({}).dayCount, 0);
  assert.deepEqual(buildTrip({ trip: { dayCount: 2 }, events: 'x' }).days.map((d) => d.items), [[], []]);
  assert.equal(dateLabel('壞的'), null);
});

test('六種介面語言的字串一樣齊：同樣的鍵、回報五類、三個分頁、路程方式', () => {
  assert.deepEqual(LANGS, ['zh', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko']);
  const keys = Object.keys(strings.zh).sort();
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(strings[l]).sort(), keys, l);
    assert.equal(strings[l].reasons.length, reportCategories.length, l);
    assert.equal(strings[l].tabs.length, 3, l);
    assert.deepEqual(Object.keys(strings[l].modes).sort(), ['driving', 'transit', 'walking'], l);
    assert.equal(typeof strings[l].dur(95), 'string', l);
  }
  assert.equal(strings.en.dur(95), '1 h 35 m');
  assert.equal(strings.zh.dur(95), '1 小時 35 分');
});

test('介面語言：zh-Hans／CN／SG 簡體，zh-HK／MO 香港繁中，zh-TW／zh 台灣繁中，ja、ko，其他用英文', () => {
  assert.deepEqual(['zh-TW', 'zh-HK', 'zh-Hant-HK', 'zh-MO', 'zh', 'zh-Hant-TW', 'zh-Hans-CN', 'zh-CN', 'zh-SG', 'ja-JP', 'ko-KR', 'fr', ''].map(uiLanguage),
    ['zh', 'zh-hk', 'zh-hk', 'zh-hk', 'zh', 'zh', 'zh-cn', 'zh-cn', 'zh-cn', 'ja', 'ko', 'en', 'en']);
});

test('香港繁中：回報五類跟 App 的 zh-Hant-HK 一致', () => {
  assert.deepEqual(strings['zh-hk'].reasons, ['內容有誤', '地點不存在或已結業', '不當內容', '侵權', '其他']);
  assert.equal(strings['zh-hk'].cta, '在 TripEZGo 建立此旅程');
});

test('回報五類的字跟 App 一致（en 與 ja 抽查）', () => {
  assert.deepEqual(strings.en.reasons, ['Wrong Information', 'Place Doesn’t Exist or Has Closed', 'Inappropriate Content', 'Infringement', 'Other']);
  assert.deepEqual(strings['zh-cn'].reasons, ['内容有误', '地点不存在或已歇业', '不当内容', '侵权', '其他']);
  assert.equal(strings.ja.reasons[1], '場所が存在しない、または閉業している');
});

test('esc 跳脫五個字元；網址代稱要編碼', () => {
  assert.equal(esc('<img src=x onerror="a()">&\''), '&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;');
  assert.equal(tripPath('a b', 'c/d'), '/@a%20b/c%2Fd');
  assert.equal(authorPath('nagi'), '/@nagi');
});

test('CSP：放行 CloudKit JS／API／資產網域與 MapKit，其餘預設全擋；測試殼的 meta 跟這份一致', () => {
  const d = featuredCspDirectives;
  assert.deepEqual(d['default-src'], ["'none'"]);
  assert.ok(d['script-src'].includes('https://cdn.apple-cloudkit.com'));
  assert.ok(d['script-src'].includes('https://cdn.apple-mapkit.com'));
  assert.ok(d['connect-src'].includes('https://api.apple-cloudkit.com'));
  assert.ok(d['connect-src'].includes('https://*.icloud-content.com'));
  assert.ok(d['img-src'].includes('https://*.icloud-content.com'));
  assert.ok(d['connect-src'].some((s) => s.includes('apple-mapkit.com')));
  assert.ok(!d['script-src'].includes("'unsafe-inline'") && !d['script-src'].includes("'unsafe-eval'"));
  const shell = readFileSync(new URL('../fixtures/featured/index.html', import.meta.url), 'utf8');
  assert.equal(shell.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1], featuredCsp());
  assert.ok(!/<script(?![^>]*\ssrc=)/.test(shell), '殼沒有行內 script，CSP 才不需要雜湊');
});

test('CSP：匯出註解裡抄著 featuredCsp() 的原文，GAS 可以照抄', () => {
  const source = readFileSync(new URL('../../tools/featured-csp.mjs', import.meta.url), 'utf8');
  assert.ok(source.includes(featuredCsp()), '註解裡的那一串要跟 featuredCsp() 一字不差');
});

test('總覽的圖：本文裡有那張圖就畫成 blob: 的 <img>（帶原尺寸），沒有就整段不畫', async () => {
  const view = await import('../../assets/js/featured/view.js');
  const trip = buildTrip(content);
  const live = { languageCode: 'zh-Hant', coverURL: null, imageURLs: { f1: 'blob:https://tripezgo.com/abc' } };
  const html = view.overviewHtml('zh', trip, live);
  assert.match(html, /<img class="fx-note-img" src="blob:https:\/\/tripezgo\.com\/abc" alt="" width="1" height="1"/);
  assert.doesNotMatch(view.overviewHtml('zh', trip, { ...live, imageURLs: {} }), /fx-note-img/);
  assert.doesNotMatch(view.overviewHtml('zh', trip, { ...live, imageURLs: { f1: 'javascript:alert(1)' } }), /fx-note-img/);
});

test('語言子網域 → 介面語言：六個子網域各自的語言，主站、www、本機與其他主機回 null（照選過的語言＞瀏覽器）', async () => {
  const { hostLanguage } = await import('../../assets/js/featured/strings.js');
  assert.deepEqual(['en', 'ja', 'ko', 'zh-tw', 'zh-cn', 'zh-hk'].map((s) => hostLanguage(s + '.tripezgo.com')), ['en', 'ja', 'ko', 'zh', 'zh-cn', 'zh-hk']);
  for (const h of ['tripezgo.com', 'www.tripezgo.com', 'localhost', '127.0.0.1', 'fr.tripezgo.com', '']) assert.equal(hostLanguage(h), null, h);
  assert.equal(hostLanguage('JA.TRIPEZGO.COM'), 'ja');
});

test('挑介面語言的順序：語言子網域 → 合法的 ?lang= → 存過的選擇 → 瀏覽器；不合法的 ?lang= 忽略', () => {
  const base = { hostname: 'tripezgo.com', search: '', saved: null, browser: 'en-US' };
  assert.deepEqual(pickLanguage(base), { ui: 'en', explicit: false });                                   // 只有瀏覽器
  assert.equal(pickLanguage({ ...base, saved: 'ko' }).ui, 'ko');                                          // 存過的蓋過瀏覽器
  assert.equal(pickLanguage({ ...base, saved: 'ko', search: '?lang=ja' }).ui, 'ja');                      // ?lang= 蓋過存過的
  assert.equal(pickLanguage({ ...base, search: '?lang=zh-hk' }).ui, 'zh-hk');
  assert.equal(pickLanguage({ ...base, saved: 'ko', search: '?lang=fr' }).ui, 'ko');                      // 不合法：忽略，退到存過的
  assert.equal(pickLanguage({ ...base, search: '?lang=' }).ui, 'en');
  assert.equal(pickLanguage({ ...base, search: '?lang=JA' }).ui, 'en');                                   // 大小寫要對
  assert.equal(pickLanguage({ ...base, hostname: 'zh-tw.tripezgo.com', saved: 'ko', search: '?lang=ja' }).ui, 'zh');   // 子網域永遠第一，?lang= 衝突也以子網域為準
  assert.equal(pickLanguage({ ...base, hostname: 'en.tripezgo.com', search: '?lang=en' }).ui, 'en');       // 不衝突也一樣
  assert.equal(pickLanguage({ ...base, hostname: '127.0.0.1', search: '?lang=ja' }).ui, 'ja');             // 本機照主站的規則
  assert.equal(queryLanguage('?country=JP&lang=ko&q=x'), 'ko');
  assert.equal(queryLanguage('?mode=embed'), null);
});

test('使用者在頁首換語言：網址上有 ?lang= 才跟著換，其餘參數不動；沒有 ?lang= 就不加', () => {
  assert.equal(withLanguageInURL('?lang=ja&mode=embed', 'ko'), '?lang=ko&mode=embed');
  assert.equal(withLanguageInURL('?country=JP', 'ko'), '?country=JP');
  assert.equal(withLanguageInURL('', 'ko'), '');
});

test('精選卡連到單趟頁：帶目前介面語言的 ?lang=', async () => {
  const { tripHref, mergeQuery } = await import('../../assets/js/featured/list.js');
  const e = { publisher: 'tripezgo', trip: 'jp-nagoya-1d' };
  assert.equal(tripHref(e, 'ja'), '/@tripezgo/jp-nagoya-1d/?lang=ja');
  assert.equal(tripHref(e, 'zh-hk'), '/@tripezgo/jp-nagoya-1d/?lang=zh-hk');
  assert.equal(tripHref(e), '/@tripezgo/jp-nagoya-1d/');
  assert.equal(mergeQuery('?lang=ja&mode=embed', { country: 'JP', q: '' }), '?country=JP&lang=ja&mode=embed');
  assert.equal(mergeQuery('?lang=ja&country=JP&q=x', { country: '', q: '' }), '?lang=ja');
});

test('總覽本文圖：有寬高就把真的比例寫成 aspect-ratio；沒有寬高不寫（交給 CSS 的 4:3）', () => {
  const trip = buildTrip(content);
  const html = overviewHtml('zh', { overview: { title: 't', paragraphs: [
    { style: 'image', image: 'a', width: 2000, height: 1500 }, { style: 'image', image: 'b', width: null, height: null }] }, unscheduled: [] }, { languageCode: 'zh-Hant', coverURL: null, imageURLs: { a: 'blob:a', b: 'blob:b' } });
  assert.match(html, /<img class="fx-note-img" src="blob:a"[^>]*style="aspect-ratio: 2000 \/ 1500"/);
  assert.doesNotMatch(html.match(/<img class="fx-note-img" src="blob:b"[^>]*>/)[0], /aspect-ratio/);
  assert.ok(trip);
});
