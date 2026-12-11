/* 主頁小工具自己排（#home-sec）：電腦版把 14 種小工具放在主頁畫面右邊；點一支，直接換掉左邊主頁畫面的第一個小工具
   （使用者 2026-12-11）。手機版維持原樣（網格＋下面預覽卡）。
   做法：主頁那支手機（.feature-media）與 #home-widgets 放進同一個 .hs-pair；電腦版兩欄、預覽卡藏起來。
   點了就把手機 iframe 的 layout 第一格換成那一支（尺寸取「中」，沒有中就取「小」），並停掉自動示範讓使用者看清楚。 */
(() => {
  const sec = document.getElementById('home-sec'); if (!sec) return;
  const media = sec.querySelector('article .feature-media'), hw = sec.querySelector('#home-widgets');
  if (!media || !hw) return;
  const pair = document.createElement('div'); pair.className = 'hs-pair';
  media.closest('article').after(pair); pair.append(media, hw);
  const desk = matchMedia('(min-width: 1024px)');
  // 電腦版的說明改成「點了換掉左邊第一個」
  const L = document.documentElement.lang, k = L.startsWith('ja') ? 'ja' : L.startsWith('en') ? 'en' : L.startsWith('ko') ? 'ko' : L === 'zh-Hans' ? 'hans' : 'zh';
  const TIP = { zh: '長按可新增、移動小工具，或更改尺寸。每趟旅程各有一份。點一個小工具，放進左邊主頁的第一格。',
    en: 'Touch and hold to add, move or resize widgets. Each trip has its own. Click a widget to put it first on the Home screen on the left.',
    ja: '長押しでウィジェットの追加・移動・サイズ変更。旅程ごとに別々です。ウィジェットをクリックすると、左のホームの先頭に入ります。',
    ko: '길게 눌러 위젯을 추가, 이동하거나 크기를 바꿉니다. 여행마다 따로입니다. 위젯을 클릭하면 왼쪽 홈 화면의 첫 칸에 들어갑니다.',
    hans: '长按可新增、移动小工具，或更改尺寸。每趟旅程各有一份。点一个小工具，放进左边主页的第一格。' }[k];
  const tipEl = hw.querySelector('.hw-head p'), tip0 = tipEl?.textContent;
  const syncTip = () => { if (tipEl) tipEl.textContent = tip0; };   // 說明已由 copyrev.js 改成一句事實，電腦版不再換成操作說明
  desk.addEventListener('change', syncTip);
  const REST = 'todo:s,fx:s,overview:m';
  syncTip();
  // 點了不重整那支手機：在看不到的地方用同一個主頁畫面畫出「第一格換成那一支」的版面，再把卡片搬進看得到的那支，
  // 第一張卡淡入放大；其他卡片位置不變（第一格尺寸一樣時），尺寸不同時其他卡片跟著重排（使用者 2026-12-11「不要整個重整」）
  let ghost = null, seq = 0;
  const render = (src, layout) => new Promise((res) => {
    if (!ghost) { ghost = document.createElement('iframe'); ghost.setAttribute('aria-hidden', 'true'); ghost.tabIndex = -1;
      ghost.style.cssText = 'position:fixed;left:-9999px;top:0;width:402px;height:874px;border:0;visibility:hidden'; document.body.append(ghost); }
    const u = new URL(src, location.href); u.searchParams.set('layout', layout); u.searchParams.delete('auto'); u.searchParams.delete('interactive');
    ghost.onload = () => { const t0 = Date.now(); const poll = () => { const pg = ghost.contentDocument?.querySelector('.pager .pg'); pg?.children.length || Date.now() - t0 > 4000 ? res(pg) : setTimeout(poll, 60); }; poll(); };
    ghost.src = u.pathname + u.search;
  });
  // 第一格的尺寸：一條拉桿（小／中／大），那一支沒有的尺寸那一格變灰、拉過去會停在最近的那一格（使用者 2026-12-11「可以有拉桿拉小中大」）
  const SZ = ['s', 'm', 'l'];
  const SZN = { zh: ['小', '中', '大'], en: ['Small', 'Medium', 'Large'], ja: ['小', '中', '大'], ko: ['소', '중', '대'], hans: ['小', '中', '大'] }[k];
  const SZL = { zh: '尺寸', en: 'Size', ja: 'サイズ', ko: '크기', hans: '尺寸' }[k];
  const sizer = document.createElement('div'); sizer.className = 'hw-sizer';
  sizer.innerHTML = `<label for="hw-sz">${SZL}</label><div class="hw-sz-track"><input id="hw-sz" type="range" min="0" max="2" step="1" value="1">
    <div class="hw-sz-marks" aria-hidden="true">${SZN.map((n, i) => `<span data-i="${i}">${n}</span>`).join('')}</div></div>`;
  hw.querySelector('.hw-grid').after(sizer);   // 拉桿放在小工具下面（使用者 2026-12-11「尺寸 放下面」）
  const range = sizer.querySelector('input');
  let curW = 'live', curSizes = 'ml', curSz = 'm';
  const nearest = (want, sizes) => [want, want === 'm' ? 's' : 'm', want === 'l' ? 's' : 'l'].find((x) => sizes.includes(x)) || sizes[0];
  const syncSizer = () => {
    range.value = SZ.indexOf(curSz);
    range.setAttribute('aria-valuetext', SZN[SZ.indexOf(curSz)]);
    sizer.querySelectorAll('.hw-sz-marks span').forEach((m) => { m.classList.toggle('off', !curSizes.includes(SZ[m.dataset.i])); m.classList.toggle('on', SZ[m.dataset.i] === curSz); });
    sizer.style.setProperty('--p', SZ.indexOf(curSz) / 2);
  };
  syncSizer();

  const apply = async (w, sizes, sz) => {
    const fr = media.querySelector('iframe'); if (!fr) return;
    const n = ++seq, same = w === curW;
    curW = w; curSizes = sizes; curSz = sz; syncSizer();
    fr.contentWindow.postMessage({ type: 'tz-auto-ctl', cmd: 'pause' }, '*');   // 自動示範停下來，換好的樣子留著給人看
    const fresh = await render(fr.src, `${w}:${sz},${REST}`);
    const d = fr.contentDocument, pg = d?.querySelector('.pager .pg');
    if (n !== seq || !fresh || !pg) return;
    d.documentElement.classList.remove('edit'); d.querySelector('.device, #d, body > div')?.classList.remove('edit');
    if (!d.getElementById('hw-swap-css')) { const st = d.createElement('style'); st.id = 'hw-swap-css';
      st.textContent = '@keyframes hw-in{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}.card.hw-in{animation:hw-in .35s cubic-bezier(.3,1.3,.5,1)}.card{transition:left .3s ease,top .3s ease,width .3s ease,height .3s ease}.auto-hand,.auto-badge{display:none!important}'; d.head.append(st); }
    const old = [...pg.children].map((c) => c.style.cssText);
    pg.innerHTML = fresh.innerHTML;
    [...pg.children].forEach((c, i) => {
      if (i === 0 && !same) { c.classList.add('hw-in'); return; }
      // 同一支只換尺寸：卡片從原本的大小長／縮到新的大小；其他卡片滑到新位置
      if (old[i] && old[i] !== c.style.cssText) { const to = c.style.cssText; c.style.cssText = old[i]; requestAnimationFrame(() => requestAnimationFrame(() => (c.style.cssText = to))); }
    });
  };
  hw.querySelector('.hw-grid').addEventListener('click', (e) => {
    const b = e.target.closest('.hw-btn'); if (!b || !desk.matches) return;
    hw.querySelectorAll('.hw-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    apply(b.dataset.w, b.dataset.sizes, nearest(curSz, b.dataset.sizes));
  });
  range.addEventListener('input', () => {
    const sz = nearest(SZ[+range.value], curSizes);
    if (sz === curSz) { syncSizer(); return; }
    apply(curW, curSizes, sz);
  });
})();
