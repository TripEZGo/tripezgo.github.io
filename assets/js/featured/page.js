/* 精選旅程頁與作者頁的入口：後台產生的靜態殼（GitHubPages.js）載入這支。
 *
 * 網址 `/@<發佈者>/<旅程>` 畫旅程頁、`/@<發佈者>` 畫作者頁；資料層是同資料夾的 reader／cloudkit。
 * 殼裡只有 <div id="featured-root">，頁首、內容、頁尾都由這裡畫（樣式 assets/css/featured.css）。
 * 測試要自己接替身時，先設 globalThis.__featuredManualMount，再 import 這支、自己呼叫 mount({ CloudKit, config, … })。 */
import { featuredConfig } from './config.js';
import { createCloudKitSource } from './cloudkit.js';
import { createFeaturedReader } from './reader.js';
import { reportMailto, reportCategories } from './mail.js';
import { strings, pickLanguage, withLanguageInURL, LANG_TAG, CONTENT_LANG } from './strings.js';
import { buildTrip } from './content.js';
import { createMapKitLoader, createMapController } from './map.js';
import { qrSvg as defaultQrSvg } from './qr.js';
import * as view from './view.js';
import { brandHtml, footerHtml } from '/assets/js/chrome.js';

const CSS = '/assets/css/featured.css';
/* 「建立這個旅程」走跳轉頁 /open/（它在 www、頁面在裸網域，換網域才觸發 Universal Link；沒裝 App 的人在那裡存剪貼簿再去 App Store） */
const OPEN_ORIGIN = 'https://www.tripezgo.com';

export function parseRoute(pathname) {
  const m = /^\/@([^/]+)(?:\/([^/]+))?\/?$/.exec(pathname);
  if (!m) return null;
  try { return { publisher: decodeURIComponent(m[1]), trip: m[2] ? decodeURIComponent(m[2]) : null }; } catch { return null; }
}

