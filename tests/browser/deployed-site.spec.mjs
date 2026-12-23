/* 票 09：用「部署出來的 _site」（node tools/stage-pages.mjs，語言站）起本機伺服器，開精選頁、/featured/、首頁與 /open/：
 * 所有精選頁模組都以同一個 ?v=<V> 載入、沒有頁面錯誤、沒有 CSP 違規；/featured/ 與首頁真的畫出來（模組沒有新舊混用）。 */
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

let dir; let server; let base;
test.beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'tripezgo-deployed-'));
  execFileSync('node', [join(repo, 'tools/stage-pages.mjs'), dir], { cwd: repo, env: { ...process.env, DEPLOY_LANG: 'en' }, stdio: 'pipe' });
  server = createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let file = join(dir, decodeURIComponent(url.pathname));
      if (!file.startsWith(dir)) throw new Error('outside');
      if (statSync(file).isDirectory()) file = join(file, 'index.html');
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(readFileSync(file));
    } catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(async () => { await new Promise((resolve) => server.close(resolve)); rmSync(dir, { recursive: true, force: true }); });

async function watch(page) {
  const modules = []; const errors = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (u.origin === base && /^\/assets\/(js\/featured\/|js\/chrome\.js|css\/featured)/.test(u.pathname)) modules.push(u.pathname + u.search); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  return { modules, errors };
}
const versionsOf = (modules) => new Set(modules.map((m) => m.match(/\?v=([0-9a-f]{10})$/)?.[1] ?? 'NONE'));

test('/featured/（部署後）：模組全部帶同一個 ?v=，清單與卡片畫得出來，沒有頁面錯誤與 CSP 違規', async ({ page }) => {
  const seen = await watch(page);
  await page.goto(base + '/featured/');
  await expect(page.getByTestId('fx-trip-card')).toHaveCount(15, { timeout: 20_000 });   // 英文站：15 趟
  expect(seen.modules.length).toBeGreaterThan(5);
  expect([...versionsOf(seen.modules)]).toHaveLength(1);
  expect([...versionsOf(seen.modules)][0]).not.toBe('NONE');
  expect(seen.errors).toEqual([]);
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
});

test('首頁（部署後）：精選旅程區以帶 ?v= 的模組載入，換成 5 張卡', async ({ page }) => {
  const seen = await watch(page);
  await page.goto(base + '/');
  await expect(page.locator('#featured-home a.fx-tp')).toHaveCount(5, { timeout: 20_000 });
  expect([...versionsOf(seen.modules)]).toHaveLength(1);
  expect([...versionsOf(seen.modules)][0]).not.toBe('NONE');
  expect(seen.errors).toEqual([]);
});

test('/open/（部署後）：內聯 module 載 chrome.js?v=，CSP 放行（hash 對得上），頁首頁尾畫得出來', async ({ page }) => {
  const seen = await watch(page);
  await page.goto(base + '/open/');
  await expect(page.locator('header.site-header .brand')).toBeVisible();
  await expect(page.locator('footer.site-footer a').first()).toBeVisible();
  expect(seen.modules.some((m) => /^\/assets\/js\/chrome\.js\?v=[0-9a-f]{10}$/.test(m))).toBe(true);
  expect(seen.errors).toEqual([]);
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
});

test('精選旅程頁（部署後，殼寫不帶版本的 page.js）：模組都帶同一個 ?v=，不因新舊混用而空白', async ({ page }) => {
  const seen = await watch(page);
  await page.goto(base + '/@tripezgo/jp-nagoya-1d/');
  await expect(page.locator('.site-header')).toBeVisible({ timeout: 20_000 });   // chrome() 畫出頁首＝page.js 與它 import 的整組模組都載入了
  expect(seen.modules.some((m) => m.startsWith('/assets/js/featured/page.js?v='))).toBe(true);
  expect(seen.modules.length).toBeGreaterThan(8);
  expect([...versionsOf(seen.modules)]).toHaveLength(1);
  expect([...versionsOf(seen.modules)][0]).not.toBe('NONE');
  expect(seen.errors).toEqual([]);
});
