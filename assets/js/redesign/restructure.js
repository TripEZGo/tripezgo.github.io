/* 12 稿 v4：區塊重排（使用者 2026-12-10）
   - 「主頁小工具自己排」＋「主頁可放 14 種小工具」→ 自己一個區塊（大手機播引導頁 home 那段：長按進編輯、拖一張換位置、完成）
   - 「從其他 App 分享進靈感」＋「靈感收集」→ 合併成一個區塊（大手機播引導頁 share 那段 insp-chain：IG → Google 地圖 → 靈感 → 新增關聯 → 行程）
   - 「還有這些」只剩總覽、票券；「靈感、筆記與購物清單」改成「筆記與購物清單」
   一般 <script>，放在 </body> 前：在 home.js（module，解析完才跑）掛手機之前把 DOM 排好，手機不必重載。 */
(() => {
  const lang = document.documentElement.lang;
  const L = lang.startsWith('ja') ? 'ja' : lang.startsWith('en') ? 'en' : lang.startsWith('ko') ? 'ko' : lang === 'zh-Hans' ? 'hans' : 'zh';
  const C = { zh: 0, en: 1, ja: 2, ko: 3, hans: 4 }[L];
  const INSP = ['靈感：先存起來，再排進行程', 'Save ideas now, plan them later', '気になる場所は、まず保存', '영감은 먼저 저장, 일정은 나중에', '灵感：先存起来，再排进行程'][C];

  const mf = document.getElementById('more-features');
  const cards = [...mf.querySelectorAll('.cards > .card')];
  const [cHome, , cInsp] = cards;
  const hw = document.getElementById('home-widgets');

  // 卡片 → 和功能帶同一個版型的區塊：標題、說明、重點、細節，下面一支手機
  const section = (id, card, title, figure, extra) => {
    const s = document.createElement('section'); s.className = 'section'; s.id = id;
    const wrap = document.createElement('div'); wrap.className = 'wrap';
    const art = document.createElement('article'); art.className = 'feature';
    const text = document.createElement('div');
    const h2 = document.createElement('h2');
    if (title) h2.textContent = title; else h2.innerHTML = card.querySelector('h3').innerHTML;
    h2.dataset.fit = '1';
    text.append(h2, ...[...card.children].filter((e) => !e.matches('h3, .card-shot')));
    const media = document.createElement('div'); media.className = 'feature-media'; media.append(figure);
    art.append(text, media); wrap.append(art);
    if (extra) wrap.append(extra);
    s.append(wrap); return s;
  };

  const homeFig = cHome.querySelector('figure');
  const inspFig = cInsp.querySelector('figure');
  // 兩支手機（使用者 2026-12-11「改成兩個畫面 左邊展示第三方 app 按分享 右邊顯示靈感連動」）：
  // 左＝第三方 App（share-igi：貼文 App，分享 → TripEZGo → 儲存），右＝ TripEZGo 的靈感清單（剛存的那一則跳到最上面）；由 insp.js 演
  inspFig.dataset.screenPage = 'insp-src';
  const inspFig2 = inspFig.cloneNode(true); inspFig2.dataset.screenPage = 'insp-list';
  const inspDuo = document.createElement('div'); inspDuo.className = 'duo';
  const sWidgets = section('home-sec', cHome, null, homeFig, hw);
  inspDuo.append(inspFig, inspFig2);
  const sInsp = section('inspiration-sec', cInsp, INSP, inspDuo);
  mf.before(sWidgets, sInsp);
  cHome.remove(); cInsp.remove();

  // 卡片併進功能帶（使用者 2026-12-11）：兩支手機並排，說明接成一段，重點與細節合在一起，卡片從「還有這些」拿掉
  //   「今天的行程與路程」＋「旅程總覽，一天一頁」；「路上要多久，自動算好」＋「票券與待辦加在行程上」
  const cjk = C === 0 || C === 2 || C === 4;
  const merge = (art, card, title) => {
    if (!art || !card) return;
    const text = art.querySelector(':scope > div:not(.feature-media)');
    const h = text.querySelector('h2, h3'); h.textContent = title; h.dataset.fit = '1'; h.dataset.keep = '1';
    const p1 = text.querySelector(':scope > p'), p2 = card.querySelector(':scope > p');
    if (p1 && p2) {
      let t2 = p2.textContent.trim(); if (!/[。.!?！？]$/.test(t2)) t2 += cjk ? '。' : '.';
      let t1 = p1.textContent.trim(); if (!/[。.!?！？：:]$/.test(t1)) t1 += cjk ? '。' : '.';
      p1.textContent = t1 + (cjk ? '' : ' ') + t2;
    }
    const pts = text.querySelector('.points'), cpts = card.querySelector('.points');
    if (pts && cpts) pts.append(...cpts.children);
    const d = text.querySelector('details.more'), cd = card.querySelector('details.more');
    if (d && cd) d.querySelector('.more-body').append(...cd.querySelector('.more-body').children);
    else if (cd) text.append(cd);
    const media = art.querySelector('.feature-media');
    const duo = document.createElement('div'); duo.className = 'duo';
    duo.append(...[...media.children].flatMap((c) => (c.classList.contains('duo') ? [...c.children] : [c])), card.querySelector('figure'));
    media.replaceChildren(duo);
    card.remove();
  };
  const cardOf = (shot) => [...mf.querySelectorAll('.cards > .card')].find((c) => c.querySelector(`img[src*="/${shot}."]`));
  const bandsNow = [...document.querySelectorAll('main > section.feature-band')];
  merge(bandsNow[0]?.querySelector('article.feature'), cardOf('overview'),
    ['每天的行程、路程與總覽', 'Each day: events, travel and overview', '毎日の予定と移動、ひと目で', '매일의 일정, 이동, 개요', '每天的行程、路程与总览'][C]);
  merge(bandsNow[1]?.querySelector('article.feature'), cardOf('event-airport'),
    ['路程、票券與待辦，一次排好', 'Travel time, tickets and to-dos', '移動時間もチケットも予定に', '이동 시간, 티켓, 할 일까지', '路程、票券与待办，一次排好'][C]);
  // 「還有這些」卡片都併走了：整區拿掉
  if (!mf.querySelector('.cards > .card')) mf.remove();

  // 靈感收集從工具區拿掉，工具區剩筆記、購物清單
  const tools = document.querySelector('#tools .tools');
  const tInsp = tools?.querySelector('.tool');
  if (tInsp?.querySelector('img[src*="/inspiration."]')) {
    tInsp.remove(); tools.classList.remove('is-three'); tools.classList.add('is-two');
    document.querySelector('#tools .more-body li')?.remove();
  }

  // 沒有 id 的功能帶補上 id（書籤要跳過去）
  const bands = [...document.querySelectorAll('main > section.feature-band')];
  ['features', 'leg', 'map', 'stores', 'mates'].forEach((id, i) => { if (bands[i] && !bands[i].id) bands[i].id = id; });

  // 收尾的下載區塊（使用者 2026-12-11「底部的在 App Store 下載 改設計一個區塊」）：取代右下角浮動的「立即下載 App」。
  // App 圖示、一句標題、免註冊／離線可用／免費下載、App Store 按鈕；桌機另放 QR Code（手機自己掃不到自己，不放）。
  // 按鈕、勾選列、QR 都從頁面上現成的（已翻好的）複製過來。
  const DL = ['下一趟旅程，從這裡開始', 'Your next trip starts here', '次の旅は、ここから', '다음 여행은 여기서부터', '下一趟旅程，从这里开始'][C];
  const ICON_ALT = 'TripEZGo';
  const about = document.getElementById('about');
  if (about) {
    const s = document.createElement('section'); s.className = 'section'; s.id = 'download';
    const heroBtn = document.querySelector('.hero .btn-primary');
    const tags = document.querySelector('.hero .hero-tags');
    const qr = document.querySelector('.fab-qr');
    s.innerHTML = `<div class="wrap dl-wrap">
      <img class="dl-icon" src="/assets/img/icon-512.png" width="512" height="512" alt="${ICON_ALT}">
      <h2 data-fit="1">${DL}</h2>
      <div class="dl-row"><div class="dl-main"></div></div></div>`;
    const main = s.querySelector('.dl-main');
    if (heroBtn) { const b = heroBtn.cloneNode(true); b.classList.add('dl-btn'); main.append(b); }
    if (tags) main.append(tags.cloneNode(true));
    if (qr) { const q = qr.cloneNode(true); q.className = 'dl-qr'; s.querySelector('.dl-row').append(q); }
    // Product Hunt 徽章：從主視覺搬到這裡（使用者 2026-12-11「producthunt 放底部 下載那邊」），主視覺只留下載與功能介紹
    const ph = document.querySelector('.hero .hero-ph');
    if (ph) { ph.classList.add('dl-ph'); s.querySelector('.dl-wrap').append(ph); }
    about.after(s);
  }

  // 「細節」一律放在該區最底部（使用者 2026-12-11）：功能帶、AI、隱私——收進區塊最後一列（手機畫面之後），
  // 隱私的「閱讀完整隱私權政策」跟著走。卡片（還有這些）放在卡片最底部（CSS 排序）；工具區本來就在最後。
  document.querySelectorAll('main details.more').forEach((d) => {
    const box = d.closest('article.feature, .ai-band, .privacy-band .wrap');
    if (!box || d.closest('.card, .tool')) return;
    const foot = document.createElement('div'); foot.className = 'sec-foot';
    const link = d.nextElementSibling?.classList.contains('more-link') ? d.nextElementSibling : null;
    foot.append(d); if (link) foot.append(link);
    // 主頁小工具區：14 種小工具在大手機下面，細節要放在它們之後才是區塊底部
    (box.closest('section').querySelector(':scope > .wrap > #home-widgets') ? box.parentElement : box).append(foot);
  });

  // 限時活動（分享到社群，免費兌換一年 Premium）放在公告下方（使用者 2026-12-11）。hero 上方那行連結照舊跳到 #promo
  const promo = document.getElementById('promo'), ann = document.getElementById('announcements');
  if (promo && ann) ann.after(promo);

  // 和旅伴一起編：兩支手機改成引導頁的共編動畫（mates.js）——左前是你、右後是旅伴
  const matesFigs = [...(document.getElementById('mates') || document.querySelectorAll('main > section.feature-band')[4])?.querySelectorAll('figure.ph.shot') || []];
  if (matesFigs.length >= 2) { matesFigs[0].dataset.screenPage = 'mates-me'; matesFigs[1].dataset.screenPage = 'mates-them'; }

  // 主視覺背景（使用者 2026-12-11「用我的照片像素畫 要蓋上半透明底 是整個區塊的背景圖」）：宮島大鳥居的照片縮成 128×72、減色的像素畫
  // （cover-pixel.png，放大時方塊不糊），鋪滿整個主視覺；上面蓋一層半透明的頁面底色，字照樣清楚。純 CSS（apple.css 的 .hero::before／::after）。
  document.querySelector('.hero')?.classList.add('has-pixel-bg');
})();