function loadStyles(href) {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = href;
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

function loadCloudKit(src) {
  return new Promise((resolve, reject) => {
    if (globalThis.CloudKit) return resolve(globalThis.CloudKit);
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => (globalThis.CloudKit ? resolve(globalThis.CloudKit) : reject(new Error('CloudKit missing')));
    el.onerror = () => reject(new Error('CloudKit script'));
    document.head.appendChild(el);
  });
}

export async function mount(options = {}) {
  const root = options.root ?? document.getElementById('featured-root');
  if (!root) return;
  const config = { ...featuredConfig, ...options.config };
  const win = options.window ?? globalThis;
  const route = parseRoute(win.location.pathname);
  const qrSvg = options.qrSvg === undefined ? defaultQrSvg : options.qrSvg;
  const storage = (() => { try { return win.localStorage; } catch { return null; } })();

  // 介面語言：語言子網域 → 合法的 ?lang=（首頁、/featured/ 的連結帶來的）→ 主站頁面上選過的（localStorage，跟 /open/ 同一把 tez.lang）→ 瀏覽器（strings.js pickLanguage）。
  const saved = (() => { try { return storage?.getItem('tez.lang'); } catch { return null; } })();
  const picked = pickLanguage({ hostname: win.location.hostname, search: win.location.search, saved, browser: win.navigator.languages?.[0] ?? win.navigator.language });
  const state = {
    ui: picked.ui,
    explicit: picked.explicit,
    tab: 0, day: 1, country: '', menu: false, report: false, data: null, trip: null, kind: route?.trip ? 'trip' : 'author',
  };
  const loadMapKit = options.loadMapKit ?? createMapKitLoader({ ui: () => state.ui, location: win.location });
  const maps = createMapController({ loadMapKit });
  let serial = 0;
  let toastTimer = 0;

  document.documentElement.classList.add('fx-page');
  await loadStyles(CSS);

  const pageURL = () => `${win.location.origin}${win.location.pathname}`;
  /* 預覽用「現在」的 UTC 年份（讀不到建立時間 ＝ 還沒上線）。 */
  const nowYear = () => new Date().getUTCFullYear();
  const countryName = (code) => {
    try { return new Intl.DisplayNames([LANG_TAG[state.ui]], { type: 'region' }).of(code) ?? ''; } catch { return ''; }
  };

  /* ---- 外框：頁首、<main>、頁尾 ---- */
  function chrome() {
    root.innerHTML = view.headerHtml(state.ui, brandHtml(state.ui)) + '<main id="main" class="fx-main"></main>'
      + `<footer class="site-footer">${footerHtml(state.ui)}</footer>`;
    win.document.documentElement.lang = LANG_TAG[state.ui];
  }
  const main = () => root.querySelector('#main');

  function renderStatic(html) { maps.destroy(); main().innerHTML = html; }

  /* ---- 旅程頁 ---- */
  function tripHtml() {
    const { data, trip } = state;
    const href = `/open/#${encodeURIComponent(`${OPEN_ORIGIN}/@${encodeURIComponent(data.publisherHandle)}/${encodeURIComponent(data.tripHandle)}`)}`;
    return view.tripHeroHtml(state.ui, {
      live: data, trip, createHref: href, qr: qrSvg ? qrSvg(pageURL()) : null, tab: state.tab, menu: menuHtml(), countryName,
    }) + '<div id="fx-body"></div>'
      + view.copyrightHtml(state.ui, { kind: 'trip', author: data.author, year: data.copyrightYear ?? nowYear(), tripHandle: data.tripHandle, language: data.languageCode, pageURL: pageURL() });
  }
  function menuHtml() {
    const mailtos = {};
    if (state.menu && state.data?.state === 'live') {
      for (const category of reportCategories) {
        mailtos[category] = reportMailto({ publisher: state.data.publisherHandle, trip: state.data.tripHandle, category, language: state.data.languageCode, pageURL: pageURL() });
      }
    }
    return view.menuHtml(state.ui, { open: state.menu, reportOpen: state.report, mailtos });
  }
  function renderMenu() { const slot = root.querySelector('[data-slot="menu"]'); if (slot) slot.innerHTML = menuHtml(); }
  function renderBody() {
    const body = root.querySelector('#fx-body');
    if (!body || !state.trip) return;
    root.querySelectorAll('[data-action="tab"]').forEach((b) => {
      const on = Number(b.dataset.tab) === state.tab;
      b.setAttribute('aria-selected', String(on)); b.classList.toggle('on', on);
    });
    maps.destroy();
    const { ui, trip, data } = state;
    if (state.tab === 0) body.innerHTML = view.overviewHtml(ui, trip, data);
    else if (state.tab === 1) body.innerHTML = view.daysHtml(ui, trip, data);
    else {
      body.innerHTML = view.mapHtml(ui, trip, data, state.day);
      const el = body.querySelector('#fx-map');
      maps.show(el, trip.days[state.day - 1]?.pins ?? []);
    }
  }

  /* ---- 描述的收合：量行數，12 行以內整段顯示、沒有按鈕；超過 12 行才收成 10 行並出現「閱讀更多」。沒有刪節號、沒有淡出 ----
   * 切點不落在「一個字」中間：網址、英文單字（連續的 ASCII 字元）如果被折成兩行以上、切點落在它中間，就收在那個字之前的行尾
   * （那個字從第一行就開始的話，整個字留在可見範圍內）。露出的最後一行如果是空行，往上收到有字的那一行（最多收到第一行）。
   * 展開後按鈕變「收合」。寬度變了（轉向、縮放）重量。 */
  const DESC_FULL_LINES = 12;
  const DESC_CUT_LINES = 10;
  function fitDescription(el) {
    const text = el.querySelector('.fx-desc-t');
    const button = el.querySelector('.fx-desc-more');
    const open = el.dataset.open === '1';
    el.classList.remove('is-cut'); el.style.removeProperty('--fx-desc-n');
    const lineHeight = parseFloat(win.getComputedStyle(text).lineHeight);
    const total = Math.round(text.scrollHeight / lineHeight);
    if (!(lineHeight > 0) || total <= DESC_FULL_LINES) { button.hidden = true; button.textContent = ''; return; }
    const top = text.getBoundingClientRect().top;
    const lineOf = (rect) => Math.floor((rect.top + rect.height / 2 - top) / lineHeight);
    const doc = win.document;
    // 每個「字」（連續 ASCII 非空白）佔的行範圍；只有折成兩行以上的才可能被切點切開
    const words = [];
    const walker = doc.createTreeWalker(text, 4 /* NodeFilter.SHOW_TEXT */);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const m of node.data.matchAll(/[\x21-\x7e]+/g)) {
        const range = doc.createRange(); range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
        const rows = [...range.getClientRects()].filter((r) => r.width > 0).map(lineOf);
        if (rows.length > 1) words.push([Math.min(...rows), Math.max(...rows)]);
      }
    }
    let keep = DESC_CUT_LINES;
    for (let pass = 0; pass < words.length + 1; pass += 1) {
      const split = words.find(([first, last]) => first <= keep - 1 && keep - 1 < last);
      if (!split) break;
      keep = split[0] > 0 ? split[0] : split[1] + 1;
    }
    const range = doc.createRange(); range.selectNodeContents(text);
    const used = new Set();
    for (const r of range.getClientRects()) if (r.width > 0) used.add(lineOf(r));
    while (keep > 1 && !used.has(keep - 1)) keep -= 1;
    if (keep >= total) { button.hidden = true; button.textContent = ''; return; }
    el.style.setProperty('--fx-desc-n', String(keep));
    el.classList.toggle('is-cut', !open);
    button.hidden = false;
    button.textContent = open ? el.dataset.less : el.dataset.more;
    button.setAttribute('aria-expanded', String(open));
  }
  function fitDescriptions() { root.querySelectorAll('.fx-desc[data-testid="fx-desc"]').forEach(fitDescription); }
  win.document.fonts?.ready?.then(() => fitDescriptions());
  let resizeWidth = win.innerWidth;
  win.addEventListener('resize', () => { if (win.innerWidth !== resizeWidth) { resizeWidth = win.innerWidth; fitDescriptions(); } });

  /* ---- 讀資料 → 畫 ---- */
  async function open() {
    const mine = ++serial;
    state.country = ''; state.menu = false; state.report = false; state.tab = 0; state.day = 1; state.data = null; state.trip = null;
    chrome();
    renderStatic(view.loadingHtml(state.ui, state.kind));
    let result;
    if (!route) result = state.kind === 'trip' ? { state: 'takenDown', author: null } : { state: 'notFound' };
    else {
      try {
        const CloudKit = options.CloudKit ?? (config.apiToken ? await loadCloudKit(config.cloudKitScript) : undefined);
        const reader = createFeaturedReader({ source: createCloudKitSource({ CloudKit, config, fetchImpl: options.fetchImpl }) });
        result = route.trip ? await reader.featuredTrip(route.publisher, route.trip, CONTENT_LANG[state.ui]) : await reader.publisherPage(route.publisher, CONTENT_LANG[state.ui]);
      } catch { result = { state: 'failed' }; }
    }
    if (mine !== serial) return;
    state.data = result;
    if (result.state === 'live') {
      // 本文裡的圖：位元組 → blob: 網址（CSP img-src 有 blob:）。換頁前的舊網址放掉，免得一直佔記憶體。
      for (const url of Object.values(state.imageURLs ?? {})) URL.revokeObjectURL(url);
      state.imageURLs = Object.fromEntries(Object.entries(result.images ?? {}).map(([id, bytes]) => [id, URL.createObjectURL(new Blob([bytes]))]));
      result.imageURLs = state.imageURLs;
      state.trip = buildTrip(result.content);
      main().innerHTML = tripHtml();
      renderBody();
      fitDescriptions();
    } else if (result.state === 'page') {
      renderStatic(view.authorPageHtml(state.ui, result, { qr: qrSvg ? qrSvg(pageURL()) : null, countryName, year: result.copyrightYear ?? nowYear(), pageURL: pageURL() }));
      fitDescriptions();
    } else if (result.state === 'failed') {
      renderStatic(view.messageHtml(state.ui, 'err'));
    } else if (result.state === 'unavailableInLanguage') {
      renderStatic(view.messageHtml(state.ui, 'noLang', result.author));
    } else {
      renderStatic(view.messageHtml(state.ui, 'down', result.author));
    }
  }

  function toast(text) {
    root.querySelector('.fx-toast')?.remove();
    const el = win.document.createElement('div');
    el.className = 'fx-toast'; el.setAttribute('role', 'status'); el.dataset.testid = 'fx-toast';
    el.textContent = text;
    root.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 2400);
  }

  root.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) {
      if (state.menu && !event.target.closest('.fx-mw')) { state.menu = false; state.report = false; renderMenu(); }
      return;
    }
    const action = target.dataset.action;
    if (action === 'tab') { state.tab = Number(target.dataset.tab); renderBody(); }
    else if (action === 'day') { state.day = Number(target.dataset.day); renderBody(); }
    else if (action === 'desc') { const el = target.closest('.fx-desc'); el.dataset.open = el.dataset.open === '1' ? '0' : '1'; fitDescription(el); }
    else if (action === 'country') {
      state.country = target.dataset.country;
      const section = root.querySelector('.fx-trips');
      if (section && state.data?.state === 'page') {
        section.outerHTML = view.authorTripsHtml(state.ui, state.data, { countryName, country: state.country });
        [...root.querySelectorAll('[data-action="country"]')].find((b) => b.dataset.country === state.country)?.focus();
      }
    }
    else if (action === 'menu') { state.menu = !state.menu; state.report = false; renderMenu(); }
    else if (action === 'report') { state.report = !state.report; renderMenu(); }
    else if (action === 'copy') {
      try { await win.navigator.clipboard.writeText(win.location.href); toast(strings[state.ui].copied); } catch { /* 瀏覽器不讓寫就什麼都不說 */ }
      state.menu = false; state.report = false; renderMenu();
    } else if (action === 'retry') open();
    else if (action === 'lang') {
      state.ui = target.dataset.lang; state.explicit = true;
      { const next = withLanguageInURL(win.location.search, state.ui); if (next !== win.location.search) win.history.replaceState(null, '', win.location.pathname + next + win.location.hash); }
      try { storage?.setItem('tez.lang', state.ui); } catch { /* 私密瀏覽 */ }
      open();
    }
  });
  win.document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.menu) { state.menu = false; state.report = false; renderMenu(); root.querySelector('[data-action="menu"]')?.focus(); }
  });

  await open();
}

if (!globalThis.__featuredManualMount) mount();
