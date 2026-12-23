/* 語言站的封面縮圖：stage 時從主站下載（驗證、新鮮度、失敗不擋）、缺圖警告、部署後抽查。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { fetchShellThumbs, reportMissingThumbs, missingThumbs, validateThumb, jpegWidth, coverList } from '../../tools/featured-thumbs-fetch.mjs';
import { checkShellThumbs, firstThumbPath, HOSTS } from '../../tools/check-shell-thumbs.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));

/** 最小的 JPEG：SOI、SOF0（寬 width 高 400）、填充、EOI */
function jpeg(width = 600, size = 3000) {
  const sof = [0xff, 0xc0, 0, 17, 8, 1, 0x90, width >> 8, width & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  const bytes = new Uint8Array(size); bytes.set([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0], 0); bytes.set(sof, 8); bytes.set([0xff, 0xd9], size - 2);
  return bytes;
}
const fixture = (trips = ['a', 'b']) => {
  const root = mkdtempSync(join(tmpdir(), 'tripezgo-shellthumb-'));
  for (const t of trips) { mkdirSync(join(root, '@p', t), { recursive: true }); writeFileSync(join(root, '@p', t, 'cover.jpg'), 'c'.repeat(500)); }
  return root;
};
const statSizeOf = (file) => readFileSync(file).length;
const res = (body, init = {}) => new Response(body, { status: 200, ...init });
const quiet = { log() {} };
/** url → 回應 的假 fetch；沒列到的回 404。HEAD 與 GET 用「HEAD url」「url」分開列。 */
const site = (table) => async (url, init = {}) => {
  const key = (init.method === 'HEAD' ? 'HEAD ' : '') + url;
  const hit = table[key];
  if (hit === undefined) return res('no', { status: 404 });
  if (hit instanceof Error) throw hit;
  return typeof hit === 'function' ? hit() : hit;
};
const U = (t, f) => `https://tripezgo.com/@p/${t}/${f}`;

test('下載成功：主站的縮圖寫進 _site，驗證過（JPEG、寬 600）；封面大小一致所以新鮮', async () => {
  const root = fixture(); const warnings = [];
  try {
    const t = jpeg();
    const result = await fetchShellThumbs({ root, fetchImpl: site({
      [U('a', 'cover-600.jpg')]: res(t), [U('b', 'cover-600.jpg')]: res(t),
      ['HEAD ' + U('a', 'cover.jpg')]: res(null, { headers: { 'content-length': '500' } }), ['HEAD ' + U('b', 'cover.jpg')]: res(null, { headers: { 'content-length': '500' } }),
    }), warn: (m) => warnings.push(m), ...quiet });
    assert.equal(result.fetched, 2);
    assert.deepEqual(warnings, []);
    assert.deepEqual(new Uint8Array(readFileSync(join(root, '@p/a/cover-600.jpg'))), t);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('本機已經有 cover-600.jpg：直接用，不下載', async () => {
  const root = fixture(['a']); let calls = 0;
  try {
    writeFileSync(join(root, '@p/a/cover-600.jpg'), 'local');
    const result = await fetchShellThumbs({ root, fetchImpl: async () => { calls++; return res('x'); }, warn() {}, ...quiet });
    assert.equal(calls, 0); assert.equal(result.local, 1);
    assert.equal(readFileSync(join(root, '@p/a/cover-600.jpg'), 'utf8'), 'local');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('主站 404：警告、不寫檔、不擋（回傳而不是丟錯）', async () => {
  const root = fixture(['a']); const warnings = [];
  try {
    const result = await fetchShellThumbs({ root, fetchImpl: site({}), warn: (m) => warnings.push(m), ...quiet });
    assert.equal(result.failed, 1);
    assert.match(warnings[0], /@p\/a\/cover-600\.jpg（HTTP 404）/);
    assert.ok(!existsSync(join(root, '@p/a/cover-600.jpg')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('逾時：照設定的秒數中止，警告、不擋', async () => {
  const root = fixture(['a']); const warnings = [];
  try {
    // 假的 fetch 永遠不回，只聽 abort。Node 22 的 AbortSignal.timeout 計時器是 unref 的，撐不住事件迴圈：
    // 真的 fetch 有 socket 撐著，假的沒有，行程會在逾時前結束（CI 報 cancelledByParent）。所以這裡自己掛一個
    // 會撐住迴圈的計時器，abort 時清掉。
    const hang = (url, init) => new Promise((_, reject) => {
      const keepAlive = setTimeout(() => reject(new Error('timeout never fired')), 5000);
      init.signal.addEventListener('abort', () => { clearTimeout(keepAlive); reject(init.signal.reason); });
    });
    const started = Date.now();
    const result = await fetchShellThumbs({ root, fetchImpl: hang, limits: { timeoutMs: 40, minBytes: 1024, maxBytes: 2097152, width: 600 }, warn: (m) => warnings.push(m), ...quiet });
    assert.ok(Date.now() - started < 2000);
    assert.equal(result.failed, 1);
    assert.match(warnings[0], /逾時/);
    assert.ok(!existsSync(join(root, '@p/a/cover-600.jpg')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('連線錯誤也只警告', async () => {
  const root = fixture(['a']); const warnings = [];
  try {
    const result = await fetchShellThumbs({ root, fetchImpl: site({ [U('a', 'cover-600.jpg')]: new Error('ECONNRESET') }), warn: (m) => warnings.push(m), ...quiet });
    assert.equal(result.failed, 1); assert.match(warnings[0], /ECONNRESET/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('內容不是 JPEG、寬度不是 600、太小、太大：丟掉並警告，不寫檔', async () => {
  const cases = [['HTML 錯誤頁', res('<!doctype html><html>' + 'x'.repeat(3000)), /不是 JPEG/], ['PNG', res(new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(3000).fill(1)])), /不是 JPEG/],
    ['寬 1200', res(jpeg(1200)), /寬度是 1200/], ['太小', res(jpeg(600, 200)), /大小不合理/], ['太大', res(jpeg(600, 3 * 1024 * 1024)), /大小不合理/]];
  for (const [label, response, pattern] of cases) {
    const root = fixture(['a']); const warnings = [];
    try {
      const result = await fetchShellThumbs({ root, fetchImpl: site({ [U('a', 'cover-600.jpg')]: response }), warn: (m) => warnings.push(m), ...quiet });
      assert.equal(result.rejected, 1, label);
      assert.match(warnings[0], pattern, label);
      assert.ok(!existsSync(join(root, '@p/a/cover-600.jpg')), label);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
});

test('新鮮度：主站的封面大小跟這次部署的不同（主站還是舊封面）或縮圖比封面舊一分鐘以上 → 不用；HEAD 不通就無法驗證、照收', async () => {
  const stale = fixture(['a']); const old = fixture(['a']); const unknown = fixture(['a']); const warnings = [];
  try {
    const t = jpeg();
    await fetchShellThumbs({ root: stale, fetchImpl: site({ [U('a', 'cover-600.jpg')]: res(t), ['HEAD ' + U('a', 'cover.jpg')]: res(null, { headers: { 'content-length': '999' } }) }), warn: (m) => warnings.push(m), ...quiet });
    assert.ok(!existsSync(join(stale, '@p/a/cover-600.jpg'))); assert.match(warnings[0], /不同/);
    await fetchShellThumbs({ root: old, fetchImpl: site({
      [U('a', 'cover-600.jpg')]: res(t, { headers: { 'last-modified': 'Wed, 23 Dec 2026 06:00:00 GMT' } }),
      ['HEAD ' + U('a', 'cover.jpg')]: res(null, { headers: { 'content-length': '500', 'last-modified': 'Wed, 23 Dec 2026 08:00:00 GMT' } }) }), warn: (m) => warnings.push(m), ...quiet });
    assert.ok(!existsSync(join(old, '@p/a/cover-600.jpg'))); assert.match(warnings[1], /比它的封面舊/);
    const result = await fetchShellThumbs({ root: unknown, fetchImpl: site({ [U('a', 'cover-600.jpg')]: res(t) }), warn: (m) => warnings.push(m), ...quiet });   // HEAD 404
    assert.equal(result.fetched, 1); assert.equal(result.unverified, 1);
  } finally { for (const r of [stale, old, unknown]) rmSync(r, { recursive: true, force: true }); }
});

test('原圖本身不到 600 寬：縮圖寬度等於原圖寬（產生器只縮不放大）；原圖更寬時一定是 600；原圖讀不出寬度才退回 ≤ 600', async () => {
  const run = async (coverWidth, thumbWidth) => {
    const root = fixture(['a']); const warnings = [];
    try {
      if (coverWidth) writeFileSync(join(root, '@p/a/cover.jpg'), jpeg(coverWidth, 500));
      const size = String(statSizeOf(join(root, '@p/a/cover.jpg')));
      const result = await fetchShellThumbs({ root, fetchImpl: site({ [U('a', 'cover-600.jpg')]: res(jpeg(thumbWidth)), ['HEAD ' + U('a', 'cover.jpg')]: res(null, { headers: { 'content-length': size } }) }), warn: (m) => warnings.push(m), ...quiet });
      return { ok: result.fetched === 1, warnings };
    } finally { rmSync(root, { recursive: true, force: true }); }
  };
  assert.equal((await run(591, 591)).ok, true);                 // 原圖 591 寬 → 591 寬的縮圖才對
  assert.equal((await run(591, 600)).ok, false);               // 放大過的不是我們產的
  assert.match((await run(591, 600)).warnings[0], /不是 591/);
  assert.equal((await run(2000, 600)).ok, true);               // 原圖夠寬 → 600
  assert.equal((await run(2000, 591)).ok, false);
  assert.equal((await run(null, 591)).ok, true);               // 原圖讀不出寬度（這裡不是 JPEG）：≤ 600 就收
  assert.equal((await run(null, 1200)).ok, false);
  assert.equal(validateThumb(jpeg(591), undefined, 591), null);
  assert.match(validateThumb(jpeg(600), undefined, 591), /不是 591/);
});

test('JPEG 寬度與驗證函式', () => {
  assert.equal(jpegWidth(jpeg(600)), 600); assert.equal(jpegWidth(new Uint8Array([1, 2, 3, 4])), null);
  assert.equal(validateThumb(jpeg()), null);
});

test('缺圖警告：任何一個 cover.jpg 沒有 cover-600.jpg → ::warning:: 加 job summary，列出是哪幾張', () => {
  const root = fixture(['a', 'b', 'c']); const lines = []; const summary = join(root, 'summary.md');
  try {
    writeFileSync(join(root, '@p/b/cover-600.jpg'), 'x');
    assert.deepEqual(missingThumbs(root), ['@p/a', '@p/c']);
    const missing = reportMissingThumbs({ root, env: { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary }, warn: (m) => lines.push(m) });
    assert.deepEqual(missing, ['@p/a', '@p/c']);
    assert.match(lines[0], /^::warning::featured: 2 張封面沒有縮圖 cover-600\.jpg.*@p\/a、@p\/c$/);
    const md = readFileSync(summary, 'utf8');
    assert.match(md, /### 封面縮圖缺少/); assert.match(md, /- `@p\/a`/); assert.match(md, /- `@p\/c`/); assert.doesNotMatch(md, /@p\/b/);
    // 全都有：不輸出
    writeFileSync(join(root, '@p/a/cover-600.jpg'), 'x'); writeFileSync(join(root, '@p/c/cover-600.jpg'), 'x');
    const quietLines = []; reportMissingThumbs({ root, env: {}, warn: (m) => quietLines.push(m) });
    assert.deepEqual(quietLines, []);
    assert.equal(coverList(root).length, 3);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('stage-pages：語言站在本機（沒有 Actions）不碰網路，但缺圖警告照樣出；router 也一樣', () => {
  for (const lang of ['en', 'router']) {
    const out = mkdtempSync(join(tmpdir(), 'tripezgo-stage-warn-'));
    try {
      const stdout = execFileSync(process.execPath, [join(repo, 'tools/stage-pages.mjs'), out], { cwd: repo, env: { ...process.env, DEPLOY_LANG: lang, GITHUB_ACTIONS: '', TEZ_FETCH_THUMBS: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      assert.match(stdout, /張封面沒有縮圖 cover-600\.jpg/, lang);
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
});

test('部署後抽查：六個語言站各抽 index.json 第一筆；都 200 就結束', async () => {
  assert.equal(firstThumbPath({ entries: [{ cover: '/@tripezgo/jp-nagoya-1d/cover.jpg' }] }), '/@tripezgo/jp-nagoya-1d/cover-600.jpg');
  assert.equal(firstThumbPath({ entries: [] }), null);
  const seen = [];
  const result = await checkShellThumbs({ path: '/@p/a/cover-600.jpg', fetchImpl: async (url) => { seen.push(url); return res(null); }, sleep: async () => {}, log() {}, env: {}, append() {} });
  assert.deepEqual(result.failing, []);
  assert.deepEqual(seen.sort(), HOSTS.map((h) => h + '/@p/a/cover-600.jpg').sort());
});

test('部署後抽查：還沒部署完就重試（每次只重查還不是 200 的站），等到好為止；超過次數才警告並寫 summary', async () => {
  const hits = {}; let sleeps = 0;
  const flaky = async (url) => { hits[url] = (hits[url] ?? 0) + 1; return res(null, { status: url.startsWith('https://ja.') && hits[url] < 3 ? 404 : 200 }); };
  const ok = await checkShellThumbs({ path: '/x.jpg', fetchImpl: flaky, sleep: async () => { sleeps++; }, log() {}, env: {}, append() {} });
  assert.deepEqual(ok.failing, []); assert.equal(sleeps, 2); assert.equal(hits['https://ja.tripezgo.com/x.jpg'], 3); assert.equal(hits['https://en.tripezgo.com/x.jpg'], 1);
  const lines = []; let summary = '';
  const never = await checkShellThumbs({ path: '/x.jpg', attempts: 3, intervalMs: 1000, fetchImpl: async (url) => (url.startsWith('https://ko.') ? res(null, { status: 404 }) : url.startsWith('https://en.') ? Promise.reject(new Error('boom')) : res(null)), sleep: async () => {}, log: (m) => lines.push(m), env: { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: 's' }, append: (f, t) => { summary += t; } });
  assert.deepEqual(never.failing.map((f) => f.host).sort(), ['https://en.tripezgo.com', 'https://ko.tripezgo.com']);
  assert.ok(lines.some((l) => /^::warning::語言站的封面縮圖不是 200.*https:\/\/ko\.tripezgo\.com（404）/.test(l)));
  assert.match(summary, /- https:\/\/ko\.tripezgo\.com：404/); assert.match(summary, /boom/);
});

test('pages.yml：部署後抽查的 job（notify-shells 之後、只在主站、timeout、不擋）與 stage 的語言站下載都在', () => {
  const yml = readFileSync(join(repo, '.github/workflows/pages.yml'), 'utf8');
  const job = yml.slice(yml.indexOf('  check-shell-thumbs:'));
  assert.match(job, /needs: notify-shells/);
  assert.match(job, /if: \$\{\{ vars\.SHELL_REPOS != '' && vars\.SOURCE_REPOSITORY == '' \}\}/);
  assert.match(job, /timeout-minutes: 15/);
  assert.match(job, /continue-on-error: true/);
  assert.match(job, /node tools\/check-shell-thumbs\.mjs/);
  assert.match(job, /actions\/checkout@[0-9a-f]{40}/);
  const stage = readFileSync(join(repo, 'tools/stage-pages.mjs'), 'utf8');
  assert.match(stage, /fetchShellThumbs/); assert.match(stage, /reportMissingThumbs/);
});
