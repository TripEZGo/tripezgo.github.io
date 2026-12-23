/* 精選旅程「清單」（官網 repo 的 /featured/index.json，後台每次核准／下架後寫）：首頁的「精選旅程」區與 /featured/ 共用。
 *
 * 一列＝一趟的一個語言版本。語言就是這一站的語言，嚴格相等、沒有退路（沒有 zh-Hant 就不拿 zh-Hant-HK 湊）。
 * 這支只有純函式與 HTML 字串；抓資料、換骨架、箭頭各在 home.js、all.js。
 * 卡片照抄作者頁的 .fx-tp（view.js authorPageHtml），樣式在 assets/css/featured-card.css。 */
import { strings, LANG_TAG } from './strings.js';
import { esc, avatar } from './view.js';

export const INDEX_URL = '/featured/index.json';
/** 骨架的卡數＝首頁最多放的卡數（同尺寸同數量，換成真卡時版面不動） */
export const HOME_COUNT = 5;

/** 版本 1 的清單 → entries；格式不對就丟錯（讀取失敗的畫面），不要悄悄當成空清單。 */
export function parseIndex(json) {
  if (!json || json.version !== 1 || !Array.isArray(json.entries)) throw new Error('featured index: unexpected format');
  return json.entries.filter((e) => e && typeof e.publisher === 'string' && typeof e.trip === 'string' && typeof e.language === 'string'
    && typeof e.title === 'string' && typeof e.liveAt === 'string');
}

