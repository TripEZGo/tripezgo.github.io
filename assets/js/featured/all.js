/* /featured/：全部精選旅程。殼（featured/index.html）是靜態的，頁首、清單、頁尾都由這裡畫。
 *
 * 一次載入 /featured/index.json，只取這一站語言的版本（嚴格相等，沒有退路）。語言怎麼挑跟精選旅程頁一致：
 * 語言子網域一律用自己的語言；主站看選過的（localStorage tez.lang），再看瀏覽器。
 * 國家篩選由資料產生、單行可左右捲；搜尋比對標題；?country=JP&q=… 進網址，載入時照網址還原。 */
import { strings, pickLanguage, withLanguageInURL, LANG_TAG, LANG_NAME, LANG_SHORT, CONTENT_LANG } from './strings.js';
import { INDEX_URL, parseIndex, forLanguage, cardHtml, skeletonCardsHtml, countryNamer, countryCounts, filterEntries, readQuery, mergeQuery, armCoverFallback, tagEmbed } from './list.js';
import * as view from './view.js';
import { icon } from './icons.js';
import { brandHtml, footerHtml } from '/assets/js/chrome.js';

const CSS = '/assets/css/featured.css';
const esc = view.esc;
const reduced = (win) => win.matchMedia('(prefers-reduced-motion: reduce)').matches;

