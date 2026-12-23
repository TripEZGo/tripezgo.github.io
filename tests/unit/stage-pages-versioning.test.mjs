/* 票 09：精選頁的 JS／CSS 模組網址帶同一個內容雜湊版本（?v=<V>），部署後不會新舊混用。
 * 照部署的方式（node tools/stage-pages.mjs，DEPLOY_LANG 七種）建出 _site 再掃。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, cpSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cspMismatches } from '../../tools/csp-hashes.mjs';
import { featuredVersion, stampFeaturedVersion } from '../../tools/featured-version.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const LANGS = ['router', 'zh-tw', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko'];
const walk = (dir, test) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name), test) : test(e.name) ? [join(dir, e.name)] : []);
const build = (lang) => {
  const out = mkdtempSync(join(tmpdir(), 'tripezgo-version-'));
  execFileSync('node', [join(repo, 'tools/stage-pages.mjs'), out], { cwd: repo, env: { ...process.env, DEPLOY_LANG: lang }, stdio: 'pipe' });
  return out;
};
const versionsIn = (text) => [...text.matchAll(/\?v=([0-9a-f]{10})/g)].map((m) => m[1]);

test('每個 HTML 引用精選頁模組的地方都帶 ?v=<V>，七個站同一個 V', () => {
  const seen = new Set();
  for (const lang of LANGS) {
    const out = build(lang);
    try {
      let count = 0;
      for (const file of walk(out, (n) => n.endsWith('.html'))) {
        const html = readFileSync(file, 'utf8');
        for (const m of html.matchAll(/["'](\/assets\/js\/featured\/[^"']+|\/assets\/js\/chrome\.js[^"']*)["']/g)) {
          count++;
          assert.match(m[1], /\?v=[0-9a-f]{10}$/, `${lang} ${file.slice(out.length)}: ${m[1]}`);
          seen.add(m[1].slice(-10));
        }
      }
      assert.ok(count >= 3, lang + ': 至少精選殼、/featured/、/open/ 三處');
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
  assert.equal(seen.size, 1, '全站同一個 V：' + [...seen]);
});

test('_site/assets/js/featured/** 的每一條 import（靜態與動態、相對與絕對）都帶同一個 ?v=<V>', () => {
  const out = build('en');
  try {
    const versions = new Set();
    let imports = 0;
    for (const file of walk(join(out, 'assets/js/featured'), (n) => /\.m?js$/.test(n))) {
      const code = readFileSync(file, 'utf8');
      for (const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)(["'])([^"']+)\1/gm)) {
        if (!/^(\.{1,2}\/|\/(assets|trip)\/)/.test(m[2])) continue;
        imports++;
        assert.match(m[2], /\?v=[0-9a-f]{10}$/, `${file.slice(out.length)}: ${m[2]}`);
        versions.add(m[2].slice(-10));
      }
    }
    assert.ok(imports > 15, '掃到的 import 太少，正則可能失效：' + imports);
    assert.equal(versions.size, 1);
    const css = readFileSync(join(out, 'assets/js/featured/page.js'), 'utf8');
    assert.match(css, /const CSS = '\/assets\/css\/featured\.css\?v=[0-9a-f]{10}'/);
    assert.match(readFileSync(join(out, 'assets/css/featured.css'), 'utf8'), /@import url\("featured-card\.css\?v=[0-9a-f]{10}"\)/);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('/open/ 內聯 module 的 chrome.js 帶 V，CSP hash 仍對得上', () => {
  for (const lang of LANGS) {
    const out = build(lang);
    try {
      const html = readFileSync(join(out, 'open/index.html'), 'utf8');
      assert.match(html, /from '\/assets\/js\/chrome\.js\?v=[0-9a-f]{10}'/);
      assert.deepEqual(cspMismatches(html), [], lang);
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
});

test('V 是內容雜湊：改任一模組的內容 V 就變，不改內容重建 V 相同；repo 裡的原始檔不被動到', () => {
  const copy = mkdtempSync(join(tmpdir(), 'tripezgo-version-src-'));
  try {
    for (const name of ['assets/js/featured', 'assets/js/chrome.js', 'assets/css/featured.css', 'assets/css/featured-card.css']) {
      cpSync(join(repo, name), join(copy, name), { recursive: true });
    }
    const a = featuredVersion(copy);
    assert.match(a, /^[0-9a-f]{10}$/);
    assert.equal(featuredVersion(copy), a);
    for (const name of ['assets/js/featured/zip.js', 'assets/js/chrome.js', 'assets/css/featured.css', 'assets/css/featured-card.css']) {
      const file = join(copy, name);
      const before = readFileSync(file, 'utf8');
      writeFileSync(file, before + '\n/* changed */\n');
      assert.notEqual(featuredVersion(copy), a, name);
      writeFileSync(file, before);
      assert.equal(featuredVersion(copy), a, name + ' 還原後 V 回來');
    }
  } finally { rmSync(copy, { recursive: true, force: true }); }
  for (const f of walk(join(repo, 'assets/js/featured'), (n) => /\.m?js$/.test(n))) assert.doesNotMatch(readFileSync(f, 'utf8'), /\?v=[0-9a-f]{10}/, f);
});

test('stampFeaturedVersion 重跑不會疊 ?v=，舊的版本號被換掉', () => {
  const copy = mkdtempSync(join(tmpdir(), 'tripezgo-version-stamp-'));
  try {
    cpSync(join(repo, 'assets'), join(copy, 'assets'), { recursive: true });
    cpSync(join(repo, 'open'), join(copy, 'open'), { recursive: true });
    cpSync(join(repo, 'trip'), join(copy, 'trip'), { recursive: true });
    const v1 = stampFeaturedVersion(copy);
    const once = readFileSync(join(copy, 'assets/js/featured/page.js'), 'utf8');
    const v2 = stampFeaturedVersion(copy);
    assert.equal(v1, v2);
    assert.equal(readFileSync(join(copy, 'assets/js/featured/page.js'), 'utf8'), once);
    assert.doesNotMatch(once, /\?v=[0-9a-f]{10}\?v=/);
    assert.ok(existsSync(join(copy, 'open/index.html')));
  } finally { rmSync(copy, { recursive: true, force: true }); }
});

test('同一次部署裡，模組檔的內容不變時 V 也不變（兩次建置相同）', () => {
  const a = build('en'); const b = build('en');
  try {
    const grab = (out) => versionsIn(readFileSync(join(out, 'open/index.html'), 'utf8'));
    assert.deepEqual(grab(a), grab(b));
    assert.ok(grab(a).length > 0);
  } finally { rmSync(a, { recursive: true, force: true }); rmSync(b, { recursive: true, force: true }); }
});