const key = (e) => `${e.publisher}/${e.trip}/${e.language}`;
/** liveAt 由新到舊；同時間用 publisher/trip/language 字串排（跟後台寫清單的排序一樣）。 */
export const byNewest = (a, b) => (a.liveAt < b.liveAt ? 1 : a.liveAt > b.liveAt ? -1 : key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

export const forLanguage = (entries, code) => entries.filter((e) => e.language === code).sort(byNewest);
export const newest = (entries, n = HOME_COUNT) => entries.slice(0, n);

/** 封面縮圖：cover.jpg → cover-600.jpg（部署時產；沒有就由 img 的 error 退回原圖）。 */
export const thumbPath = (cover) => cover.replace(/cover\.jpg$/, 'cover-600.jpg');
const safeCover = (cover) => (typeof cover === 'string' && (/^\/(?!\/)/.test(cover) || /^https:\/\//.test(cover)) ? cover : '');

/** 封面圖載入失敗 → 退回原圖（只退一次）；原圖也失敗就把 <img> 隱藏，留住底色框（不露破圖示與 alt）。
 *  error 事件不冒泡，所以用 capture 掛在容器上。 */
export function armCoverFallback(root) {
  root.addEventListener('error', (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('fx-cover-img')) return;
    if (img.dataset.fallback && !img.dataset.fellBack) { img.dataset.fellBack = '1'; img.src = img.dataset.fallback; return; }
    img.hidden = true;
  }, true);
}

/** 連到單趟頁；?lang= 帶目前的介面語言，單趟頁才會跟著來源頁的語言（語言子網域本來就以網域為準）。 */
export const tripHref = (e, ui) => `/@${encodeURIComponent(e.publisher)}/${encodeURIComponent(e.trip)}/${ui ? `?lang=${ui}` : ''}`;

export function countryNamer(ui) {
  let names = null;
  try { names = new Intl.DisplayNames([LANG_TAG[ui]], { type: 'region' }); } catch { /* 沒有 Intl.DisplayNames 就只剩天數 */ }
  return (code) => { try { return names?.of(code) ?? ''; } catch { return ''; } };
}

/** 一張卡（作者頁 .fx-tp 的複本）；外面包 <li>。 */
export function cardHtml(ui, e, countryName) {
  const t = strings[ui];
  const place = [t.days(e.dayCount), ...(e.countries ?? []).map(countryName).filter(Boolean)].join(t.sep);
  const cover = safeCover(e.cover);
  const image = cover ? `<img class="fx-cover-img" src="${esc(thumbPath(cover))}" data-fallback="${esc(cover)}" alt="" loading="lazy" decoding="async">` : '';
  const author = e.author ?? { name: '', avatar: '' };
  return `<li class="fh-item"><a class="fx-tp" data-testid="fx-trip-card" href="${esc(tripHref(e, ui))}">`
    + `<div class="fx-tp-cv">${image}</div><div><h3>${esc(e.title)}</h3><p class="fx-pl">${esc(place)}</p>`
    + `<span class="fx-tp-by">${avatar({ name: author.name, avatarURL: author.avatar }, 'sm')}<span>${esc(author.name)}</span></span></div></a></li>`;
}

/** 一張骨架卡：跟 cardHtml 同一組元素、同一組尺寸規則（標題區固定 --tp-lines 行、地點一行、作者一行）。 */
export function skeletonCardHtml() {
  return '<li class="fh-item" aria-hidden="true"><div class="fx-tp"><div class="fx-tp-cv fx-sk"></div><div>'
    + '<h3 class="fh-skt"><span class="fx-sk fh-bar"></span><span class="fx-sk fh-bar"></span><span class="fx-sk fh-bar"></span></h3>'
    + '<p class="fx-pl"><span class="fx-sk fh-pl">&nbsp;</span></p>'
    + '<span class="fx-tp-by"><span class="fx-av sm fx-sk"></span><span class="fx-sk fh-by">&nbsp;</span></span></div></div></li>';
}
export const skeletonCardsHtml = (n = HOME_COUNT) => skeletonCardHtml().repeat(n);

/** 國家篩選：全部之外，各國依筆數多到少（同筆數用代碼排）；多國行程算進每一國。 */
export function countryCounts(entries) {
  const counts = new Map();
  for (const e of entries) for (const c of new Set(e.countries ?? [])) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([code, count]) => ({ code, count }));
}

/** country：'' 代表全部。q：標題比對，不分大小寫。 */
export function filterEntries(entries, { country = '', q = '' } = {}) {
  const needle = q.trim().toLocaleLowerCase();
  return entries.filter((e) => (!country || (e.countries ?? []).includes(country)) && (!needle || e.title.toLocaleLowerCase().includes(needle)));
}

/** 網址 ?country=JP&q=… → { country, q }；國家不在資料裡就當作全部。 */
export function readQuery(search, countries) {
  const params = new URLSearchParams(search);
  const country = params.get('country') ?? '';
  return { country: countries.includes(country) ? country : '', q: params.get('q') ?? '' };
}
export function writeQuery({ country, q }) {
  const params = new URLSearchParams();
  if (country) params.set('country', country);
  if (q.trim()) params.set('q', q);
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** ?mode=embed（App 裡的 WebView）：首頁母版的 embed 腳本只在載入時與點擊時補同站連結，之後才畫出來的卡片自己補，跟它一樣的規則。 */
export function tagEmbed(root) {
  if (!document.documentElement.classList.contains('embed')) return;
  root.querySelectorAll('a[href]').forEach((a) => {
    const raw = a.getAttribute('href');
    if (!raw || raw.startsWith('#')) return;
    let url; try { url = new URL(raw, location.href); } catch { return; }
    if (url.origin !== location.origin || url.searchParams.get('mode') === 'embed') return;
    url.searchParams.set('mode', 'embed');
    a.setAttribute('href', url.pathname + url.search + url.hash);
  });
}

/** 現在的網址參數：country、q 換成目前的值（放最前面，照原本的順序），其餘（?lang=、?mode=embed）原封不動接在後面。 */
export function mergeQuery(search, { country, q }) {
  const rest = new URLSearchParams(search);
  rest.delete('country'); rest.delete('q');
  const params = new URLSearchParams();
  if (country) params.set('country', country);
  if (q.trim()) params.set('q', q);
  for (const [key, value] of rest) params.append(key, value);
  const text = params.toString();
  return text ? `?${text}` : '';
}
