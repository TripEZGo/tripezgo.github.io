/* 精選旅程頁讀 CloudKit public DB 用的設定（ADR-0102）。
 * apiToken：CloudKit Console（Production）→ Tokens & Keys → API Tokens 的 featured-site（2026-12-22 建），
 * Allowed Origins 只有 https://tripezgo.com 與 https://www.tripezgo.com；不登入、只讀 public DB。
 * 空字串時 cloudkit.js 直接當作讀取失敗，不會去打網路。
 * API token 本來就會出現在網頁原始碼裡（CloudKit JS 的設計），權限靠 Console 上的限制，不是靠藏。 */
export const featuredConfig = {
  containerIdentifier: 'iCloud.com.zhgchgli.tripezgo',
  apiToken: '7d595e4d51d92b38b015aed2c0b421ebb7e7e7238edd40c9ca94e1df89e30b2a',
  /* 'development' 只在開發樣本（docs/App/Design/featured-trips-console-seed.md）時用；上線要 'production'。 */
  environment: 'production',
  cloudKitScript: 'https://cdn.apple-cloudkit.com/ck/2/cloudkit.js',
};
