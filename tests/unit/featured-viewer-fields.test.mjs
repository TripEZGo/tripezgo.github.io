/* 票 12：讀七個新欄位（描述、作者 bios／copyrights／封面焦點）與版權年份。清單依 index 對齊、語言嚴格相等、焦點缺值 0.5、年份取 UTC。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFeaturedReader } from '../../assets/js/featured/reader.js';
import { createCloudKitSource } from '../../assets/js/featured/cloudkit.js';
import { tezgo } from '../helpers/zip-builder.mjs';

const ref = (recordName) => ({ recordName });
const asset = (id) => ({ downloadURL: `https://asset/${id}` });
const ms = (iso) => Date.parse(iso);

function fixture({ records, created = {}, queries = {} }) {
  const keysSeen = {};
  const source = {
    async fetchRecord(name, keys) { keysSeen[name] = keys; return records[name] ? { recordName: name, fields: records[name], createdAt: created[name] ?? null } : null; },
    async queryByReference(type, field, target) { return (queries[target] ?? []).map((name) => ({ recordName: name, fields: records[name], createdAt: created[name] ?? null })); },
    async download() { return tezgo({ formatVersion: 1, trip: { title: 'T', dayCount: 1 }, files: [], events: [] }); },
  };
  return { reader: createFeaturedReader({ source }), keysSeen };
}

const publisherFields = (over = {}) => ({
  handle: 'tripezgo', name: 'TripEZGo', languageCode: 'zh-Hant', links: '[]',
  bioLanguages: ['zh-Hant', 'en'], bios: ['作者描述', 'Author bio'],
  copyrightLanguages: ['en'], copyrights: ['© 2026 TripEZGo. Custom.'],
  coverFocusX: 0.25, coverFocusY: 0.75, cover: asset('author-cover'),
  ...over,
});
const tripFields = (over = {}) => ({
  publisher: ref('publisher-tripezgo'), handle: 'a', originalLanguage: 'zh-Hant',
  liveRevisions: [ref('rev-zh'), ref('rev-en')], liveLanguages: ['zh-Hant', 'en'], isTakenDown: 0,
  liveTitles: ['甲', 'A'], dayCount: 2, countryCodes: ['JP', 'KR'], cover: asset('cover'), ...over,
});
const base = () => ({
  records: {
    'publisher-tripezgo': publisherFields(),
    'trip-tripezgo-a': tripFields(),
    'trip-tripezgo-b': tripFields({ handle: 'b', liveTitles: ['乙', 'B'] }),
    'trip-tripezgo-gone': tripFields({ handle: 'gone', isTakenDown: 1 }),
    'rev-zh': { languageCode: 'zh-Hant', body: asset('zh'), attachmentIDs: [], description: '第一段\n\n第二段' },
    'rev-en': { languageCode: 'en', body: asset('en'), attachmentIDs: [] },
  },
  created: {
    'trip-tripezgo-a': ms('2026-06-01T00:00:00Z'), 'trip-tripezgo-b': ms('2025-12-31T23:59:59Z'), 'trip-tripezgo-gone': ms('2024-01-01T00:00:00Z'),
  },
  queries: { 'publisher-tripezgo': ['trip-tripezgo-a', 'trip-tripezgo-b', 'trip-tripezgo-gone'] },
});

test('單趟：描述取該語言版本的 description；沒有就是空字串（不跨語言）', async () => {
  const { reader, keysSeen } = fixture(base());
  const zh = await reader.featuredTrip('tripezgo', 'a', 'zh-Hant');
  assert.equal(zh.description, '第一段\n\n第二段');
  const en = await reader.featuredTrip('tripezgo', 'a', 'en');
  assert.equal(en.description, '');
  assert.ok(keysSeen['rev-zh'].includes('description'), 'desiredKeys 要列 description');
  assert.deepEqual(zh.countryCodes, ['JP', 'KR']);
});

test('單趟：作者描述、版權文字依 index 對齊、語言嚴格相等；沒有那個語言就是空字串', async () => {
  const { reader } = fixture(base());
  const zh = await reader.featuredTrip('tripezgo', 'a', 'zh-Hant');
  assert.equal(zh.author.bio, '作者描述');
  assert.equal(zh.author.copyright, '');                 // copyrightLanguages 只有 en
  const en = await reader.featuredTrip('tripezgo', 'a', 'en');
  assert.equal(en.author.bio, 'Author bio');
  assert.equal(en.author.copyright, '© 2026 TripEZGo. Custom.');
});

test('作者新欄位的語言清單與內容清單長度不符：整組當作沒有', async () => {
  const d = base();
  d.records['publisher-tripezgo'] = publisherFields({ bios: ['只有一筆'], copyrights: [] });
  const { reader } = fixture(d);
  const zh = await reader.featuredTrip('tripezgo', 'a', 'zh-Hant');
  assert.equal(zh.author.bio, '');
  assert.equal(zh.author.copyright, '');
});

test('舊版單一 bio：新欄位完全沒有時沿用它（現行行為），新欄位存在就只看新欄位', async () => {
  const d = base();
  d.records['publisher-tripezgo'] = publisherFields({ bio: '舊簡介', bioLanguages: undefined, bios: undefined });
  const { reader } = fixture(d);
  assert.equal((await reader.featuredTrip('tripezgo', 'a', 'zh-Hant')).author.bio, '舊簡介');
  d.records['publisher-tripezgo'] = publisherFields({ bio: '舊簡介', bioLanguages: ['ja'], bios: ['日'] });
  const { reader: r2 } = fixture(d);
  assert.equal((await r2.featuredTrip('tripezgo', 'a', 'zh-Hant')).author.bio, '');
});

test('封面焦點：有值用值（夾在 0–1），缺值或不是數字用 0.5', async () => {
  const { reader } = fixture(base());
  const a = (await reader.publisherPage('tripezgo', 'zh-Hant')).author;
  assert.deepEqual(a.coverFocus, { x: 0.25, y: 0.75 });
  const d = base();
  d.records['publisher-tripezgo'] = publisherFields({ coverFocusX: undefined, coverFocusY: 'x' });
  assert.deepEqual((await fixture(d).reader.publisherPage('tripezgo', 'zh-Hant')).author.coverFocus, { x: 0.5, y: 0.5 });
  d.records['publisher-tripezgo'] = publisherFields({ coverFocusX: -1, coverFocusY: 7 });
  assert.deepEqual((await fixture(d).reader.publisherPage('tripezgo', 'zh-Hant')).author.coverFocus, { x: 0, y: 1 });
});

test('版權年份：單趟用 FeaturedTrip 建立時間的 UTC 年份', async () => {
  const { reader } = fixture(base());
  assert.equal((await reader.featuredTrip('tripezgo', 'a', 'zh-Hant')).copyrightYear, 2026);
  assert.equal((await reader.featuredTrip('tripezgo', 'b', 'zh-Hant')).copyrightYear, 2025);   // 23:59:59 UTC 的最後一秒仍是 2025
});

test('版權年份：作者頁用沒下架的 FeaturedTrip 中最早建立的那一年（下架的不算）', async () => {
  const { reader } = fixture(base());
  const page = await reader.publisherPage('tripezgo', 'zh-Hant');
  assert.equal(page.copyrightYear, 2025);
});

test('版權年份：讀不到建立時間時是 null（頁面用現在的 UTC 年份）', async () => {
  const d = base(); d.created = {};
  const { reader } = fixture(d);
  assert.equal((await reader.featuredTrip('tripezgo', 'a', 'zh-Hant')).copyrightYear, null);
  assert.equal((await reader.publisherPage('tripezgo', 'zh-Hant')).copyrightYear, null);
});

test('cloudkit.js：plainRecord 帶出 created.timestamp', async () => {
  const CloudKit = {
    configure() {},
    getContainer: () => ({ publicCloudDatabase: { fetchRecords: async () => ({ records: [{ recordName: 'x', created: { timestamp: 1234 }, fields: { a: { value: 'v' } } }] }) } }),
  };
  const source = createCloudKitSource({ CloudKit, config: { apiToken: 't', containerIdentifier: 'c', environment: 'development' } });
  const record = await source.fetchRecord('x');
  assert.equal(record.createdAt, 1234);
  assert.equal(record.fields.a, 'v');
});

import { linkify, descriptionHtml, copyrightHtml } from '../../assets/js/featured/view.js';

test('linkify：只有 http／https 變連結，其餘跳脫；尾端標點與全形字不算網址', () => {
  assert.equal(linkify('a <b> & "c"'), 'a &lt;b&gt; &amp; &quot;c&quot;');
  assert.equal(linkify('ftp://x.y javascript:alert(1)'), 'ftp://x.y javascript:alert(1)');
  assert.equal(linkify('看 https://a.b/c?d=1&e=2。好'), '看 <a href="https://a.b/c?d=1&amp;e=2" target="_blank" rel="noopener noreferrer nofollow">https://a.b/c?d=1&amp;e=2</a>。好');
  assert.equal(linkify('(https://a.b/c).'), '(<a href="https://a.b/c" target="_blank" rel="noopener noreferrer nofollow">https://a.b/c</a>).');
});

test('descriptionHtml：沒有字就沒有區塊；copyrightHtml：自訂句換掉第一句並跳脫', () => {
  assert.equal(descriptionHtml('zh', '  \n ', 'zh-Hant'), '');
  const html = copyrightHtml('en', { kind: 'trip', author: { name: 'A', handle: 'a', copyright: '© <x>' }, year: 2026, tripHandle: 't', language: 'en', pageURL: 'https://x/@a/t' });
  assert.ok(html.includes('© &lt;x&gt; You can create your own trip'));
  assert.ok(!html.includes('Text and photos in this trip'));
  assert.ok(html.includes('Report infringement'));
});

test('copyrightHtml：App 的預設句；單趟頁與作者頁同一句；沒有年份省略年份；zh-Hans 連結字是「举报侵权」', () => {
  const author = { name: 'A', handle: 'a', copyright: '' };
  const trip = copyrightHtml('zh-hk', { kind: 'trip', author, year: 2026, tripHandle: 't', language: 'zh-Hant-HK', pageURL: 'https://x/@a/t' });
  const page = copyrightHtml('zh-hk', { kind: 'author', author, year: 2026, language: 'zh-Hant-HK', pageURL: 'https://x/@a' });
  assert.ok(trip.includes('© 2026 A。此處的文字與照片由作者提供，著作權屬於作者或原權利人。你可以將它建立成自己的旅程供個人使用'));
  assert.ok(page.includes('© 2026 A。此處的文字與照片由作者提供'));
  assert.ok(copyrightHtml('ko', { kind: 'trip', author, year: null, language: 'ko', pageURL: 'u' }).includes('© A. 이 글과 사진은 작성자가 제공한 것이며'));
  assert.ok(copyrightHtml('zh-cn', { kind: 'trip', author, year: 2026, language: 'zh-Hans', pageURL: 'u' }).includes('>举报侵权<'));
});
