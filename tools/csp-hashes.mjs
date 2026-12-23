/* 頁面 CSP 的 script-src 用 sha256 放行內聯 script。部署時 rewriteContent 會改寫內聯 script 裡的連結
 * （例：/open/ 的 home: '/' → https://zh-tw.tripezgo.com/），script 一變 hash 就對不上，瀏覽器整段擋掉。
 * 這裡負責：改寫後把 CSP 裡舊的 hash 換成新的，以及找出建好的頁面裡對不上的 hash（部署要紅）。 */
import { createHash } from 'node:crypto';

const inlineScript = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/g;
const cspMeta = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i;

export const scriptHash = (body) => "'sha256-" + createHash('sha256').update(body, 'utf8').digest('base64') + "'";
export const inlineScriptHashes = (html) => [...html.matchAll(inlineScript)].map((m) => scriptHash(m[1]));

/** CSP 有用 sha256 放行 script，但某段內聯 script 的 hash 不在清單裡 → 回傳那些 hash。 */
export function cspMismatches(html) {
  const csp = html.match(cspMeta)?.[1];
  if (!csp || !/script-src[^;]*'sha256-/.test(csp)) return [];
  const allowed = csp.match(/script-src([^;]*)/)[1];
  return inlineScriptHashes(html).filter((h) => !allowed.includes(h));
}

/** `original` 改寫成 `rewritten` 之後，把 CSP 裡每段 script 的舊 hash 換成改寫後的 hash。 */
export function refreshScriptHashes(original, rewritten) {
  const before = inlineScriptHashes(original);
  const after = inlineScriptHashes(rewritten);
  if (before.length !== after.length) throw new Error('rewrite changed the number of inline scripts');
  let out = rewritten;
  before.forEach((old, i) => { if (old !== after[i]) out = out.split(old).join(after[i]); });
  return out;
}
