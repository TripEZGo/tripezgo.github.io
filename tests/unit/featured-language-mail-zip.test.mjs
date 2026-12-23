/* 精選旅程頁的資料層：語言挑選、mailto、zip（ticket S01，場景 W1／W5）。規則對照 App 的 FeaturedTripsCloudRepository／TemplateMail。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { languageIndex } from '../../assets/js/featured/language.js';
import { reportMailto, authorMailto, reportCategories, supportAddress } from '../../assets/js/featured/mail.js';
import { zipEntries, zipFile, ZipError } from '../../assets/js/featured/zip.js';
import { buildZip } from '../helpers/zip-builder.mjs';

test('語言挑選：偏好語言逐段去尾 → 英文 → 原文 → 第一個上線版本（跟 App 的 FeaturedLanguagePicker 同一條，brain 12-22 裁定）', () => {
  const live = ['zh-Hant', 'en'];
  assert.equal(languageIndex(live, 'zh-Hant', ['en-US']), 1);            // en-US → en
  assert.equal(languageIndex(live, 'zh-Hant', ['zh-Hant-TW']), 0);       // zh-Hant-TW → zh-Hant
  assert.equal(languageIndex(live, 'zh-Hant', ['ja', 'en']), 1);         // 依偏好順序，ja 沒有就下一個
  assert.equal(languageIndex(live, 'zh-Hant', ['ja']), 1);               // 都沒有 → 英文（泰文、日文使用者看英文版，不是原文）
  assert.equal(languageIndex(live, 'zh-Hant', []), 1);
  assert.equal(languageIndex(['zh-Hant', 'ja'], 'zh-Hant', ['th']), 0);  // 沒有英文 → 原文
  assert.equal(languageIndex(['zh-Hant', 'zh-Hant-HK'], 'zh-Hant', ['zh-Hant-HK']), 1);   // 香港整串對上
  assert.equal(languageIndex(['zh-Hant', 'zh-Hant-HK'], 'zh-Hant', ['zh-Hant-TW']), 0);   // 台灣去尾到 zh-Hant
  // 瀏覽器常只給地區不給字體（zh-TW、zh-HK、zh-CN）：照 iOS 的推法補上字體，才不會掉到英文
  assert.equal(languageIndex(['en', 'zh-Hant'], 'en', ['zh-TW']), 1);
  assert.equal(languageIndex(['en', 'zh-Hant', 'zh-Hant-HK'], 'en', ['zh-HK']), 2);
  assert.equal(languageIndex(['en', 'zh-Hant'], 'en', ['zh-HK']), 1);   // 沒有香港版 → 台灣繁中
  assert.equal(languageIndex(['en', 'zh-Hant', 'zh-Hans'], 'en', ['zh-CN']), 2);
  assert.equal(languageIndex(['en', 'zh-Hant'], 'ja', ['zh-CN']), 0);   // 簡中使用者沒有簡中版 → 英文，不給繁中（跟 iOS 一樣）
  assert.equal(languageIndex(['en', 'ja'], 'zh-Hant', ['ko']), 0);       // 原文沒上線 → 第一個
  assert.equal(languageIndex([], 'zh-Hant', ['zh-Hant']), null);         // 一個都沒有
  assert.equal(languageIndex(['zh_Hant'], 'x', ['ZH-hant']), 0);         // 底線與大小寫不分
  assert.equal(languageIndex(['zh-Hant'], 'x', ['zh-Hans']), 0);         // zh-Hans 去尾成 zh：不等於 zh-Hant，退到第一個
  assert.equal(languageIndex(['en', 'zh'], 'en', ['zh-Hant']), 1);       // zh-Hant 去尾到 zh
});

test('回報 mailto：收件人、五類、主旨帶代稱與分類', () => {
  assert.equal(supportAddress, 'contact@tripezgo.com');
  assert.deepEqual(reportCategories, ['wrong', 'closed', 'inappropriate', 'infringement', 'other']);
  const seen = new Set();
  for (const category of reportCategories) {
    const url = reportMailto({ publisher: 'tripezgo', trip: 'kyoto-3d', category, language: 'en', pageURL: 'https://tripezgo.com/@tripezgo/kyoto-3d' });
    assert.ok(url.startsWith('mailto:contact@tripezgo.com?subject='));
    const params = new URLSearchParams(url.slice(url.indexOf('?') + 1));
    seen.add(params.get('subject'));
    assert.match(params.get('subject'), /^Template report: @tripezgo\/kyoto-3d \(.+\)$/);
    const body = params.get('body');
    assert.ok(body.startsWith('\n'));                       // 先空一段給使用者寫
    assert.match(body, /Template ID: @tripezgo\/kyoto-3d/);
    assert.match(body, /URL: https:\/\/tripezgo\.com\/@tripezgo\/kyoto-3d/);
  }
  assert.equal(seen.size, 5);
});

test('回報 mailto：中文主旨與編碼（空白是 %20、不是 +）', () => {
  const url = reportMailto({ publisher: 'a', trip: 'b', category: 'closed', language: 'zh-TW' });
  assert.equal(new URLSearchParams(url.split('?')[1]).get('subject'), '回報範本：@a/b（地點不存在或已歇業）');
  const en = reportMailto({ publisher: 'a', trip: 'b', category: 'other', language: 'en-US' });
  assert.ok(en.includes('Template%20report'));
  assert.ok(!en.includes('+'));
  assert.throws(() => reportMailto({ publisher: 'a', trip: 'b', category: 'spam', language: 'en' }));
});

test('寄給作者：沒有 email 或只有空白就是 null', () => {
  assert.equal(authorMailto(null, 'en'), null);
  assert.equal(authorMailto('   ', 'en'), null);
  assert.equal(authorMailto(' hi@example.com ', 'en'), 'mailto:hi@example.com?subject=About%20your%20TripEZGo%20template');
});

test('zip：App 黃金樣本（deflate 與 stored 混合）讀得出 tezgo.json', async () => {
  const bytes = new Uint8Array(readFileSync(new URL('../fixtures/golden.tezgo', import.meta.url)));
  const entries = zipEntries(bytes);
  assert.deepEqual([...entries.keys()].sort(), ['cover', 'files/7a000000-0000-0000-0000-000000000f01', 'files/7a000000-0000-0000-0000-000000000f03', 'tezgo.json']);
  assert.equal(entries.get('tezgo.json').method, 8);
  assert.equal(entries.get('cover').method, 0);
  const json = JSON.parse(new TextDecoder().decode(await zipFile(bytes, 'tezgo.json')));
  assert.equal(json.formatVersion, 1);
  assert.equal(json.trip.dayCount, 3);
  assert.equal((await zipFile(bytes, 'cover')).length, 12);
  assert.equal(await zipFile(bytes, 'nope'), null);
});

test('zip：壞檔丟 ZipError', async () => {
  assert.throws(() => zipEntries(new Uint8Array([1, 2, 3])), ZipError);
  const bytes = buildZip([{ name: 'a', data: 'hello world hello world', method: 8 }]);
  bytes.set([0xff, 0xff, 0xff], 35); // 弄壞 deflate 資料
  await assert.rejects(zipFile(bytes, 'a'), ZipError);
});

test('回報信：香港繁中用 App 的 zh-Hant-HK 字（書面語：地點不存在或已結業）；zh-HK／zh-Hant-HK／zh-MO 都走香港', async () => {
  const { mailLanguage } = await import('../../assets/js/featured/mail.js');
  assert.deepEqual(['zh-HK', 'zh-Hant-HK', 'zh-MO', 'zh-TW', 'zh-Hant', 'zh-CN'].map(mailLanguage), ['zh-hk', 'zh-hk', 'zh-hk', 'zh-tw', 'zh-tw', 'zh-cn']);
});
