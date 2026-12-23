/* 把「真的要發佈」的東西複製到 _site/，Pages workflow 上傳的是 _site 而不是整個 repo 根目錄：
 *
 *   node tools/stage-pages.mjs [輸出目錄，預設 _site]
 *
 * ## 為什麼
 *
 * 以前 `upload-pages-artifact` 的 path 是 `.`：tools/、tests/、CONTEXT.md、package.json…
 * 全部會被發佈到 https://tripezgo.com/tools/…（安全稽核 I6）。repo 本來就是 public，所以不是洩漏，
 * 但「網站上有什麼」不該取決於「repo 裡放了什麼」。
 *
 * ## 怎麼守
 *
 * 根目錄的每一個項目都必須在 PUBLISH（發佈）或 KEEP_OUT（不發佈）其中一邊：
 * 新增了沒分類的項目就讓 workflow 紅，逼人當場決定——不會靜靜地被發佈，也不會靜靜地 404。
 * 發佈清單裡的項目不存在也會紅（改名或刪掉時，清單要一起改）。
 * `tests/unit/stage-pages.test.mjs` 守著這兩條。 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { stageLanguage } from './language-sites.mjs';
import { cspMismatches } from './csp-hashes.mjs';
import { stampFeaturedVersion } from './featured-version.mjs';
import { stageFeaturedHome } from './featured-home.mjs';
import { fetchShellThumbs, reportMissingThumbs } from './featured-thumbs-fetch.mjs';
import { fileURLToPath } from 'node:url';

/** 網站實際在送的東西（2026-10-20 從 repo 與頁面引用盤點：首頁的 iPhone 示範是 iframe 載 /screens/，所以 screens/ 在內）。 */
export const PUBLISH = [
  '.nojekyll', '.well-known', '404.html', 'CNAME', 'android-auth', 'announcements', 'app-ads.txt', 'assets', 'contact', 'covers',
  'en', 'featured', 'index.html', 'ja', 'join', 'ko', 'open', 'privacy.html', 'robots.txt', 'screens', 'share-styles',
  'sitemap.xml', 'templates', 'terms.html', 'trip', 'zh-cn', 'zh-hk',
];
/** 後台（GAS）寫進根目錄的精選旅程殼：`/@<發佈者>/…`，名字不固定，所以用前綴認，而不是逐個列在 PUBLISH。 */
export const isFeaturedShell = (name) => /^@[^/]+$/.test(name);
/** 刻意不發佈：開發用或專案文件。`.git`、`node_modules` 等工具產物不用列，下面的 IGNORED 直接略過。 */
export const KEEP_OUT = [
  '.github', '.gitignore', '.obsidian', '_posts', 'CONTEXT.md', 'DESIGN.md', 'README.md', 'package-lock.json', 'package.json',
  'playwright.config.mjs', 'tests', 'tools',
];
/** share-styles/ 只發佈 App 要下載的東西：manifest.json 與各風格資料夾裡的模板。
 *  `_src`（產生器）、`_preview`、`_sample`、`_badge` 與開發用的 index.html、README.md 不上正式站（票 34）。
 *  `src` 是 cpSync 給的絕對路徑，比對相對於 share-styles/ 的那一段。 */
export function shareStylesFilter(src) {
  const rel = src.split(/[\\/]share-styles(?:[\\/]|$)/)[1];
  if (rel === undefined || rel === '') return true;
  const parts = rel.split(/[\\/]/);
  if (parts[0].startsWith('_')) return false;
  if (parts.length === 1) return parts[0] === 'manifest.json' || !parts[0].includes('.');
  return /^template(-letter)?\.html$/.test(parts[1]);
}

/** 工具與瀏覽器留下的、不在版本控制裡的東西。 */
const IGNORED = ['.git', '.DS_Store', 'node_modules', 'test-results', 'playwright-report', '_site', '.worktrees'];

