/* 精選旅程頁（/@<代稱>/…）的 Content-Security-Policy。
 *
 * 殼是後台（GAS GitHubPages.js）產生的靜態檔，頁面 JS 沒有行內 script，所以不需要雜湊（跟 open/、join/ 的
 * stamp-csp.mjs 不同）；政策是固定的一串，殼的 <meta http-equiv="Content-Security-Policy"> 要放這一串。
 * tests/unit/featured-page.test.mjs 守著測試用的殼（tests/fixtures/featured/index.html）跟這裡一致。
 *
 *   script-src   自己 ＋ CloudKit JS 的 CDN ＋ MapKit JS 的 CDN
 *   connect-src  CloudKit Web Services（api.apple-cloudkit.com）＋ 資產下載網域（*.icloud-content.com）
 *                ＋ MapKit 的圖磚與服務（*.apple-mapkit.com、*.ls.apple.com）
 *   img-src      自己 ＋ 資產網域（封面、頭像）＋ MapKit 圖磚（含 blob:）＋ data:（QR 與小圖示）
 *   worker-src   blob:（MapKit JS 的 worker）
 * 原文（GAS 殼的 <meta http-equiv="Content-Security-Policy" content="…"> 照抄這一串；單元測試守著它跟 featuredCsp() 一字不差）：
 *
 *   default-src 'none'; script-src 'self' https://cdn.apple-cloudkit.com https://cdn.apple-mapkit.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.icloud-content.com https://*.apple-mapkit.com https://*.ls.apple.com; font-src 'self'; connect-src 'self' https://api.apple-cloudkit.com https://*.icloud-content.com https://*.apple-mapkit.com https://*.ls.apple.com; worker-src blob:; base-uri 'none'; form-action 'none'
 *
 * MapKit 與 CloudKit 的網域清單照 Apple 文件，上線前要在真實網域各跑一次、看有沒有 CSP 違規。 */
export const featuredCspDirectives = {
  'default-src': ["'none'"],
  'script-src': ["'self'", 'https://cdn.apple-cloudkit.com', 'https://cdn.apple-mapkit.com'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:', 'https://*.icloud-content.com', 'https://*.apple-mapkit.com', 'https://*.ls.apple.com'],
  'font-src': ["'self'"],
  'connect-src': ["'self'", 'https://api.apple-cloudkit.com', 'https://*.icloud-content.com', 'https://*.apple-mapkit.com', 'https://*.ls.apple.com'],
  'worker-src': ['blob:'],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
};

export function featuredCsp() {
  return Object.entries(featuredCspDirectives).map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ');
}

if (process.argv[1] === new URL(import.meta.url).pathname) console.log(featuredCsp());
