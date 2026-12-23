/* 精選旅程讀取：三態、語言挑選、作者頁、附件（ticket S01，場景 W1–W3）。CloudKit 用替身。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFeaturedReader } from '../../assets/js/featured/reader.js';
import { createCloudKitSource } from '../../assets/js/featured/cloudkit.js';
import { tezgo } from '../helpers/zip-builder.mjs';

const ref = (recordName) => ({ recordName });
const asset = (id) => ({ downloadURL: `https://asset/${id}` });
const F01 = '7A000000-0000-0000-0000-000000000F01';

function body(title, files = [{ id: F01, name: 'a.pdf' }, { id: '7A000000-0000-0000-0000-000000000F02', name: 'link' }]) {
  return tezgo({ formatVersion: 1, trip: { title, dayCount: 3 }, files, events: [] });
}

/* 替身：records 是 recordName → fields；downloads 是 asset id → bytes；failures 是 recordName → 要丟的錯。 */
function fixture({ records = {}, downloads = {}, failures = {}, queries = {} } = {}) {
  const calls = [];
  const source = {
    async fetchRecord(name, keys) {
      calls.push(name);
      if (failures[name]) throw failures[name];
      return records[name] ? { recordName: name, fields: records[name] } : null;
    },
    async queryByReference(type, field, target) {
      if (failures['query']) throw failures['query'];
      return (queries[target] ?? []).map((name) => ({ recordName: name, fields: records[name] }));
    },
    async download(a) { const k = a.downloadURL.replace('https://asset/', ''); if (!(k in downloads)) throw new Error('404'); return downloads[k]; },
  };
  return { reader: createFeaturedReader({ source }), calls };
}

const publisher = { handle: 'tripezgo', name: 'TripEZGo', languageCode: 'zh-Hant', bio: 'hi', email: 'a@b.c', links: JSON.stringify([{ title: 'IG', url: 'https://instagram.com/x' }, { title: 'bad', url: 'javascript:alert(1)' }, { title: 'nope', url: 'not a url' }]) };
const tripFields = (over = {}) => ({
  publisher: ref('publisher-tripezgo'), handle: 'kyoto-3d', originalLanguage: 'zh-Hant',
  liveRevisions: [ref('rev-zh'), ref('rev-en')], liveLanguages: ['zh-Hant', 'en'], isTakenDown: 0,
  liveTitles: ['京都三日', 'Kyoto in 3 Days'], dayCount: 3, countryCodes: ['JP'], ...over,
});
const base = () => ({
  records: {
    'publisher-tripezgo': publisher,
    'trip-tripezgo-kyoto-3d': tripFields(),
    'rev-zh': { languageCode: 'zh-Hant', body: asset('zh'), attachmentIDs: [F01.toLowerCase()] },
    'rev-en': { languageCode: 'en', body: asset('en'), attachmentIDs: [F01.toLowerCase()] },
    'rev-ja-pending': { languageCode: 'ja', body: asset('ja'), attachmentIDs: [] },
  },
  downloads: { zh: body('京都三日'), en: body('Kyoto in 3 Days'), ja: body('京都') },
});

test('上線：照看的人的語言代碼挑版本、附件只留 attachmentIDs、作者連結只收 http(s)', async () => {
  const { reader, calls } = fixture(base());
  const en = await reader.featuredTrip('tripezgo', 'kyoto-3d', 'en');
  assert.equal(en.state, 'live');
  assert.equal(en.languageCode, 'en');
  assert.equal(en.content.trip.title, 'Kyoto in 3 Days');
  assert.deepEqual(en.content.files.map((f) => f.id), [F01]);           // F02 沒勾 → 拿掉
  assert.deepEqual(en.attachments, [{ revisionID: 'rev-en', attachmentID: F01.toLowerCase() }]);
  assert.deepEqual(en.author.links, [{ title: 'IG', url: 'https://instagram.com/x' }]);
  assert.equal(en.author.name, 'TripEZGo');
  assert.ok(!calls.includes('rev-ja-pending'));                         // 待審的永遠不會被 fetch
});

test('沒有這個語言的版本：不退到英文、原文或別的繁中，回 unavailableInLanguage 並帶作者（使用者 2026-12-23）', async () => {
  const d = base();
  d.records['trip-tripezgo-hk'] = tripFields({ handle: 'hk', liveTitles: ['港'], liveRevisions: [ref('rev-zh')], liveLanguages: ['zh-Hant-HK'] });
  const { reader, calls } = fixture(d);
  for (const [trip, code] of [['kyoto-3d', 'ja'], ['kyoto-3d', 'zh-Hant-HK'], ['hk', 'zh-Hant']]) {
    const r = await reader.featuredTrip('tripezgo', trip, code);
    assert.equal(r.state, 'unavailableInLanguage', trip + ' ' + code);
    assert.equal(r.author?.handle, 'tripezgo');
  }
  assert.ok(!calls.some((c) => c.startsWith('rev-')), '不抓任何版本');
});

