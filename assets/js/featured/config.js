/* 精選旅程頁讀 CloudKit public DB 用的設定（ADR-0102）。
 * apiToken：CloudKit Console → API Access → API Tokens 建的「只讀 public DB、綁 tripezgo.com」那一把。
 * **還沒建**（使用者尚未動手），所以現在是空字串——空的時候 cloudkit.js 會直接當作讀取失敗，不會去打網路。
 * API token 本來就會出現在網頁原始碼裡（CloudKit JS 的設計），權限靠 Console 上的限制，不是靠藏。 */
export const featuredConfig = {
  containerIdentifier: 'iCloud.com.zhgchgli.tripezgo',
  apiToken: '',
  /* 'development' 只在開發樣本（docs/App/Design/featured-trips-console-seed.md）時用；上線要 'production'。 */
  environment: 'production',
  cloudKitScript: 'https://cdn.apple-cloudkit.com/ck/2/cloudkit.js',
};
