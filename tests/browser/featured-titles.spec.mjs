/* /featured/ 的標題不預留行數：單欄、多欄都不留空白，每張卡的標題高度＝它自己的文字高度。 */
import { test, expect as baseExpect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const expect = baseExpect.configure({ timeout: 15_000 });
const seed = readFileSync(new URL('../../featured/index.json', import.meta.url), 'utf8');

for (const width of [390, 768, 1280]) {
  for (const [label, lang] of [['繁中', 'zh'], ['英文', 'en'], ['日文', 'ja']]) {
    test(`/featured/ 寬 ${width} ${label}：每張卡標題區高度＝文字實際高度，沒有預留的空白`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
      await page.route('**/featured/index.json', (route) => route.fulfill({ body: seed, contentType: 'application/json' }));
      await page.goto(`/featured/?lang=${lang}`);
      await expect(page.getByTestId('fx-trip-card')).toHaveCount(15);
      // 實際高度 vs 把 min-height 強制拿掉之後的自然高度：一樣就代表沒有預留的空白
      const rows = await page.evaluate(() => [...document.querySelectorAll('[data-testid="fa-grid"] .fx-tp h3')].map((h) => {
        const box = h.getBoundingClientRect().height;
        h.style.minHeight = '0'; const natural = h.getBoundingClientRect().height; h.style.minHeight = '';
        return { box, natural };
      }));
      expect(rows).toHaveLength(15);
      for (const r of rows) expect(r.box).toBe(r.natural);
      const columns = await page.getByTestId('fa-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(width >= 900 ? 3 : width > 640 ? 2 : 1);
    });
  }
}
