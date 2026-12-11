/* 主視覺最上面那行：限時活動 ⇄ 最新一則公告 輪播（使用者 2026-12-11）
   - 兩則疊在同一格（高度取最高那則，換的時候版面不跳），下面一排進度條：目前那則的那一段 5 秒填滿就換下一則（使用者 2026-12-11「最上方應該是進度條自動輪播」）
   - 只有一條進度條，沒有暫停鈕、沒有分段（使用者 2026-12-11「不用暫停按鈕 只要一個 bar」）；每一則從空填到滿 5 秒，滿了換下一則、從空再來
   - 滑鼠停在上面、鍵盤焦點在裡面、或分頁不在前景時，進度條停住
   - 減少動態：不輪播，兩則上下都列出來
   - 限時活動照舊由 promo.js 決定開不開（結束了就只剩公告）；公告用頁面上 #announcements 已經畫好的最新那則（簡體頁已轉好字），沒有公告就只剩活動
   - 字一律可以換行，不截斷 */
(() => {
  const promo = document.querySelector('.hero .promo-jump');
  if (!promo) return;
  const lang = document.documentElement.lang;
  const L = lang.startsWith('ja') ? 'ja' : lang.startsWith('en') ? 'en' : lang.startsWith('ko') ? 'ko' : lang === 'zh-Hans' ? 'hans' : 'zh';
  const C = { zh: 0, en: 1, ja: 2, ko: 3, hans: 4 }[L];
  const TAG = ['最新公告', 'Latest news', '最新のお知らせ', '최신 공지', '最新公告'][C];

  const ticker = document.createElement('div');
  ticker.className = 'hero-ticker';
  ticker.innerHTML = '<div class="tk-track"></div><div class="tk-ctl" aria-hidden="true"><i><b></b></i></div>';
  promo.before(ticker);
  const track = ticker.querySelector('.tk-track'), ctl = ticker.querySelector('.tk-ctl'), bar = ctl.querySelector('b');
  promo.classList.add('tk-item');
  track.append(promo);

  let items = [], cur = 0, hold = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const sync = () => ticker.classList.toggle('is-paused', hold || document.hidden);
  const show = (i) => {
    cur = i;
    items.forEach((el, k) => {
      el.classList.toggle('is-on', k === i);
      el.classList.toggle('is-past', k !== i && k === (i - 1 + items.length) % items.length);
      el.toggleAttribute('inert', k !== i && !reduce.matches);
      el.setAttribute('aria-hidden', String(k !== i && !reduce.matches));
    });
    ctl.classList.remove('is-run'); void ctl.offsetWidth; ctl.classList.add('is-run');
  };
  bar.addEventListener('animationend', () => show((cur + 1) % items.length));
  document.addEventListener('visibilitychange', sync);

  const rebuild = () => {
    items = [...track.querySelectorAll('.tk-item')].filter((el) => !el.hidden);
    ticker.hidden = !items.length;
    ticker.classList.toggle('is-static', reduce.matches || items.length < 2);
    ctl.hidden = items.length < 2 || reduce.matches;
    show(Math.min(cur, Math.max(0, items.length - 1)));
  };

  // 最新一則公告：等 #announcements 畫好（home.js 抓 announcements.json）
  const addAnn = () => {
    if (track.querySelector('.ann-jump')) return true;
    const f = document.querySelector('#announcements:not([hidden]) .ann-feature');
    if (!f) return false;
    const title = f.querySelector('h3')?.textContent.trim() || f.querySelector('.ann-text')?.textContent.trim();
    if (!title) return false;
    const a = document.createElement('a');
    a.className = 'promo-jump ann-jump tk-item';
    a.href = '#announcements';
    a.innerHTML = `<span class="promo-jump-tag"></span><span class="tk-text"></span><span class="promo-jump-go" aria-hidden="true">→</span>`;
    a.querySelector('.promo-jump-tag').textContent = TAG;
    a.querySelector('.tk-text').textContent = title;
    track.append(a);
    rebuild();
    return true;
  };
  if (!addAnn()) {
    const mo = new MutationObserver(() => { if (addAnn()) mo.disconnect(); });
    mo.observe(document.querySelector('main'), { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
    setTimeout(() => mo.disconnect(), 15000);
  }
  // 限時活動開了／關了（promo.js 改 hidden）就重排
  new MutationObserver(rebuild).observe(promo, { attributes: true, attributeFilter: ['hidden'] });

  ticker.addEventListener('pointerenter', () => { hold = true; sync(); });
  ticker.addEventListener('pointerleave', () => { hold = false; sync(); });
  track.addEventListener('focusin', () => { hold = true; sync(); });
  track.addEventListener('focusout', () => { hold = false; sync(); });
  reduce.addEventListener?.('change', rebuild);
  rebuild();
})();
