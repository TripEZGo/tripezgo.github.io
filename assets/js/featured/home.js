/* 首頁「精選旅程」區（#featured-home）：HTML 裡已經有骨架（標題、查看全部、箭頭、5 張同尺寸的骨架卡），
 * 這支抓 /featured/index.json（<head> 的 preload 先載），只取這一站語言最新的 5 筆，把骨架換成卡片。
 *
 * 換成真卡時高度與捲動位置都不動：骨架與真卡共用同一組尺寸規則（featured-card.css／home.css 的 --tp-lines）。
 * 讀取失敗：骨架留著，同一個位置疊上「讀取失敗＋重試」，整區高度不變。
 * 這一區是部署時（tools/featured-home.mjs）才決定放不放進 HTML：這一站語言沒有任何一筆就整個不在。 */
import { strings, uiLanguage, CONTENT_LANG } from './strings.js';
import { INDEX_URL, parseIndex, forLanguage, newest, cardHtml, countryNamer, armCoverFallback, tagEmbed } from './list.js';
import { esc } from './view.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function mountHome(section = document.getElementById('featured-home'), { fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
  if (!section) return;
  const list = section.querySelector('[data-featured-list]');
  const scroller = section.querySelector('.fh-scroll');
  const prev = section.querySelector('[data-dir="-1"]');
  const next = section.querySelector('[data-dir="1"]');
  const ui = uiLanguage(document.documentElement.lang);
  const t = strings[ui];
  armCoverFallback(list);

  /* 骨架的標題行數是部署時的估值；資料到了以後換成真卡量到的最高標題高度，這 5 張的卡片高度就是最高那張，
   * 同一排都不到三行就不留三行的空白。寬度改變（轉向、縮放）會重量。量的是自己這幾個 h3，不是系統數值。 */
  function alignTitles() {
    section.style.removeProperty('--tp-h');
    const titles = [...list.querySelectorAll('.fx-tp h3')];
    if (!titles.length) return;
    section.style.setProperty('--tp-h', `${Math.max(...titles.map((h) => h.getBoundingClientRect().height))}px`);
  }

  /* 箭頭：超出才出現、到頭那一邊停用（這裡量的是自己的捲動容器，不是系統數值） */
  function update() {
    const overflow = scroller.scrollWidth > scroller.clientWidth + 1;
    section.classList.toggle('fh--flat', !overflow);
    prev.disabled = !overflow || scroller.scrollLeft <= 1;
    next.disabled = !overflow || scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 1;
  }
  const page = (dir) => scroller.scrollBy({ left: dir * scroller.clientWidth * 0.9, behavior: reduced() ? 'auto' : 'smooth' });
  prev.addEventListener('click', () => page(-1));
  next.addEventListener('click', () => page(1));
  scroller.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', () => { if (section.classList.contains('fh--ready')) alignTitles(); update(); });

  function showError() {
    section.querySelector('.fh-err')?.remove();
    const box = document.createElement('div');
    box.className = 'fh-err'; box.setAttribute('role', 'alert');
    box.innerHTML = `<p>${esc(t.errT)}</p><button type="button" class="btn btn-primary" data-testid="fh-retry">${esc(t.retry)}</button>`;
    scroller.append(box);
    box.querySelector('button').addEventListener('click', () => { box.remove(); load(); });
    section.classList.add('fh--flat');
    prev.disabled = next.disabled = true;
  }

  async function load() {
    list.setAttribute('aria-busy', 'true');
    let entries;
    try {
      const response = await fetchImpl(INDEX_URL);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      entries = newest(forLanguage(parseIndex(await response.json()), CONTENT_LANG[ui]));
    } catch { list.removeAttribute('aria-busy'); showError(); return; }
    if (!entries.length) { section.hidden = true; return; }   // 部署之後清單被清空：只有這一種情況會收掉整區
    const countryName = countryNamer(ui);
    list.innerHTML = entries.map((e) => cardHtml(ui, e, countryName)).join('');
    tagEmbed(list);
    list.removeAttribute('aria-hidden'); list.removeAttribute('aria-busy');
    section.classList.add('fh--ready');
    alignTitles();
    update();
  }
  await load();
}

if (!globalThis.__featuredHomeManual) mountHome();
