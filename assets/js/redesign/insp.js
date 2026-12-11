/* 從其他 App 分享進靈感，再變成行程（使用者 2026-12-11「要展示各種來源都可以分享，然後把靈感變成行程，參考 onboarding 動畫」）。
   節奏照 App 引導頁的靈感動畫（OnboardingArt › InspirationShowcase）：來源 App 一個接一個分享進來，每一則變成清單最上面新的一筆，
   全部進來後點最上面那一筆、加進行程，行程頁打開。
   左＝來源 App，依序換三種：網頁（share-web：Safari 的文章）→ 社群（share-igi：貼文；share-ig 是直接加進行程的那一版）→ 地圖（share-gmi：Google 地圖的地點）
       每一種都是：手指點「分享」→ 分享選單點 TripEZGo → 點「儲存」
   右＝ TripEZGo 的靈感清單（inspiration.html?chain=1）：左邊一存好，一張小卡從左邊手機飛進右邊清單，那一則從最上面滑進來（未讀的點）
   最後：右邊點最上面那一則（宮島水族館）→ 檢視 → 新增關聯 → 行程 → 打開那則行程。停一下，從頭再來。
   全部是真的 HTML 畫面；捲出畫面就停；減少動態：直接停在三則都在清單裡。 */
(() => {
  const sec = document.getElementById('inspiration-sec');
  const src = sec?.querySelector('figure[data-screen="insp-src"]'), list = sec?.querySelector('figure[data-screen="insp-list"]');
  if (!src || !list) return;
  const lang = document.documentElement.lang;
  const L = lang.startsWith('ja') ? 'ja' : lang.startsWith('en') ? 'en' : lang.startsWith('ko') ? 'ko' : lang === 'zh-Hans' ? 'hans' : 'zh';
  const SL = { zh: 'zh-Hant-TW', en: 'en', ja: 'ja', ko: 'ko', hans: 'zh-Hans' }[L];
  const TAG = { zh: ['其他 App', 'TripEZGo'], en: ['Other apps', 'TripEZGo'], ja: ['他の App', 'TripEZGo'], ko: ['다른 앱', 'TripEZGo'], hans: ['其他 App', 'TripEZGo'] }[L];
  const NOW = { zh: '現在', en: 'now', ja: '今', ko: '지금', hans: '现在' }[L];
  // 網頁那一則的標題：跟 share-web.html 的文章標題同一句（各語）
  const CAFE = { zh: '紙屋町的老咖啡館', en: 'A 40-year-old coffee house in Kamiyacho', ja: '紙屋町の老舗喫茶店', ko: '가미야초의 오래된 카페', hans: '纸屋町的老咖啡馆' }[L];   // screens/inspiration-data.js 的 title
  const duo = src.parentElement; duo.classList.add('mt-duo');
  const tag = (f, text, mine) => { const t = document.createElement('span'); t.className = 'mt-tag' + (mine ? ' is-me' : ''); t.textContent = text; f.append(t); };
  tag(src, TAG[0], false); tag(list, TAG[1], true);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const doc = (f) => f.querySelector('iframe')?.contentDocument;
  const CSS = `.mt-hand{position:fixed;left:0;top:0;width:44px;height:52px;pointer-events:none;z-index:99999;opacity:0;transform:translate(-15.5px,-4.5px);
    transition:opacity .2s,left .38s cubic-bezier(.3,.7,.3,1),top .38s cubic-bezier(.3,.7,.3,1);filter:drop-shadow(0 3px 6px rgba(0,0,0,.28))}
    .mt-hand.on{opacity:1}.mt-hand svg{position:absolute;inset:0;width:44px;height:52px;transform-origin:15.5px 4.5px;transition:transform .12s}
    .mt-hand.down svg{transform:scale(.88) translateY(2px)}
    .mt-ring{position:absolute;left:15.5px;top:4.5px}.mt-ring::before{content:"";position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;
    background:rgba(47,145,142,.35);border:2px solid rgba(47,145,142,.85);transform:scale(0);opacity:0}
    .mt-hand.tap .mt-ring::before{animation:mt-rip .5s ease-out}@keyframes mt-rip{0%{transform:scale(.2);opacity:1}100%{transform:scale(1.25);opacity:0}}
    .auto-hand,.auto-badge{display:none!important}
    #list .row.in-wait{display:none!important}
    #list .row.in-now{animation:in-row .5s cubic-bezier(.2,.8,.3,1)}
    @keyframes in-row{from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:none}}`;
  const HAND = `<span class="mt-ring"></span><svg viewBox="0 0 40 48" aria-hidden="true"><path d="M15.5 4.5c-1.9 0-3.3 1.5-3.3 3.3v18.4l-2.9-2.9c-1.4-1.4-3.6-1.5-5-.2-1.4 1.3-1.5 3.5-.2 4.9l9.7 11.3c2.4 2.8 5.9 4.4 9.6 4.4h4.1c6.1 0 11.1-5 11.1-11.1V21.7c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3v-1.6c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3v-1.3c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3V7.8c0-1.8-1.5-3.3-3.3-3.3z" fill="#fff" stroke="#1f1914" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
  const prep = (d) => {
    if (!d || d.getElementById('in-css')) return;
    const s = d.createElement('style'); s.id = 'in-css'; s.textContent = CSS; d.head.append(s);
    const h = d.createElement('div'); h.className = 'mt-hand'; h.innerHTML = HAND; d.documentElement.append(h);
  };
  const tap = async (d, sel) => {
    const el = d?.querySelector(sel), h = d?.querySelector('.mt-hand'); if (!el || !h) return false;
    const r = el.getBoundingClientRect();
    h.style.left = r.left + r.width / 2 + 'px'; h.style.top = r.top + r.height / 2 + 'px'; h.classList.add('on');
    await wait(420); h.classList.add('down'); h.classList.remove('tap'); void h.offsetWidth; h.classList.add('tap');
    await wait(150); h.classList.remove('down'); el.click(); await wait(200); h.classList.remove('on');
    return true;
  };
  const until = async (f, sel, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const d = doc(f); if (d?.readyState === 'complete' && d.querySelector(sel)) return d; await wait(100); } return doc(f); };
  // 換網址後要等新頁面的 load：直接輪詢會先抓到還沒換掉的舊頁面，改完就被新頁面蓋掉
  const setSrc = (f, page, q) => new Promise((ok) => {
    const fr = f.querySelector('iframe'); const done = () => { fr.removeEventListener('load', done); ok(); };
    fr.addEventListener('load', done); fr.src = `/screens/${page}.html?lang=${SL}&interactive=1${q ? '&' + q : ''}`; setTimeout(done, 8000);
  });

  // iframe 裡的一個框 → 頁面座標（手機是縮放過的 iframe）
  const toPage = (f, r) => {
    const fr = f.querySelector('iframe'), b = fr.getBoundingClientRect(), k = b.width / (fr.clientWidth || 390);
    return { left: b.left + r.left * k, top: b.top + r.top * k, width: r.width * k, height: r.height * k };
  };
  // 小卡：存好的那一則從左邊手機飛進右邊清單（引導頁的子圖飛進清單）
  // 小卡用手機畫面的單位（寬 390）排版，整張照手機的縮放比例縮：窄螢幕上字不會擠到換很多行；高度跟著內容，不裁字
  const fly = async (row) => {
    if (!row) return;
    const fr = src.querySelector('iframe'), fs = fr.getBoundingClientRect(), k = fs.width / (fr.clientWidth || 390);
    row.classList.remove('in-wait'); row.style.visibility = 'hidden';
    const rr = row.getBoundingClientRect(), to = toPage(list, rr);
    const card = document.createElement('div');
    card.className = 'insp-fly'; card.setAttribute('aria-hidden', 'true');
    card.innerHTML = row.querySelector('.th')?.outerHTML.replace(/src="(?!https?:|\/)/g, 'src="/screens/') + `<b>${row.querySelector('.tx b')?.textContent || ''}</b>`;
    const w0 = 320;
    card.style.width = w0 + 'px'; card.style.transform = `translate(${fs.left + (fs.width - w0 * k) / 2}px, ${fs.top + fs.height * .42}px) scale(${k})`;
    document.body.append(card);
    await wait(30); card.classList.add('go');
    card.style.width = rr.width + 'px'; card.style.opacity = '.2';
    card.style.transform = `translate(${to.left}px, ${to.top}px) scale(${to.width / rr.width})`;
    await wait(720);
    card.remove(); row.style.visibility = ''; row.classList.add('in-now');
  };

  const SOURCES = [
    { page: 'share-web', row: (dl) => dl.querySelector('#list .row.insp-web') },
    { page: 'share-igi', row: (dl) => dl.querySelector('#list .row[data-i="1"]') },
    { page: 'share-gmi', row: (dl) => dl.querySelector('#list .row[data-i="0"]') },
  ];
  // 清單：網頁那一則清單畫面本身沒有，用社群那一則複製改字（Safari、咖啡館的圖、標籤只留「連結」），排在社群那一則下面
  const seed = (dl) => {
    const ig = dl.querySelector('#list .row[data-i="1"]'); if (!ig) return;
    if (!dl.querySelector('#list .row.insp-web')) {
      const web = ig.cloneNode(true); web.classList.add('insp-web'); web.removeAttribute('data-i');
      web.querySelector('.th').innerHTML = '<img src="img/insp-cafe.svg" alt="">';
      web.querySelector('.tx b').textContent = CAFE;
      web.querySelector('.meta').innerHTML = `<i>Safari</i> · ${NOW}`;
      // 標籤只留「連結」（社群那一則是 圖片／連結／類型；網頁文章沒有指定類型）
      [...web.querySelectorAll('.tags .tag')].forEach((t, i) => { if (i !== 1) t.remove(); });
      ig.after(web);
    }
    for (const r of dl.querySelectorAll('#list .row')) {
      const m = r.querySelector('.meta'); if (m) m.innerHTML = m.innerHTML.replace(/0 ?(小時前|hours ago|時間前|시간 전|小时前)/, NOW);
    }
  };

  let visible = false, run = 0;
  const loop = async () => {
    const id = ++run; const alive = () => id === run && visible;
    while (alive()) {
      await setSrc(list, 'inspiration', 'chain=1');
      const dl = await until(list, '#list .row[data-i="1"]'); if (!alive()) return;
      prep(dl); seed(dl);
      SOURCES.forEach((s) => s.row(dl)?.classList.add('in-wait'));
      for (const s of SOURCES) {
        await setSrc(src, s.page, '');
        const ds = await until(src, '[data-act="share"]'); prep(ds);
        await wait(1100); if (!alive()) return;
        await tap(ds, '[data-act="share"]'); await wait(700); if (!alive()) return;
        await tap(ds, '[data-act="tripezgo"]'); await wait(1000); if (!alive()) return;
        await tap(ds, '.xfoot .primary'); await wait(450); if (!alive()) return;
        await fly(s.row(dl)); await wait(900); if (!alive()) return;
      }
      // 靈感變成行程：點最上面那一則 → 新增關聯 → 行程
      await wait(600);
      await tap(dl, '#list .row[data-i="0"]'); await wait(900); if (!alive()) return;
      await tap(dl, '[data-act="link"]'); await wait(800); if (!alive()) return;
      await tap(dl, '[data-dest="event"]'); await wait(5200);
    }
  };
  const ready = () => src.querySelector('iframe') && list.querySelector('iframe');
  const boot = () => {
    if (!ready()) return setTimeout(boot, 200);
    if (reduce.matches) {
      (async () => { setSrc(src, 'share-gmi', ''); await setSrc(list, 'inspiration', 'chain=1'); const dl = await until(list, '#list .row[data-i="1"]'); prep(dl); seed(dl); })();
      return;
    }
    new IntersectionObserver((es) => es.forEach((e) => {
      const was = visible; visible = e.isIntersecting;
      if (visible && !was) loop(); else if (!visible && was) run++;
    }), { threshold: 0.35 }).observe(duo);
  };
  boot();
})();
