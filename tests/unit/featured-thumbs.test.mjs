/* 封面縮圖 cover-600.jpg（部署時在 Pages workflow 產；失敗一律不擋部署，頁面會退回 cover.jpg）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync, existsSync, readFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { findTool, thumbArgs, generateThumbs, thumbPath } from '../../tools/featured-thumbs.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const fixture = () => {
  const root = mkdtempSync(join(tmpdir(), 'tripezgo-thumbs-'));
  for (const trip of ['a', 'b', 'c']) { mkdirSync(join(root, '@p', trip), { recursive: true }); writeFileSync(join(root, '@p', trip, 'cover.jpg'), 'x'); }
  writeFileSync(join(root, '@p', 'index.html'), '');   // 作者頁殼：沒有 cover.jpg，不處理
  return root;
};
const quiet = { warn() {}, log() {} };

test('沒有 magick 也沒有 convert：印 warning、不擋（不丟錯、不產圖）', () => {
  const root = fixture(); const warnings = [];
  try {
    const result = generateThumbs({ root, which: () => null, run: () => { throw new Error('不該執行'); }, warn: (m) => warnings.push(m), log() {} });
    assert.deepEqual(result, { made: 0, skipped: 0, failed: 0, tool: null, failures: [] });
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /magick|convert/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('先找 magick，沒有才用 convert', () => {
  assert.equal(findTool((name) => (name === 'magick' ? '/usr/bin/magick' : null)), 'magick');
  assert.equal(findTool((name) => (name === 'convert' ? '/usr/bin/convert' : null)), 'convert');
  assert.equal(findTool(() => null), null);
});

test('指令參數：寬 600（不放大）、JPEG、quality 80、去 metadata；convert 與 magick 同一組', () => {
  assert.deepEqual(thumbArgs('magick', 'in/cover.jpg', 'in/cover-600.jpg'),
    ['in/cover.jpg', '-auto-orient', '-resize', '600x>', '-strip', '-quality', '80', 'JPEG:in/cover-600.jpg']);
  assert.deepEqual(thumbArgs('convert', 'in/cover.jpg', 'in/cover-600.jpg'), thumbArgs('magick', 'in/cover.jpg', 'in/cover-600.jpg'));
  assert.equal(thumbPath('/x/@p/a/cover.jpg'), '/x/@p/a/cover-600.jpg');
});

test('每張缺縮圖的封面各跑一次，用找到的工具；有 magick 時指令是 magick <args>', () => {
  const root = fixture(); const calls = [];
  try {
    const result = generateThumbs({ root, which: (n) => (n === 'magick' ? '/m' : null), run: (tool, args) => { calls.push([tool, args]); writeFileSync(args.at(-1).replace('JPEG:', ''), 'thumb'); }, ...quiet });
    assert.equal(result.made, 3);
    assert.deepEqual(calls.map(([t]) => t), ['magick', 'magick', 'magick']);
    assert.deepEqual(calls.map(([, a]) => a[0]).sort(), ['a', 'b', 'c'].map((t) => join(root, '@p', t, 'cover.jpg')));
    assert.ok(existsSync(join(root, '@p/a/cover-600.jpg')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('只產缺的或比 cover.jpg 舊的；已經是新的就略過', () => {
  const root = fixture(); const calls = [];
  try {
    const old = new Date(Date.now() - 3600_000); const fresh = new Date(Date.now() + 3600_000);
    writeFileSync(join(root, '@p/a/cover-600.jpg'), 't'); utimesSync(join(root, '@p/a/cover-600.jpg'), fresh, fresh);   // 新的：略過
    writeFileSync(join(root, '@p/b/cover-600.jpg'), 't'); utimesSync(join(root, '@p/b/cover-600.jpg'), old, old);   // 比封面舊：重產
    const result = generateThumbs({ root, which: () => '/m', run: (tool, args) => calls.push(args[0]), ...quiet });   // c 缺
    assert.deepEqual(calls.sort(), [join(root, '@p/b/cover.jpg'), join(root, '@p/c/cover.jpg')]);
    assert.equal(result.made, 2); assert.equal(result.skipped, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('單張失敗只 warn、其餘照做、不丟錯（頁面退回 cover.jpg）', () => {
  const root = fixture(); const warnings = [];
  try {
    const result = generateThumbs({ root, which: () => '/m', run: (tool, args) => { if (args[0].includes('/b/')) throw new Error('boom'); }, warn: (m) => warnings.push(m), log() {} });
    assert.equal(result.failed, 1); assert.equal(result.made, 2);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /@p\/b\/cover\.jpg/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('當成指令跑、沒有工具時 exit 0（本機沒有 ImageMagick 就跳過）', () => {
  const root = fixture();
  try {
    const out = execFileSync(process.execPath, [join(repo, 'tools/featured-thumbs.mjs'), root], { env: { ...process.env, PATH: '/nonexistent' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.equal(typeof out, 'string');
    assert.ok(!existsSync(join(root, '@p/a/cover-600.jpg')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('縮圖不進版本控制、七站都帶到：cover-600.jpg 在 .gitignore，stage 後每個語言站的殼旁邊都有', () => {
  assert.match(readFileSync(join(repo, '.gitignore'), 'utf8'), /^cover-600\.jpg$/m);
  const probe = join(repo, '@tripezgo/jp-nagoya-1d/cover-600.jpg');
  writeFileSync(probe, 'thumb');
  try {
    for (const lang of ['router', 'zh-tw', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko']) {
      const out = mkdtempSync(join(tmpdir(), 'tripezgo-thumbs-site-'));
      try {
        execFileSync('node', [join(repo, 'tools/stage-pages.mjs'), out], { cwd: repo, env: { ...process.env, DEPLOY_LANG: lang }, stdio: 'pipe' });
        assert.equal(readFileSync(join(out, '@tripezgo/jp-nagoya-1d/cover-600.jpg'), 'utf8'), 'thumb', lang);
      } finally { rmSync(out, { recursive: true, force: true }); }
    }
  } finally { rmSync(probe, { force: true }); }
});

test('pages.yml：Stage 之前用 actions/cache（key＝封面內容雜湊），只有 cache miss 才 apt 安裝 imagemagick 並跑 featured-thumbs.mjs', () => {
  const yml = readFileSync(join(repo, '.github/workflows/pages.yml'), 'utf8');
  const stage = yml.indexOf('node tools/stage-pages.mjs');
  const cache = yml.indexOf('actions/cache@');
  assert.ok(cache > 0 && cache < stage);
  assert.match(yml, /actions\/cache@[0-9a-f]{40} # v/);
  assert.match(yml, /key: featured-thumbs-\$\{\{ hashFiles\('@\*\/\*\/cover\.jpg'\) \}\}/);
  assert.match(yml, /path: '@\*\/\*\/cover-600\.jpg'/);
  const miss = yml.slice(cache, stage);
  assert.match(miss, /if: steps\.thumbs\.outputs\.cache-hit != 'true'/);
  assert.match(miss, /sudo apt-get update && sudo apt-get install -y --no-install-recommends imagemagick/);
  assert.match(miss, /node tools\/featured-thumbs\.mjs/);
});

test('Actions 裡失敗不安靜：::warning:: annotation 與 job summary 列出哪幾張、原因；仍 exit 0', () => {
  const root = fixture(); const bin = mkdtempSync(join(tmpdir(), 'tripezgo-fakebin-')); const summary = join(bin, 'summary.md');
  try {
    writeFileSync(join(bin, 'magick'), '#!/bin/sh\necho "decode delegate failed" >&2\nexit 1\n', { mode: 0o755 });
    const out = execFileSync(process.execPath, [join(repo, 'tools/featured-thumbs.mjs'), root], { env: { ...process.env, PATH: bin, GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.equal((out.match(/^::warning::/gm) ?? []).length, 3);
    assert.match(out, /::warning::featured-thumbs: @p\/a\/cover\.jpg 縮圖失敗（.*decode delegate failed/);
    const md = readFileSync(summary, 'utf8');
    for (const t of ['a', 'b', 'c']) assert.ok(md.includes(`@p/${t}/cover.jpg`), t);
    assert.match(md, /decode delegate failed/);
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(bin, { recursive: true, force: true }); }
});