test('上線：本文裡不是附件的 files/ 條目（筆記與描述的圖）帶出來給頁面畫；附件的位元組不在本文裡', async () => {
  const d = base();
  const IMG = '7A000000-0000-0000-0000-0000000000AA';
  d.downloads.zh = tezgo({ formatVersion: 1, trip: { title: '京都三日', dayCount: 3 }, files: [{ id: F01, name: 'a.pdf' }], events: [] },
    [{ name: 'files/' + IMG.toLowerCase(), data: 'JPEGDATA' }]);
  const { reader } = fixture(d);
  const zh = await reader.featuredTrip('tripezgo', 'kyoto-3d', 'zh-Hant');
  assert.deepEqual(Object.keys(zh.images), [IMG.toLowerCase()]);
  assert.equal(new TextDecoder().decode(zh.images[IMG.toLowerCase()]), 'JPEGDATA');
});

test('已下架：isTakenDown、代稱不存在、沒有上線版本都是同一態，作者還在就帶作者', async () => {
  const d = base();
  d.records['trip-tripezgo-osaka-2d'] = tripFields({ handle: 'osaka-2d', isTakenDown: 1 });
  d.records['trip-tripezgo-empty'] = tripFields({ handle: 'empty', liveRevisions: [], liveLanguages: [] });
  const { reader } = fixture(d);
  for (const trip of ['osaka-2d', 'nope', 'empty']) {
    const r = await reader.featuredTrip('tripezgo', trip, 'zh-Hant');
    assert.equal(r.state, 'takenDown', trip);
    assert.equal(r.author?.handle, 'tripezgo', trip);
  }
  const noPublisher = await reader.featuredTrip('ghost', 'nope', 'zh-Hant');
  assert.equal(noPublisher.state, 'takenDown');
  assert.equal(noPublisher.author, null);
});

test('讀不懂（缺欄位、長度不符、本文壞、formatVersion 太新）跟已下架同一態', async () => {
  const cases = {
    missing: tripFields({ isTakenDown: undefined }),
    mismatch: tripFields({ liveLanguages: ['zh-Hant'] }),
  };
  const d = base();
  for (const [k, f] of Object.entries(cases)) d.records[`trip-tripezgo-${k}`] = f;
  d.records['trip-tripezgo-badbody'] = tripFields({ liveRevisions: [ref('rev-bad')], liveLanguages: ['zh-Hant'] });
  d.records['rev-bad'] = { body: asset('bad') };
  d.downloads.bad = new Uint8Array([1, 2, 3]);
  d.records['trip-tripezgo-future'] = tripFields({ liveRevisions: [ref('rev-future')], liveLanguages: ['zh-Hant'] });
  d.records['rev-future'] = { body: asset('future') };
  d.downloads.future = tezgo({ formatVersion: 2, trip: {} });
  const { reader } = fixture(d);
  for (const trip of ['missing', 'mismatch', 'badbody', 'future']) {
    assert.equal((await reader.featuredTrip('tripezgo', trip, 'zh-Hant')).state, 'takenDown', trip);
  }
});

test('讀取失敗：網路類錯誤是 failed（給重試），不是已下架', async () => {
  const offline = Object.assign(new Error('net'), { offline: true });
  for (const failing of ['trip-tripezgo-kyoto-3d', 'publisher-tripezgo', 'rev-zh']) {
    const { reader } = fixture({ ...base(), failures: { [failing]: offline } });
    assert.equal((await reader.featuredTrip('tripezgo', 'kyoto-3d', 'zh-Hant')).state, 'failed', failing);
  }
  const d = base(); delete d.downloads.zh;                                // 下載失敗但不是網路類 → 讀不懂
  assert.equal((await fixture(d).reader.featuredTrip('tripezgo', 'kyoto-3d', 'zh-Hant')).state, 'takenDown');
  const { reader } = fixture({ ...base(), failures: { query: offline } });
  assert.equal((await reader.publisherPage('tripezgo', 'zh-Hant')).state, 'failed');
});