function loadStyles(href) {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = href;
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

export async function mount(options = {}) {
  const root = options.root ?? document.getElementById('featured-root');
  if (!root) return;
  const win = options.window ?? globalThis;
  const fetchImpl = options.fetchImpl ?? win.fetch.bind(win);
  const storage = (() => { try { return win.localStorage; } catch { return null; } })();
  const saved = (() => { try { return storage?.getItem('tez.lang'); } catch { return null; } })();
  // 語言子網域 → 合法的 ?lang= → 存過的選擇 → 瀏覽器（strings.js pickLanguage）
  const state = {
    ui: pickLanguage({ hostname: win.location.hostname, search: win.location.search, saved, browser: win.navigator.languages?.[0] ?? win.navigator.language }).ui,
    load: 'loading', entries: [], country: '', q: '',
  };
  const initial = new URLSearchParams(win.location.search);
  state.q = initial.get('q') ?? '';
  state.country = initial.get('country') ?? '';
  let serial = 0;

  win.document.documentElement.classList.add('fx-page');
  await loadStyles(CSS);

  const t = () => strings[state.ui];
  const main = () => root.querySelector('#main');
  const mine = () => forLanguage(state.entries, CONTENT_LANG[state.ui]);

  function chrome() {
    root.innerHTML = view.headerHtml(state.ui, brandHtml(state.ui)) + '<main id="main" class="fx-main"></main>'
      + `<footer class="site-footer">${footerHtml(state.ui)}</footer>`;
    win.document.documentElement.lang = LANG_TAG[state.ui];
    win.document.title = `${t().tripsH} — TripEZGo`;
    fitLanguageLabel();
  }

  /* 大字時語言選單的全名放不下（折行，或把頁首那一列撐出去）：只顯示短名稱（完整名稱還在 aria-label）。
   * 這裡看的是自己這個字有沒有折成兩行、頁首那一列有沒有被撐出去，不是系統數值。 */
  function fitLanguageLabel() {
    const summary = root.querySelector('.lang-menu > summary');
    const node = summary?.firstChild;
    const row = summary?.closest('.wrap');
    if (!node || node.nodeType !== 3) return;
    node.data = LANG_NAME[state.ui];
    const range = win.document.createRange();
    range.selectNodeContents(node);
    const wraps = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
    // 頁首那一列：標誌＋語言選單排不下，選單的右緣就會越過那一列的內容區（右邊的 padding）
    const overflows = !!row && summary.getBoundingClientRect().right > row.getBoundingClientRect().right - parseFloat(win.getComputedStyle(row).paddingRight) + 1;
    if (wraps || overflows) node.data = LANG_SHORT[state.ui];
  }

  /* ---- 畫面 ---- */
  const titleHtml = () => `<h1 class="fa-title" data-testid="fa-title">${esc(t().tripsH)}</h1>`;

  function skeletonView() {
    return `<div class="fx-wrap fa">${titleHtml()}<ul class="fa-grid" data-testid="fa-loading" aria-busy="true" aria-hidden="true">${skeletonCardsHtml(6)}</ul></div>`;
  }

  function chipsHtml(all) {
    const counts = countryCounts(all);
    const name = countryNamer(state.ui);
    const chip = (code, label) => `<button type="button" class="fa-chip${state.country === code ? ' on' : ''}" data-action="country" data-country="${esc(code)}" aria-pressed="${state.country === code}">${esc(label)}</button>`;
    return `<div class="fa-chips-wrap"><div class="fa-chips" data-testid="fa-chips">${chip('', t().all)}${counts.map((c) => chip(c.code, name(c.code) || c.code)).join('')}</div>`
      + `<button type="button" class="fa-more" data-action="chips-next" aria-label="${esc(t().next)}" data-testid="fa-chips-next" hidden>${icon('chev')}</button></div>`;
  }

  function gridHtml(shown) {
    const name = countryNamer(state.ui);
    return shown.map((e) => cardHtml(state.ui, e, name)).join('');
  }

  function listView() {
    const all = mine();
    if (!all.length) {
      return `<div class="fx-wrap fa">${titleHtml()}<div class="fa-empty" data-testid="fa-empty" role="status"><h2>${esc(t().empty)}</h2></div></div>`;
    }
    const countries = countryCounts(all).map((c) => c.code);
    if (!countries.includes(state.country)) state.country = '';
    const shown = filterEntries(all, state);
    const filtering = !!state.country || !!state.q.trim();
    return `<div class="fx-wrap fa">${titleHtml()}<div class="fa-bar">${chipsHtml(all)}`
      + `<label class="fa-search"><span class="fa-sr">${esc(t().search)}</span><input type="search" data-testid="fa-search" data-action="search" placeholder="${esc(t().search)}" value="${esc(state.q)}" autocomplete="off" enterkeyhint="search"></label></div>`
      + `<p class="fa-count" data-testid="fa-count" role="status" aria-live="polite">${filtering ? esc(t().results(shown.length)) : ''}</p>`
      + `<div data-slot="results">${resultsHtml(shown)}</div></div>`;
  }
  function resultsHtml(shown) {
    return shown.length
      ? `<ul class="fa-grid" data-testid="fa-grid">${gridHtml(shown)}</ul>`
      : `<div class="fa-empty" data-testid="fa-nomatch"><h2>${esc(t().noMatch)}</h2><div class="fx-btnrow"><button type="button" class="btn btn-ghost" data-action="clear" data-testid="fa-clear">${esc(t().clear)}</button></div></div>`;
  }

  function render() {
    chrome();
    const body = main();
    if (state.load === 'loading') body.innerHTML = skeletonView();
    else if (state.load === 'failed') body.innerHTML = view.messageHtml(state.ui, 'err');
    else { body.innerHTML = listView(); syncURL(); }
    armCoverFallback(body);
    tagEmbed(body);
    watchChips();
  }

  function syncURL() {
    const next = mergeQuery(win.location.search, state);
    if (next !== win.location.search) win.history.replaceState(null, '', win.location.pathname + next + win.location.hash);
  }

  /* 只更新結果區與計數（打字搜尋時不重畫整頁，輸入框才不會掉焦點） */
  function refreshResults() {
    const all = mine();
    const shown = filterEntries(all, state);
    const filtering = !!state.country || !!state.q.trim();
    root.querySelector('[data-slot="results"]').innerHTML = resultsHtml(shown);
    root.querySelector('[data-testid="fa-count"]').textContent = filtering ? t().results(shown.length) : '';
    root.querySelectorAll('.fa-chip').forEach((b) => { const on = b.dataset.country === state.country; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    syncURL();
    armCoverFallback(root.querySelector('[data-slot="results"]'));
    tagEmbed(root.querySelector('[data-slot="results"]'));
  }

  /* 國家列超出時，右端出現玻璃箭頭鈕；捲到底就收起 */
  function watchChips() {
    const row = root.querySelector('.fa-chips');
    const more = root.querySelector('.fa-more');
    if (!row || !more) return;
    const update = () => { more.hidden = !(row.scrollWidth > row.clientWidth + 1 && row.scrollLeft + row.clientWidth < row.scrollWidth - 1); };
    row.addEventListener('scroll', update, { passive: true });
    update();
    win.requestAnimationFrame?.(update);
  }

  async function open() {
    const token = ++serial;
    state.load = 'loading';
    render();
    try {
      const response = await fetchImpl(INDEX_URL);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const entries = parseIndex(await response.json());
      if (token !== serial) return;
      state.entries = entries;
      const countries = countryCounts(forLanguage(entries, CONTENT_LANG[state.ui])).map((c) => c.code);
      state.country = readQuery(`?country=${encodeURIComponent(state.country)}`, countries).country;
      state.load = 'ready';
    } catch { if (token !== serial) return; state.load = 'failed'; }
    render();
  }

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'country') { state.country = target.dataset.country; refreshResults(); }
    else if (action === 'clear') { state.country = ''; state.q = ''; const input = root.querySelector('[data-action="search"]'); if (input) { input.value = ''; input.focus(); } refreshResults(); }
    else if (action === 'chips-next') { const row = root.querySelector('.fa-chips'); row.scrollBy({ left: row.clientWidth * 0.8, behavior: reduced(win) ? 'auto' : 'smooth' }); }
    else if (action === 'retry') open();
    else if (action === 'lang') {
      state.ui = target.dataset.lang; state.country = '';
      { const next = withLanguageInURL(win.location.search, state.ui); if (next !== win.location.search) win.history.replaceState(null, '', win.location.pathname + next + win.location.hash); }
      try { storage?.setItem('tez.lang', state.ui); } catch { /* 私密瀏覽 */ }
      state.load === 'ready' ? render() : open();
    }
  });
  root.addEventListener('input', (event) => {
    if (event.target.dataset?.action !== 'search') return;
    state.q = event.target.value;
    refreshResults();
  });
  win.addEventListener('resize', () => { fitLanguageLabel(); root.querySelector('.fa-chips')?.dispatchEvent(new Event('scroll')); });

  await open();
}

if (!globalThis.__featuredAllManual) mount();
