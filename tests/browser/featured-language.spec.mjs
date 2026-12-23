/* 語言跟著來源頁走：首頁「查看全部」與精選卡帶 ?lang=，/featured/ 與單趟頁用它，不被瀏覽器語言或存過的選擇蓋掉。
 * 順序：語言子網域 → 合法的 ?lang= → 存過的選擇 → 瀏覽器（單元測試守 pickLanguage；子網域優先的瀏覽器測試靠單元，本機沒有子網域）。 */
import { test, expect as baseExpect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const expect = baseExpect.configure({ timeout: 15_000 });
const seed = JSON.parse(readFileSync(new URL('../../featured/index.json', import.meta.url), 'utf8'));
const first = (code) => seed.entries.filter((e) => e.language === code)[0];
test.use({ locale: 'en-US' });   // 瀏覽器是英文：來源頁不是英文時，要看得出語言是跟著來源頁

async function setup(page) {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
}

for (const [path, ui, code, htmlLang, label] of [['/', 'zh', 'zh-Hant', 'zh-Hant-TW', '繁中'], ['/ja/', 'ja', 'ja', 'ja', '日文'], ['/ko/', 'ko', 'ko', 'ko', '韓文'], ['/zh-hk/', 'zh-hk', 'zh-Hant-HK', 'zh-Hant-HK', '香港']]) {
  test(`${label}首頁（瀏覽器是英文）：按「查看全部」到 /featured/ 是${label}，點卡片進單趟頁也是${label}`, async ({ page }) => {
    await setup(page);
    await page.goto(path);
    const link = page.locator('#featured-home .fh-all');
    await expect(link).toHaveAttribute('href', `/featured/?lang=${ui}`);
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/featured/\\?lang=${ui}$`));
    await expect(page.getByTestId('fx-trip-card').first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', htmlLang);
    expect(await page.locator('[data-testid="fa-grid"] .fx-tp h3').first().textContent()).toBe(first(code).title);
    // 卡片連到單趟頁：帶同一個 ?lang=
    const card = page.getByTestId('fx-trip-card').first();
    await expect(card).toHaveAttribute('href', `/@${first(code).publisher}/${first(code).trip}/?lang=${ui}`);
    await card.click();
    await expect(page).toHaveURL(new RegExp(`\\?lang=${ui}$`));
    await expect(page.locator('html')).toHaveAttribute('lang', htmlLang);
  });
}

test('首頁精選卡直接點進單趟頁：語言是這個首頁的語言（不是瀏覽器的英文）', async ({ page }) => {
  await setup(page);
  await page.goto('/ja/');
  const card = page.locator('#featured-home a.fx-tp').first();
  await expect(card).toHaveAttribute('href', new RegExp('\\?lang=ja$'));
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
});

test('不合法的 ?lang= 被忽略：退到存過的選擇，再退到瀏覽器', async ({ page }) => {
  await setup(page);
  await page.goto('/featured/?lang=fr');
  await expect(page.getByTestId('fa-title')).toHaveText('Featured trips');   // 瀏覽器是英文
  const other = await page.context().newPage();
  await setup(other);
  await other.addInitScript(() => localStorage.setItem('tez.lang', 'ko'));
  await other.goto('/featured/?lang=');
  await expect(other.getByTestId('fa-title')).toHaveText('추천 여행');   // 存過的韓文
});

test('合法的 ?lang= 蓋過存過的選擇與瀏覽器', async ({ page }) => {
  await setup(page);
  await page.addInitScript(() => localStorage.setItem('tez.lang', 'ko'));
  await page.goto('/featured/?lang=ja');
  await expect(page.getByTestId('fa-title')).toHaveText('おすすめの旅程');
});

test('頁首換語言：網址上的 ?lang= 跟著換，重新整理不會被舊的蓋回去；篩選與搜尋參數保留', async ({ page }) => {
  await setup(page);
  await page.goto('/featured/?lang=ja&country=JP');
  await expect(page.getByTestId('fa-title')).toHaveText('おすすめの旅程');
  await page.locator('.lang-menu > summary').click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByTestId('fa-title')).toHaveText('Featured trips');
  await expect(page).toHaveURL(/\?lang=en$/);   // 換語言時篩選歸零（國家名稱跟語言）；?lang= 換成新的
  await page.reload();
  await expect(page.getByTestId('fa-title')).toHaveText('Featured trips');
});

test('?mode=embed 跟 ?lang= 共存：首頁的「查看全部」與卡片兩個參數都在，按下去 /featured/ 仍照 ?lang= 挑語言', async ({ page }) => {
  await setup(page);
  await page.goto('/ja/?mode=embed');
  const all = page.locator('#featured-home .fh-all');
  await expect(all).toHaveAttribute('href', /\?lang=ja&mode=embed$/);
  const card = page.locator('#featured-home a.fx-tp').first();
  await expect(card).toHaveAttribute('href', /\?lang=ja&mode=embed$/);
  // /featured/ 本身沒有 embed 模式（殼不帶 embed 腳本）：?mode=embed 不影響它挑語言
  await all.click();
  await expect(page).toHaveURL(/\/featured\/\?lang=ja&mode=embed$/);
  await expect(page.getByTestId('fa-title')).toHaveText('おすすめの旅程');
});