test('作者頁：略過下架、壞的、liveTitles 長度不符的；標題依語言、依代稱排序', async () => {
  const d = base();
  d.records['trip-tripezgo-a-first'] = tripFields({ handle: 'a-first', liveTitles: ['甲'], liveRevisions: [ref('rev-zh')], liveLanguages: ['zh-Hant'] });
  d.records['trip-tripezgo-osaka-2d'] = tripFields({ handle: 'osaka-2d', isTakenDown: 1 });
  d.records['trip-tripezgo-broken'] = tripFields({ handle: 'broken', publisher: undefined });
  d.records['trip-tripezgo-badtitles'] = tripFields({ handle: 'badtitles', liveTitles: ['只有一個'] });
  d.records['trip-tripezgo-notitles'] = tripFields({ handle: 'notitles', liveTitles: undefined });
  d.records['trip-tripezgo-nodays'] = tripFields({ handle: 'nodays', dayCount: undefined });
  d.records['trip-tripezgo-empty'] = tripFields({ handle: 'empty', liveRevisions: [], liveLanguages: [], liveTitles: [] });
  const names = ['trip-tripezgo-kyoto-3d', 'trip-tripezgo-a-first', 'trip-tripezgo-osaka-2d', 'trip-tripezgo-broken', 'trip-tripezgo-badtitles', 'trip-tripezgo-notitles', 'trip-tripezgo-nodays', 'trip-tripezgo-empty'];
  const { reader } = fixture({ ...d, queries: { 'publisher-tripezgo': names } });
  const zh = await reader.publisherPage('tripezgo', 'zh-Hant');
  assert.equal(zh.state, 'page');
  assert.equal(zh.author.handle, 'tripezgo');
  assert.deepEqual(zh.trips.map((t) => [t.tripHandle, t.title]), [['a-first', '甲'], ['kyoto-3d', '京都三日']]);
  assert.deepEqual(zh.trips[1].countryCodes, ['JP']);
  assert.equal(zh.trips[1].dayCount, 3);
  assert.equal((await reader.publisherPage('ghost', 'zh-Hant')).state, 'notFound');
});

test('作者頁只列有這個語言版本的旅程：不退到英文、原文，台灣與香港繁中互不代替（2026-12-23）', async () => {
  const d = base();
  d.records['trip-tripezgo-a-first'] = tripFields({ handle: 'a-first', liveTitles: ['甲'], liveRevisions: [ref('rev-zh')], liveLanguages: ['zh-Hant'] });
  d.records['trip-tripezgo-hk'] = tripFields({ handle: 'hk', liveTitles: ['港'], liveRevisions: [ref('rev-hk')], liveLanguages: ['zh-Hant-HK'] });
  const { reader } = fixture({ ...d, queries: { 'publisher-tripezgo': ['trip-tripezgo-kyoto-3d', 'trip-tripezgo-a-first', 'trip-tripezgo-hk'] } });
  const list = async (code) => (await reader.publisherPage('tripezgo', code)).trips.map((t) => [t.tripHandle, t.title]);
  assert.deepEqual(await list('en'), [['kyoto-3d', 'Kyoto in 3 Days']]);
  assert.deepEqual(await list('zh-Hant-HK'), [['hk', '港']]);
  assert.deepEqual(await list('ja'), []);
  const page = await reader.publisherPage('tripezgo', 'ja');
  assert.equal(page.state, 'page');
});

test('附件：以 recordName（att-<版本>-<id 小寫>）直接 fetch 那一份', async () => {
  const d = base();
  d.records[`att-rev-en-${F01.toLowerCase()}`] = { file: asset('pdf') };
  d.downloads.pdf = new Uint8Array([37, 80, 68, 70]);
  const { reader } = fixture(d);
  assert.deepEqual([...await reader.attachmentData({ revisionID: 'rev-en', attachmentID: F01 })], [37, 80, 68, 70]);
  await assert.rejects(reader.attachmentData({ revisionID: 'rev-en', attachmentID: 'nope' }));
});

test('CloudKit 來源：沒有 API token 就是 offline（讀取失敗），不碰 CloudKit', async () => {
  const CloudKit = { configure() { throw new Error('should not be called'); } };
  const source = createCloudKitSource({ CloudKit, config: { containerIdentifier: 'c', apiToken: '', environment: 'production' } });
  await assert.rejects(source.fetchRecord('x', null), (e) => e.offline === true);
  const reader = createFeaturedReader({ source });
  assert.equal((await reader.featuredTrip('a', 'b', 'zh-Hant')).state, 'failed');
});

