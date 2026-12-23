/* 香港繁中站（2026-12-23）：頁面上腳本畫出來的字也是香港用詞；/open/ 依瀏覽器語言挑香港版。 */
import { test, expect } from '@playwright/test';

const TW_ONLY = /行事曆|隱私權|網路|照片|帳號|使用者|便利商店|超商|計程車|大眾運輸/;

test('香港首頁：腳本（redesign／home／promo／示範）畫在頁面上的字也沒有台灣用詞；台灣首頁照舊', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-HK' });
  const page = await context.newPage();
  await page.goto('/zh-hk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant-HK');
  await page.waitForLoadState('networkidle');
  // 展開每個摺疊區，連藏起來的字一起查
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  const text = await page.evaluate(() => document.body.innerText + '\n' + [...document.querySelectorAll('[alt],[aria-label],[title]')].map((e) => [e.alt, e.getAttribute('aria-label'), e.title].join(' ')).join('\n'));
  expect(text.match(TW_ONLY)?.[0] ?? null).toBeNull();
  expect(text).toContain('日曆');
  expect(await page.evaluate(() => document.title)).toContain('日曆排行程');
  await context.close();
  const tw = await browser.newContext({ locale: 'zh-TW' });
  const twPage = await tw.newPage();
  await twPage.goto('/');
  await twPage.waitForLoadState('networkidle');
  expect(await twPage.evaluate(() => document.body.innerText)).toMatch(/行事曆/);
  await tw.close();
});

test('觀察器：之後才加進頁面的字、屬性也換成香港用詞，換過的不會一直重寫', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-HK' });
  const page = await context.newPage();
  await page.goto('/zh-hk/');
  const out = await page.evaluate(async () => {
    const p = document.createElement('p');
    p.innerHTML = '用照片排行事曆，沒有網路也能用 <img alt="照片" src="data:,">';
    document.body.append(p);
    await new Promise((r) => setTimeout(r));
    const first = p.textContent, alt = p.querySelector('img').alt;
    let writes = 0;
    const watcher = new MutationObserver((records) => { writes += records.length; });
    watcher.observe(p, { subtree: true, characterData: true, attributes: true });
    await new Promise((r) => setTimeout(r, 100));
    watcher.disconnect();
    return { first, alt, writes };
  });
  expect(out.first.trim()).toBe('用相片排日曆，沒有網絡也能用');
  expect(out.alt).toBe('相片');
  expect(out.writes).toBe(0);
  await context.close();
});

test('/open/：zh-HK 的瀏覽器看到香港版字、html lang 是 zh-Hant-HK；zh-TW 不變；沒有 CSP 違規', async ({ browser }) => {
  for (const [locale, lang, head] of [['zh-HK', 'zh-Hant-HK', '呢條連結唔完整'], ['zh-MO', 'zh-Hant-HK', '呢條連結唔完整'], ['zh-TW', 'zh-Hant-TW', '這條連結不完整']]) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    const seen = [];
    page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) seen.push(m.text()); });
    await page.goto('/open/#' + encodeURIComponent('https://evil.example/trip/#x'));
    await expect(page.locator('#head')).toHaveText(head);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    expect(seen).toEqual([]);
    await context.close();
  }
  const context = await browser.newContext({ locale: 'zh-HK' });
  const page = await context.newPage();
  await page.goto('/open/#' + encodeURIComponent('https://www.tripezgo.com/trip/#5f0c2a9e7d3b41c8a6e2f19b0d4c7a31.AAcOFRwjKjE4P0ZNVFtiaXB3foWMk5qhqK-2vcTL0tk'));
  await expect(page.locator('#head')).toHaveText('呢個連結已停用');
  await context.close();
});
