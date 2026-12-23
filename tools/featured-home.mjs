/* 精選旅程：首頁區塊與 /featured/ 頁的部署時處理（票 10）。tools/stage-pages.mjs 在語言站改寫之後呼叫。
 *
 *   1. 首頁「精選旅程」區（#featured-home）：讀 featured/index.json，這一站語言（router 用 en）一筆都沒有——
 *      或清單不見、壞掉——就把整區連同 preload、featured-card.css、home.js 從首頁 HTML 拿掉。
 *      「不准先出骨架再消失」：放不放是部署時決定，不是頁面載入後才決定。
 *      書籤（左側章節導覽，assets/js/redesign/nav.js）本來就只列 HTML 裡有的區塊，區塊不在，書籤也就不在。
 *   2. /featured/index.html（全部精選旅程頁）：換成這一站的 lang、title、canonical。
 *   3. sitemap：各語言站列一筆 /featured/（不列 ?country=、?q= 的組合）；router 的 sitemap 是索引，不動。
 *
 * 語言嚴格相等、沒有退路：香港站只看 zh-Hant-HK，不拿 zh-Hant 湊。 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { strings, CONTENT_LANG } from '../assets/js/featured/strings.js';

const toPath = (root) => (typeof root === 'string' ? root : root.pathname);
const join = (root, name) => toPath(root).replace(/\/?$/, '/') + name;

/** DEPLOY_LANG → 介面語言（strings.js 的鍵）。router 是英文頁；沒指定語言（legacy）就是根目錄那份繁中。 */
const UI = { router: 'en', legacy: 'zh', 'zh-tw': 'zh', 'zh-hk': 'zh-hk', 'zh-cn': 'zh-cn', en: 'en', ja: 'ja', ko: 'ko' };
const HTML_LANG = { router: 'en', legacy: 'zh-Hant-TW', 'zh-tw': 'zh-Hant-TW', 'zh-hk': 'zh-Hant-HK', 'zh-cn': 'zh-Hans', en: 'en', ja: 'ja', ko: 'ko' };

export const siteLanguageCode = (lang) => CONTENT_LANG[UI[lang] ?? 'en'];

function readEntries(root) {
  try {
    const json = JSON.parse(readFileSync(join(root, 'featured/index.json'), 'utf8'));
    return json?.version === 1 && Array.isArray(json.entries) ? json.entries : [];
  } catch { return []; }
}

const SECTION = /(?:[ \t]*<!-- 精選旅程（票 10）[\s\S]*?-->\n)?[ \t]*<section class="section fh" id="featured-home"[\s\S]*?<\/section>\n*/;
const HEAD_LINES = [
  /<link rel="preload" as="fetch" href="\/featured\/index\.json" crossorigin>\n/,
  /<link rel="stylesheet" href="\/assets\/css\/featured-card\.css[^"]*">\n/,
  /<script type="module" src="\/assets\/js\/featured\/home\.js[^"]*"><\/script>\n/,
];

export function stripHome(html) {
  let out = html.replace(SECTION, '');
  for (const re of HEAD_LINES) out = out.replace(re, '');
  return out;
}

export function stageFeaturedHome(root, lang = 'legacy') {
  const code = siteLanguageCode(lang);
  const has = readEntries(root).some((e) => e.language === code);
  const home = join(root, 'index.html');
  if (!has && existsSync(home)) writeFileSync(home, stripHome(readFileSync(home, 'utf8')));

  // /featured/ 頁：這一站的語言、標題、canonical
  const page = join(root, 'featured/index.html');
  if (existsSync(page)) {
    let html = readFileSync(page, 'utf8');
    html = html.replace(/<html lang="[^"]*">/, `<html lang="${HTML_LANG[lang] ?? 'en'}">`);
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${strings[UI[lang] ?? 'en'].tripsH} — TripEZGo</title>`);
    if (!['router', 'legacy'].includes(lang)) html = html.replaceAll('https://tripezgo.com/featured/', `https://${lang}.tripezgo.com/featured/`);
    writeFileSync(page, html);
  }

  // sitemap：各語言站列一筆；router 的是索引
  const sitemap = join(root, 'sitemap.xml');
  if (!['router', 'legacy'].includes(lang) && existsSync(sitemap)) {
    const xml = readFileSync(sitemap, 'utf8');
    if (!xml.includes(`https://${lang}.tripezgo.com/featured/`)) {
      writeFileSync(sitemap, xml.replace('</urlset>', `  <url>\n    <loc>https://${lang}.tripezgo.com/featured/</loc>\n    <changefreq>daily</changefreq>\n    <priority>0.6</priority>\n  </url>\n</urlset>`));
    }
  }
}
