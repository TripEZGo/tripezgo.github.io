/* 精選頁的 JS／CSS 模組網址帶版本（票 09）。
 *
 * GitHub Pages 把 JS／CSS 快取 4 小時，精選頁的模組又是分開快取的：新的 page.js 配舊的 strings.js 會整頁空白
 * （2026-12-23 上線那一輪實際發生過）。部署時在 `_site` 上把整組模組的網址全部加上同一個 `?v=<V>`：
 *
 *   V ＝ assets/js/featured/**、assets/js/chrome.js、assets/css/featured.css、assets/css/featured-card.css
 *        全部內容的 sha256 前 10 碼。內容沒變，V 不變，快取照樣有效；任何一個檔變了，整組換新網址。
 *
 * 只改 `_site`，repo 裡的原始檔與後台寫的殼一個字都不動（殼寫不帶版本的 page.js，由這裡蓋上）。
 * 順序：先蓋版本，再做語言站改寫（stageLanguage），最後重算 CSP 並檢查（stage-pages.mjs）。
 * 網址已經帶 ?v= 的會被換掉，不會疊。靜態清單 /featured/index.json 是資料，不帶 V。 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { refreshScriptHashes } from './csp-hashes.mjs';

const SET_DIRS = ['assets/js/featured'];
const SET_FILES = ['assets/js/chrome.js', 'assets/css/featured.css', 'assets/css/featured-card.css'];

const toPath = (root) => (typeof root === 'string' ? root : fileURLToPath(root));
const files = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)])) : []);

/** 這一組檔（相對於 root 的路徑，排序過）。 */
function members(root) {
  const base = toPath(root);
  const all = [...SET_DIRS.flatMap((d) => files(join(base, d))), ...SET_FILES.map((f) => join(base, f)).filter(existsSync)];
  return all.map((f) => f.slice(base.length).replace(/^[\\/]/, '').replaceAll('\\', '/')).sort();
}

export function featuredVersion(root) {
  const base = toPath(root);
  const hash = createHash('sha256');
  // 蓋過版本的檔（?v=…）要跟沒蓋過的算出同一個 V，所以雜湊前先拿掉版本參數
  for (const rel of members(root)) hash.update(rel + '\0').update(readFileSync(join(base, rel), 'utf8').replace(/\?v=[0-9a-f]{10}/g, '')).update('\0');
  return hash.digest('hex').slice(0, 10);
}

const QUERY = '(?:\\?[^"\'`\\s)]*)?';
/** 絕對路徑的引用（HTML 的 src／內聯 module 的 import／page.js 的 CSS 常數）：加或換 ?v=。 */
const ABSOLUTE = new RegExp(`(["'])(/assets/js/featured/[\\w./-]+\\.m?js|/assets/js/chrome\\.js|/trip/config\\.js|/assets/css/featured(?:-card)?\\.css)${QUERY}\\1`, 'g');
/** 模組裡的相對 import：`from './x.js'`、`import('./x.js')`、`import './x.js'`。 */
const RELATIVE = new RegExp(`((?:\\bfrom\\s*|\\bimport\\s*\\(\\s*|^\\s*import\\s+))(["'])(\\.{1,2}/[\\w./-]+\\.m?js)${QUERY}\\2`, 'gm');
/** featured.css 裡的 @import：featured-card.css（site.css 不在這組，已由 stamp-css 蓋過）。 */
const CSS_IMPORT = new RegExp(`(@import\\s+url\\()(["'])(featured-card\\.css)${QUERY}\\2`, 'g');

export function stampText(text, v, { relative = false } = {}) {
  let out = text.replace(ABSOLUTE, (_, q, path) => `${q}${path}?v=${v}${q}`);
  if (relative) out = out.replace(RELATIVE, (_, head, q, path) => `${head}${q}${path}?v=${v}${q}`);
  return out.replace(CSS_IMPORT, (_, head, q, path) => `${head}${q}${path}?v=${v}${q}`);
}

const htmlFiles = (dir) => files(dir).filter((f) => f.endsWith('.html'));

/** 在 `root`（_site）上蓋版本，回傳 V。 */
export function stampFeaturedVersion(root) {
  const base = toPath(root);
  const v = featuredVersion(root);
  const memberSet = new Set(members(root).map((m) => join(base, m)));
  for (const file of memberSet) {
    if (!/\.(m?js|css)$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    const out = stampText(text, v, { relative: /\.m?js$/.test(file) });
    if (out !== text) writeFileSync(file, out);
  }
  for (const file of htmlFiles(base)) {
    if (!statSync(file).isFile()) continue;
    const original = readFileSync(file, 'utf8');
    if (!/\/assets\/js\/(?:featured\/|chrome\.js)/.test(original)) continue;
    const stamped = stampText(original, v);
    // 內聯 module（/open/）被改寫後，CSP 的 sha256 要跟著換
    if (stamped !== original) writeFileSync(file, refreshScriptHashes(original, stamped));
  }
  return v;
}
