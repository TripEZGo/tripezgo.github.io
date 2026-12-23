/* 票 10 追加 D（首頁精選區、/featured/）：載入過程的 CLS 與骨架 → 真卡的 document 高度變化。CPU 4 倍慢、網路慢；三種寬度；繁中、英文站、日文站（日文標題最長）。 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { serveStaged } from '../helpers/staged-site.mjs';
import { throttle, observeShifts, readShifts, report } from '../helpers/layout-shift.mjs';

const SITES = { '/': 'zh-tw', '/en/': 'en', '/ja/': 'ja' };
const staged = {};
test.beforeAll(async () => { for (const lang of Object.values(SITES)) staged[lang] = await serveStaged(lang); });
test.afterAll(async () => { for (const site of Object.values(staged)) await site.close(); });

const seed = readFileSync(new URL('../../featured/index.json', import.meta.url), 'utf8');
async function setup(page, delay = 1200) {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.route('**/featured/index.json', async (route) => { await new Promise((r) => setTimeout(r, delay)); await route.fulfill({ body: seed, contentType: 'application/json' }); });
}

for (const width of [390, 768, 1280]) {
  for (const [label, path, locale] of [['繁中', '/', 'zh-TW'], ['英文站', '/en/', 'en-US'], ['日文站', '/ja/', 'ja-JP']]) {
    test(`D 首頁精選區 ${width} ${label}：量 CLS 與高度`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 900 });
      await setup(page);
      await observeShifts(page, '#featured-home .fh-list[aria-busy="true"]', { scope: '#featured-home', heightOf: '#featured-home' });
      await throttle(page);
      await page.goto(staged[SITES[path]].base + '/');
      const section = page.locator('#featured-home');
      await section.scrollIntoViewIfNeeded();
      await expect(section.locator('a.fx-tp')).toHaveCount(5, { timeout: 60_000 });
      await page.waitForTimeout(1500);
      const r = await readShifts(page);
      report('首頁精選區', width, label, r);
      expect(r.delta).toBe(0);      // 區塊高度不變
      expect(r.swapCls).toBe(0);    // 骨架換卡那一刻起 1.5 秒內，區塊自己沒有位移
    });
  }
  for (const [label, locale, lang] of [['繁中', 'zh-TW', 'zh'], ['英文', 'en-US', 'en']]) {
    test(`D /featured/ ${width} ${label}：量 CLS 與高度`, async ({ page, context }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((l) => localStorage.setItem('tez.lang', l), lang);
      await setup(page);
      await observeShifts(page, '[data-testid="fa-loading"]');
      await throttle(page);
      await page.goto('/featured/', { waitUntil: 'commit' });
      await expect(page.getByTestId('fa-loading')).toBeVisible({ timeout: 60_000 });
      await expect(page.getByTestId('fx-trip-card').first()).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1500);
      const r = await readShifts(page);
      report('/featured/', width, label, r);
      expect(r.cls).toBe(0);
    });
  }
}