test('CloudKit 來源：NOT_FOUND → null、欄位外殼拆掉、網路錯誤標 offline、分頁 query', async () => {
  const pages = [
    { records: [{ recordName: 't1', fields: { handle: { value: 'x' }, liveRevisions: { value: [{ recordName: 'r', action: 'NONE' }] } } }], continuationMarker: 'm' },
    { records: [{ recordName: 't2', fields: {} }, { recordName: 't3', serverErrorCode: 'ACCESS_DENIED' }] },
  ];
  let configured;
  const db = {
    fetchRecords: async ([name]) => name === 'missing' ? { records: [{ recordName: name, serverErrorCode: 'NOT_FOUND' }] }
      : name === 'boom' ? Promise.reject(new TypeError('Failed to fetch'))
      : { records: [{ recordName: name, fields: { body: { value: { downloadURL: 'https://x/${f}' } } } }] },
    performQuery: async () => pages.shift(),
  };
  const CloudKit = { configure(c) { configured = c; }, getContainer: () => ({ publicCloudDatabase: db }) };
  const source = createCloudKitSource({ CloudKit, config: { containerIdentifier: 'iCloud.x', apiToken: 'tok', environment: 'development' }, fetchImpl: async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1]).buffer }) });
  assert.equal(await source.fetchRecord('missing', null), null);
  assert.equal((await source.fetchRecord('ok', ['body'])).fields.body.downloadURL, 'https://x/file');
  await assert.rejects(source.fetchRecord('boom', null), (e) => e.offline === true);
  const records = await source.queryByReference('FeaturedTrip', 'publisher', 'publisher-x', []);
  assert.deepEqual(records.map((r) => r.recordName), ['t1', 't2']);
  assert.deepEqual(records[0].fields.liveRevisions, [{ recordName: 'r', action: 'NONE' }]);
  assert.equal(configured.containers[0].apiTokenAuth.apiToken, 'tok');
  assert.deepEqual([...await source.download({ downloadURL: 'https://x/y' })], [1]);
});

test('上線：旅程頁帶封面網址——單趟讀取要的欄位裡要有 cover（CloudKit 只回 desiredKeys 列的欄位）', async () => {
  const d = base();
  d.records['trip-tripezgo-kyoto-3d'] = tripFields({ cover: asset('cover') });
  // 這個替身照 CloudKit 的行為：只回要求的欄位
  const honest = createFeaturedReader({ source: {
    async fetchRecord(name, keys) {
      const fields = d.records[name];
      if (!fields) return null;
      return { recordName: name, fields: keys ? Object.fromEntries(Object.entries(fields).filter(([k]) => keys.includes(k))) : fields };
    },
    async queryByReference() { return []; },
    async download(a) { const k = a.downloadURL.replace('https://asset/', ''); return d.downloads[k]; },
  } });
  const zh = await honest.featuredTrip('tripezgo', 'kyoto-3d', 'zh-Hant');
  assert.equal(zh.state, 'live');
  assert.equal(zh.coverURL, 'https://asset/cover');
});

test('CloudKit 回的驗證、權限、伺服器錯誤是讀取失敗（給重試），不准說成已下架（2026-12-23 語言子網域被 API token 的 Allowed Origins 擋下時顯示已下架）', async () => {
  for (const code of ['AUTHENTICATION_FAILED', 'AUTHENTICATION_REQUIRED', 'ACCESS_DENIED', 'INTERNAL_ERROR', 'BAD_REQUEST']) {
    const db = {
      fetchRecords: async () => Promise.reject(Object.assign(new Error(code), { ckErrorCode: code, serverErrorCode: code })),
      performQuery: async () => Promise.reject(Object.assign(new Error(code), { ckErrorCode: code })),
    };
    const CloudKit = { configure() {}, getContainer: () => ({ publicCloudDatabase: db }) };
    const source = createCloudKitSource({ CloudKit, config: { containerIdentifier: 'iCloud.x', apiToken: 'tok', environment: 'production' } });
    const reader = createFeaturedReader({ source });
    assert.equal((await reader.featuredTrip('tripezgo', 'kyoto-3d', 'zh-Hant')).state, 'failed', code);
    assert.equal((await reader.publisherPage('tripezgo', 'zh-Hant')).state, 'failed', code);
  }
  // 單筆 record 帶的權限錯誤也一樣
  const db = { fetchRecords: async ([name]) => ({ records: [{ recordName: name, serverErrorCode: 'ACCESS_DENIED' }] }) };
  const source = createCloudKitSource({ CloudKit: { configure() {}, getContainer: () => ({ publicCloudDatabase: db }) }, config: { containerIdentifier: 'iCloud.x', apiToken: 'tok', environment: 'production' } });
  assert.equal((await createFeaturedReader({ source }).featuredTrip('tripezgo', 'kyoto-3d', 'zh-Hant')).state, 'failed');
});
