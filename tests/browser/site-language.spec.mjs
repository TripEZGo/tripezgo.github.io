/* 語言子網域一律顯示自己的語言（使用者 2026-12-23）：先看主機名稱，主站才看選過的語言＞瀏覽器。
 * 把 *.tripezgo.com 對到本機測試伺服器（Chromium 的 host-resolver-rules），瀏覽器語言故意給 zh-TW、localStorage 故意存別的語言。 */
import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--host-resolver-rules=MAP *.tripezgo.com 127.0.0.1:4173'] }, locale: 'zh-TW' });

const SITES = [
  ['en', 'en', 'Open in TripEZGo'],
  ['ja', 'ja', 'TripEZGo で開く'],
  ['ko', 'ko', 'TripEZGo에서 열기'],
  ['zh-cn', 'zh-Hans', '在 TripEZGo 中打开'],
  ['zh-hk', 'zh-Hant-HK', '在 TripEZGo 中開啟'],
  ['zh-tw', 'zh-Hant-TW', '在 TripEZGo 中打開'],
];
const LINK = '#' + encodeURIComponent('https://www.tripezgo.com/@tripezgo/jp-nagoya-1d');

for (const [sub, lang, go] of SITES) {
  test(`${sub}.tripezgo.com 的 /open/ 與 /join/ 用自己的語言（瀏覽器 zh-TW、存過 ja 也一樣）`, async ({ page }) => {
    await page.goto(`http://${sub}.tripezgo.com/open/`);
    await page.evaluate((s) => localStorage.setItem('tez.lang', s === 'ja' ? 'en' : 'ja'), sub);
    await page.goto(`http://${sub}.tripezgo.com/open/?r=1${LINK}`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('#go')).toHaveText(go);
    await page.goto(`http://${sub}.tripezgo.com/join/#abc`);
    await expect(page).toHaveURL(new RegExp(`${sub}\\.tripezgo\\.com/open/`));
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
  });
}

test('主站（tripezgo.com）照舊：選過的語言優先，再看瀏覽器', async ({ page }) => {
  await page.goto('http://tripezgo.com/open/' + LINK);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant-TW');
  await page.evaluate(() => localStorage.setItem('tez.lang', 'ja'));
  await page.goto('http://tripezgo.com/open/?r=1' + LINK);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
});

test('精選旅程頁：語言子網域用自己的介面語言（存過別的也一樣），主站看瀏覽器', async ({ page }) => {
  await page.goto('http://ja.tripezgo.com/@tripezgo/');
  await page.evaluate(() => localStorage.setItem('tez.lang', 'en'));
  await page.goto('http://ja.tripezgo.com/@tripezgo/?r=1');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await page.goto('http://zh-hk.tripezgo.com/@tripezgo/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant-HK');
  await page.goto('http://tripezgo.com/@tripezgo/');
  await page.evaluate(() => localStorage.removeItem('tez.lang'));
  await page.goto('http://tripezgo.com/@tripezgo/?r=2');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant-TW');
});