/** → `{ unclassified: [...], missing: [...] }`，兩個都空才算過。 */
export function audit(entries) {
  const known = new Set([...PUBLISH, ...KEEP_OUT, ...IGNORED]);
  entries = entries.filter((e) => !isFeaturedShell(e));
  return {
    unclassified: entries.filter((e) => !known.has(e)),
    missing: PUBLISH.filter((p) => !entries.includes(p)),
  };
}

/** Inject after generators have run, so translated and generated pages keep the tag. */
export function stampAnalytics(html) {
  if (html.includes('src="/assets/js/analytics.js"')) return html;
  if (!html.includes('</head>')) throw new Error('Analytics: missing </head>');
  return html.replace('</head>', '<script defer src="/assets/js/analytics.js"></script>\n</head>');
}

export function stageAnalytics(root) {
  // Marketing pages only: screens are demos; open/join/android-auth are App utility flows.
  const files = ['index.html', 'privacy.html', 'terms.html', 'contact/index.html', 'announcements/index.html'];
  for (const locale of ['', 'en/', 'ja/', 'ko/', 'zh-cn/', 'zh-hk/']) {
    for (const name of files) {
      const file = new URL(locale + name, root);
      if (existsSync(file)) writeFileSync(file, stampAnalytics(readFileSync(file, 'utf8')));
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL('../', import.meta.url);
  const out = new URL((process.argv[2] || '_site').replace(/\/?$/, '/'), 'file://' + process.cwd() + '/');
  const { unclassified, missing } = audit(readdirSync(root));
  if (unclassified.length || missing.length) {
    if (unclassified.length) console.error('::error::tools/stage-pages.mjs 不認得這些根目錄項目，要決定發佈或不發佈：' + unclassified.join(', '));
    if (missing.length) console.error('::error::發佈清單裡的項目不存在：' + missing.join(', '));
    process.exit(1);
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const shells = readdirSync(root).filter(isFeaturedShell);
  for (const name of [...PUBLISH, ...shells]) cpSync(new URL(name, root), new URL(name, out), { recursive: true, ...(name === 'share-styles' ? { filter: shareStylesFilter } : {}) });
  stageAnalytics(out);
  stampFeaturedVersion(out);   // 票 09：精選頁模組的網址帶內容雜湊；要在語言站改寫之前，CSP 檢查之前
  if (process.env.DEPLOY_LANG && process.env.DEPLOY_LANG !== 'legacy') stageLanguage(out, process.env.DEPLOY_LANG);
  // 語言站（各自 repo 的 workflow 沒有縮圖那一步）：從已部署的主站下載縮圖。只在 Actions 或明說要的時候下載，本機與測試不碰網路。
  const shellMode = process.env.DEPLOY_LANG && !['router', 'legacy'].includes(process.env.DEPLOY_LANG);
  if (shellMode && (process.env.GITHUB_ACTIONS === 'true' || process.env.TEZ_FETCH_THUMBS === '1')) await fetchShellThumbs({ root: out.pathname });
  reportMissingThumbs({ root: out.pathname });   // 沒有 cover-600.jpg 的封面：::warning:: 加 job summary，不擋部署
  stageFeaturedHome(out, process.env.DEPLOY_LANG || 'legacy');   // 票 10：這一站語言沒有精選旅程就不放首頁那一區；/featured/ 的 lang、canonical、sitemap
  // 內聯 script 的 hash 不在 CSP 裡，瀏覽器會整段擋掉（2026-12-23 /open/ 空白）：建出來就對不上的話部署紅。
  const pages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? pages(new URL(e.name + '/', dir)) : e.name.endsWith('.html') ? [new URL(e.name, dir)] : []);
  const stale = pages(out).filter((f) => cspMismatches(readFileSync(f, 'utf8')).length);
  if (stale.length) { console.error('::error::CSP 的 sha256 跟內聯 script 對不上：' + stale.map((f) => f.pathname.slice(out.pathname.length)).join(', ')); process.exit(1); }
  console.log('已複製 ' + (PUBLISH.length + shells.length) + ' 個項目到 ' + out.pathname);
  if (!existsSync(new URL('index.html', out))) process.exit(1);
}
