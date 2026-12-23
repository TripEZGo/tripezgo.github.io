/* 精選旅程頁與作者頁的 HTML（稿 z-featured-site.html）。每個函式回字串；所有外來文字一律先過 esc。 */
import { icon } from './icons.js';
import { strings, LANGS, LANG_NAME, LANG_TAG } from './strings.js';
import { reportCategories } from './mail.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* 內容字（發佈者寫的）自帶語言：跟介面語言不同時標 lang，字形才對。 */
const hans = (c) => /hans|-cn|-sg/.test(c);
const sameLanguage = (ui, code) => {
  if (!code) return true;
  const c = String(code).toLowerCase(); const u = LANG_TAG[ui].toLowerCase();
  if (u.startsWith('zh') && c.startsWith('zh')) return hans(u) === hans(c);   // 簡繁字形不同，要標
  return c.startsWith(u.split('-')[0]);
};
const langAttr = (ui, code) => (sameLanguage(ui, code) ? '' : ` lang="${esc(code)}"`);

export const authorPath = (handle) => `/@${encodeURIComponent(handle)}`;
export const tripPath = (publisher, trip) => `${authorPath(publisher)}/${encodeURIComponent(trip)}`;

/* 網址只收 CloudKit 給的 https 資產位址 */
const safeURL = (url) => (typeof url === 'string' && /^https:\/\//.test(url) ? url : null);
const img = (url, cls) => (safeURL(url) ? `<img class="${cls}" src="${esc(url)}" alt="" loading="lazy" decoding="async">` : '');
const initial = (name) => [...String(name || '?')][0].toUpperCase();
export const avatar = (author, size = '') => `<span class="fx-av ${size}" aria-hidden="true">${safeURL(author.avatarURL) ? img(author.avatarURL, 'fx-av-img') : esc(initial(author.name))}</span>`;

/* ---- 頁首：站上共用的 .site-header ＋ 語言下拉（稿上是單一下拉） ---- */
export function headerHtml(ui, brand) {
  const t = strings[ui];
  const items = LANGS.filter((k) => k !== ui)
    .map((k) => `<button type="button" class="lang" data-action="lang" data-lang="${k}" lang="${LANG_TAG[k]}">${esc(LANG_NAME[k])}</button>`).join('');
  return `<header class="site-header"><div class="wrap">${brand}<nav class="site-nav" aria-label="${esc(t.langNav)}">`
    + `<details class="lang-menu" data-testid="fx-lang"><summary aria-label="${esc(t.langNav)}：${esc(LANG_NAME[ui])}">${esc(LANG_NAME[ui])}</summary><div class="lang-list">${items}</div></details>`
    + '</nav></div></header>';
}

/* ---- 三種狀態 ---- */
export function loadingHtml(ui, kind) {
  const t = strings[ui];
  const msg = `<p class="fx-muted fx-loading"><span class="fx-spin" aria-hidden="true"></span>${esc(kind === 'trip' ? t.loadTrip : t.loadAuthor)}</p>`;
  if (kind === 'trip') {
    /* 整頁骨架：跟 tripHeroHtml 同一組元素、同一組 class（封面、標題、作者列、天數、更新日期、CTA＋選單鈕＋QR、分頁列），
     * 文字用真的字串但透明（折行與寬度跟真頁一樣）。旅程沒有更新日期之類的少一塊時，骨架用最常見的那種（有）。 */
    const ghost = (cls, text) => `<span class="${cls} fx-sk-ghost">${esc(text)}</span>`;
    return `<section class="fx-hero" data-testid="fx-loading" role="status"><div class="fx-wrap"><span class="fa-sr">${esc(t.loadTrip)}</span>`
      + '<div class="fx-cover fx-sk"></div>'
      + '<h1 aria-hidden="true"><span class="fx-sk fh-bar" style="width:56%"></span></h1>'
      + '<div class="fx-by" aria-hidden="true"><span class="fx-av fx-sk">&nbsp;</span><span class="fx-sk fh-pl">&nbsp;</span></div>'
      + '<div class="fx-facts" aria-hidden="true"><span><span class="fx-sk fx-ic"></span><span class="fx-sk fh-pl">&nbsp;</span></span></div>'
      + '<p class="fx-stamp" aria-hidden="true"><span class="fx-sk fh-by">&nbsp;</span></p>'
      + `<div class="fx-acts" aria-hidden="true"><div class="fx-cta">${ghost('btn btn-primary fx-sk', t.cta)}<span class="fx-mw"><span class="fx-more fx-sk"></span></span></div>`
      + `<div class="fx-qr"><span class="fx-qr-box fx-sk"></span><p>${ghost('fx-sk', t.qr)}</p></div></div>`
      + `<div class="fx-seg" aria-hidden="true">${t.tabs.map((label) => `<button type="button" tabindex="-1" disabled class="fx-sk fx-sk-ghost">${esc(label)}</button>`).join('')}</div>`
      + '</div></section><div id="fx-body"><div class="fx-wrap"><div class="fx-sk" style="height:260px;margin-top:28px"></div></div></div>';
  }
  return `<div class="fx-wrap fx-apg" data-testid="fx-loading" role="status"><div class="fx-cover fx-sk"></div><div class="fx-prof"><div class="fx-av xl fx-sk"></div><div><div class="fx-sk" style="height:36px;width:60%"></div><div class="fx-sk" style="height:20px;width:36%;margin-top:12px"></div>${msg}</div></div></div>`;
}

/** kind：'down'（已下架，author 還在就有入口）、'noLang'（沒有這個語言的版本，同樣有作者入口）、'err'（讀取失敗＋重試）。 */
export function messageHtml(ui, kind, author) {
  const t = strings[ui];
  const err = kind === 'err';
  const act = err
    ? `<div class="fx-btnrow"><button type="button" class="btn btn-primary" data-action="retry">${icon('refresh', 's')}${esc(t.retry)}</button></div>`
    : author ? `<div class="fx-btnrow"><a class="btn btn-ghost" data-testid="fx-author-entry" href="${authorPath(author.handle)}"><span${langAttr(ui, author.languageCode)}>${esc(t.downAct(author.name))}</span></a></div>` : '';
  const testid = err ? 'fx-error' : kind === 'noLang' ? 'fx-nolang' : 'fx-down';
  const title = err ? t.errT : kind === 'noLang' ? t.noLang : t.down;
  return `<div class="fx-wrap"><div class="fx-msg" data-testid="${testid}" role="${err ? 'alert' : 'status'}">${icon(err ? 'warn' : 'eye', 'xl')}<h1>${esc(title)}</h1>${act}</div></div>`;
}

/* ---- ⋯ 選單 ---- */
export function menuHtml(ui, { open, reportOpen, mailtos }) {
  const t = strings[ui];
  const button = `<button type="button" class="fx-more" data-action="menu" aria-haspopup="menu" aria-expanded="${open}" aria-label="${esc(t.more)}" data-testid="fx-more">${icon('more')}</button>`;
  if (!open) return button;
  const sub = reportOpen
    ? `<div class="fx-rsub" role="group" aria-label="${esc(t.report)}">${reportCategories.map((c, i) => `<a role="menuitem" data-testid="fx-report-${c}" href="${esc(mailtos[c])}">${esc(t.reasons[i])}</a>`).join('')}</div>` : '';
  return `${button}<div class="fx-menu" role="menu" data-testid="fx-menu">`
    + `<button type="button" role="menuitem" data-action="copy" data-testid="fx-copy"><span>${esc(t.copyLink)}</span>${icon('link', 's')}</button>`
    + `<button type="button" role="menuitem" data-action="report" aria-haspopup="true" aria-expanded="${reportOpen}" data-testid="fx-report"><span>${esc(t.report)}</span>${icon(reportOpen ? 'down' : 'chev', 's')}</button>${sub}</div>`;
}

const qrBlock = (ui, qr) => (qr ? `<div class="fx-qr" data-testid="fx-qr"><span class="fx-qr-box" role="img" aria-label="QR Code">${qr}</span><p>${esc(strings[ui].qr)}</p></div>` : '');

/* ---- 旅程頁抬頭 ---- */
export function tripHeroHtml(ui, { live, trip, createHref, qr, tab, menu }) {
  const t = strings[ui];
  const { author } = live;
  const tabs = t.tabs.map((label, i) => `<button type="button" role="tab" data-action="tab" data-tab="${i}" aria-selected="${i === tab}"${i === tab ? ' class="on"' : ''}>${esc(label)}</button>`).join('');
  return `<section class="fx-hero"><div class="fx-wrap">`
    + `<div class="fx-cover">${img(live.coverURL, 'fx-cover-img')}</div>`
    + `<h1${langAttr(ui, live.languageCode)} data-testid="fx-title">${esc(trip.title)}</h1>`
    + `<a class="fx-by" data-testid="fx-author" href="${authorPath(author.handle)}" aria-label="${esc(t.by + author.name)}">${avatar(author)}<span${langAttr(ui, author.languageCode)}>${esc(author.name)}</span>${icon('chev', 'xs')}</a>`
    + `<div class="fx-facts"><span>${icon('clock', 's')}${esc(t.days(trip.dayCount))}</span></div>`
    + (trip.updated ? `<p class="fx-stamp">${esc(t.updated(trip.updated))}</p>` : '')
    + `<div class="fx-acts"><div class="fx-cta"><a class="btn btn-primary" data-testid="fx-create" href="${esc(createHref)}">${esc(t.cta)}</a><span class="fx-mw" data-slot="menu">${menu}</span></div>${qrBlock(ui, qr)}</div>`
    + `<div class="fx-seg" role="tablist">${tabs}</div></div></section>`;
}

/* ---- 三個分頁的內容 ---- */
export function overviewHtml(ui, trip, live) {
  const t = strings[ui];
  const a = langAttr(ui, live.languageCode);
  const note = trip.overview;
  const card = note ? `<section class="fx-card"><h2${a}>${esc(note.title)}</h2>${img(live.coverURL, 'fx-card-img')}`
    + note.paragraphs.map((p) => {
      if (p.style === 'image') {
        const url = live.imageURLs?.[p.image];
        if (typeof url !== 'string' || !url.startsWith('blob:')) return '';   // 本文裡沒有那張圖：不畫，也不留空框
        // 有寬高就用真的比例佔位；沒有就交給 CSS 的 4:3。圖還沒載入，框就已經是最終大小。
        const size = p.width && p.height ? ` width="${p.width}" height="${p.height}" style="aspect-ratio: ${p.width} / ${p.height}"` : '';
        return `<img class="fx-note-img" src="${esc(url)}" alt=""${size} loading="lazy" decoding="async">`;
      }
      return p.style === 'heading' || p.style === 'subheading' ? `<h3${a}>${esc(p.text)}</h3>` : `<p${a}>${esc(p.text)}</p>`;
    }).join('') + '</section>' : '';
  const unsch = trip.unscheduled.length
    ? `<section><h2>${esc(t.unsch)}<span class="fx-n">${trip.unscheduled.length}</span></h2><ul class="fx-un"${a}>${trip.unscheduled.map((u) => `<li>${esc(u.title)}</li>`).join('')}</ul></section>` : '';
  return `<div class="fx-wrap"><div class="fx-ov" data-testid="fx-overview">${card}${unsch}</div></div>`;
}

export function daysHtml(ui, trip, live) {
  const t = strings[ui];
  const a = langAttr(ui, live.languageCode);
  const days = trip.days.map((d) => `<section class="fx-day"><div class="fx-dh"><b>${esc(t.day(d.number))}</b>${d.place ? `<span${a}>${esc(d.place)}</span>` : ''}</div>`
    + d.allDay.map((e) => `<div class="fx-all"${a}>${icon('hotel', 's')}<span>${esc(e.title)}</span></div>`).join('')
    + d.items.map((e) => (e.type === 'leg'
      ? `<div class="fx-leg">${icon(t.modes[e.mode] ? e.mode : 'transit', 's')}<span>${t.modes[e.mode] ? `${esc(t.modes[e.mode])} ` : ''}${esc(t.dur(e.minutes))}</span></div>`
      : `<div class="fx-ev"><time>${esc(e.time)}</time><b${a}>${esc(e.title)}</b></div>`)).join('')
    + '</section>').join('');
  return `<div class="fx-wrap"><div class="fx-days" data-testid="fx-days">${days}</div></div>`;
}

export function mapHtml(ui, trip, live, day) {
  const t = strings[ui];
  const a = langAttr(ui, live.languageCode);
  const current = trip.days[day - 1] ?? trip.days[0];
  const seg = trip.days.map((d) => `<button type="button" data-action="day" data-day="${d.number}"${d.number === current?.number ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(t.day(d.number))}</button>`).join('');
  const list = (current?.pins ?? []).map((p) => `<li><span class="fx-no">${p.number}</span><div><time>${esc(p.time)}</time><b${a}>${esc(p.title)}</b></div></li>`).join('');
  return `<div class="fx-wrap" data-testid="fx-map-tab"><div class="fx-dseg" role="group">${seg}</div>`
    + `<div class="fx-map" id="fx-map" role="img" aria-label="${esc(t.mapLabel)}"${current?.pins?.length ? ' aria-busy="true"' : ' hidden'}></div><ul class="fx-list">${list}</ul></div>`;
}

/* ---- 作者頁 ---- */
export function authorPageHtml(ui, { author, trips }, { qr, countryName }) {
  const t = strings[ui];
  const al = langAttr(ui, author.languageCode);
  const links = author.links.map((l) => `<a class="btn btn-ghost" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}${icon('ext', 'xs')}</a>`).join('');
  const cards = trips.map((x) => {
    const place = [t.days(x.dayCount), ...x.countryCodes.map(countryName).filter(Boolean)].join(t.sep);
    return `<a class="fx-tp" data-testid="fx-trip-card" href="${tripPath(x.publisherHandle, x.tripHandle)}">`
      + `<div class="fx-tp-cv">${img(x.coverURL, 'fx-cover-img')}</div><div><h3${langAttr(ui, x.originalLanguage)}>${esc(x.title)}</h3><p class="fx-pl">${esc(place)}</p>`
      + `<span class="fx-tp-by">${avatar(author, 'sm')}<span${al}>${esc(author.name)}</span></span></div></a>`;
  }).join('');
  return `<div class="fx-apg"><div class="fx-wrap"><div class="fx-cover" data-testid="fx-author-cover">${img(author.coverURL, 'fx-cover-img')}</div>`
    + `<div class="fx-prof">${avatar(author, 'xl')}<div><h1${al} data-testid="fx-author-name">${esc(author.name)}</h1><p class="fx-handle">@${esc(author.handle)}</p>${author.bio ? `<p class="fx-bio"${al}>${esc(author.bio)}</p>` : ''}</div>${qrBlock(ui, qr)}`
    + (links ? `<div class="fx-links">${links}</div>` : '') + '</div>'
    + (trips.length ? `<section class="fx-trips"><h2>${esc(t.tripsH)}<span class="fx-n">${trips.length}</span></h2><div class="fx-grid">${cards}</div></section>` : '')
    + '</div></div>';
}
