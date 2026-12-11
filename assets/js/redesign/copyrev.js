/* 文案 review（使用者 2026-12-11「每則文案必須符合設計原則 不要寫說明文字的廢話」）。原則：
   - 講結果、不教操作：拿掉「點…打開」「長按進入編輯」「點一天看詳情」這種操作說明（畫面上就會做）
   - 不寫關於頁面自己的話：「都排在這條路線上」「共 14 種」這類自我描述拿掉
   - 不重複：同一區已經說過的（副標說過的、引導頁說明說過的），列點與註腳不再說一次
   - 短：能用一句就不用兩句
   跑在 ob.js 之後、homew.js 之前（homew 讀到的說明就是這裡改好的）。語言順序 zh、en、ja、ko、zh-Hans。 */
(() => {
  const lang = document.documentElement.lang;
  const C = lang.startsWith('ja') ? 2 : lang.startsWith('en') ? 1 : lang.startsWith('ko') ? 3 : lang === 'zh-Hans' ? 4 : 0;
  const set = (el, arr) => { if (el) el.textContent = arr[C]; };
  const hide = (el) => el?.setAttribute('hidden', '');
  const drop = (el, arr) => { if (el) el.textContent = el.textContent.replace(arr[C], '').trim(); };

  // 路程、票券與待辦：原本四句、最後一句教人「點附件打開」
  set(document.querySelector('#leg h2 + p'), [
    '路上要多久，地圖自動估好。票券、訂位確認與待辦，都跟著行程。',
    'The map works out how long each leg takes. Tickets, booking confirmations and to-dos stay with each event.',
    '移動にかかる時間は地図が見積もります。チケット、予約確認、やることは予定と一緒に。',
    '이동 시간은 지도가 계산합니다. 승차권, 예약 확인, 할 일은 일정과 함께.',
    '路上要多久，地图自动估好。票券、订位确认和待办，都跟着行程。']);
  // 今天的行程與路程：「卡與卡之間標著路程」副標已經說了
  // 主頁小工具自己排：「長按進入編輯，拖一張小工具換位置」＝副標「長按可移動」再講一次
  // 主頁可放 14 種小工具：說明整段是操作說明，只留一個事實
  set(document.querySelector('#home-widgets .hw-head p'), [
    '每趟旅程，各有自己的主頁。', 'Each trip has its own Home screen.', '旅程ごとに、自分だけのホーム。', '여행마다 홈 화면이 따로 있습니다.', '每趟旅程，各有自己的主页。']);
  set(document.querySelector('#home-widgets .hw-hint'), [
    '免費版一頁，Premium 可排多頁。', 'One page on the free version. More with Premium.', '無料版は 1 ページ、Premium は複数ページ。', '무료 버전은 한 페이지, Premium은 여러 페이지.', '免费版一页，Premium 可排多页。']);
  const desc = (w) => document.querySelector(`#home-widgets [data-w="${w}"]`)?.closest('li')?.querySelector('.hw-desc');
  drop(desc('weather'), ['點一天看詳情。', 'Tap a day for details.', '日をタップすると詳細を表示します。', '날짜를 누르면 자세히 볼 수 있습니다.', '点一天看详情。']);
  drop(desc('inspiration'), ['點一則開啟。', 'Tap one to open it.', 'タップすると開きます。', '하나를 누르면 열립니다.', '点一则打开。']);
  // AI：Apple 那一項的「TripEZGo 免費」副標已經說了
  const ai = document.querySelector('#ai .ai-band');
  if (ai) {
    const lede = ai.querySelector('h2 ~ p:not([class])');
    const pcc = [...ai.querySelectorAll('p')].find((p) => p !== lede && !p.closest('details') && !p.className && /Apple®/.test(p.textContent));
    // 副標換成一句（使用者 2026-12-11「subtitle: 隱私優先，完全免費使用」）；原本那段長說明不再出現
    set(lede, ['隱私優先，完全免費使用', 'Privacy first, and completely free', 'プライバシー優先、完全無料', '개인정보 우선, 완전 무료', '隐私优先，完全免费使用']);
    lede?.classList.add('lede', 'ai-sub');
    // 「即將推出」改成標題上方的一枚標籤（使用者 2026-12-11「即將推出設計一個 label」）
    const soon = ai.querySelector('.soon-line'), h2 = ai.querySelector('h2');
    if (soon && h2) { soon.classList.add('soon-badge'); h2.before(soon); }
    set(pcc, ['在支援的裝置上，由 Apple® 運算。', 'On supported devices, powered by Apple®.', '対応デバイスでは、Apple® が処理します。', '지원되는 기기에서 Apple®이 처리합니다.', '在支持的设备上，由 Apple® 运算。']);
  }
  // 限時活動第 3 步：「分享完就能按」——按鈕本身就表達了
  const step3 = document.querySelectorAll('#promo li.step')[2];
  if (step3) {
    const t = ['分享完就能按。', 'Available once you have shared.', 'シェアのあとで押せます。', '공유한 뒤 누를 수 있어요.', '分享完就能点。'][C];
    [...step3.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim() === t).forEach(hide);
  }
  // 藍圖：標題與副標照使用者給的字（2026-12-11「一站一站往前走 -> 產品藍圖」）
  const rmH = document.querySelector('#roadmap h2');
  set(rmH, ['產品藍圖', 'Product roadmap', 'プロダクトロードマップ', '제품 로드맵', '产品蓝图']); rmH?.setAttribute('data-keep', '1');
  set(document.querySelector('#roadmap .lede'), ['持續優化使用者體驗並更新實用功能', 'Continually refining the experience and shipping useful features', '使い心地を磨き続け、役立つ機能を届けます', '사용 경험을 계속 다듬고 유용한 기능을 더합니다', '持续优化用户体验并更新实用功能']);

  // 各區列點：只講功能亮點（使用者 2026-12-11「應該 highlight 功能…其他介紹也著重在功能特色」）。
  // 拿掉的：怎麼加入（邀請連結／QR）、分享開關、和副標重複的、操作說明。每區 3～4 點。
  const POINTS = {
    mates: [
      ['users', ['一起編同一趟旅程，即時同步', 'Plan one trip together. Changes sync instantly', '同じ旅程を一緒に編集、変更はすぐ同期', '같은 여행을 함께 편집, 바뀐 내용은 바로 동기화', '一起编同一趟旅程，实时同步']],
      ['pin', ['旅伴在哪，地圖上一看就知道', 'See where everyone is on the map', '仲間の居場所が地図でわかる', '동행이 어디 있는지 지도에서 바로 확인', '旅伴在哪，地图上一看就知道']],
      ['nav', ['步行路線，帶你走到旅伴身邊', 'Walking directions to any companion', '仲間のところまで徒歩ルートで案内', '동행에게 가는 도보 경로 안내', '步行路线，带你走到旅伴身边']],
      ['check', ['誰改了哪些行程，都看得到', 'See who changed what', '誰が何を変えたか、すぐわかる', '누가 무엇을 바꿨는지 확인', '谁改了哪些行程，都看得到']],
    ],
    features: [
      ['calendar', ['行事曆、時間軸，兩種看法', 'Calendar or timeline', 'カレンダーとタイムライン、2 つの表示', '캘린더와 타임라인, 두 가지 보기', '日历、时间轴，两种看法']],
      ['shift', ['拖一下就改時間', 'Drag to reschedule', 'ドラッグで時間を変更', '끌어서 시간 변경', '拖一下就改时间']],
      ['clock', ['停留多久、空檔多少，一眼看到', 'Time at each stop and free time at a glance', '滞在時間も空き時間もひと目で', '머무는 시간과 빈 시간을 한눈에', '停留多久、空档多少，一眼看到']],
      ['image', ['總覽一天一頁，行程卡有封面', 'Overview: a page a day, cards with covers', '概要は 1 日 1 ページ、カバー付きカード', '개요는 하루 한 페이지, 커버가 있는 카드', '总览一天一页，行程卡有封面']],
    ],
    leg: [
      ['route', ['步行、開車、大眾運輸，路上時間自動算', 'Walking, driving or transit, travel time worked out', '徒歩・車・公共交通、所要時間を自動計算', '도보·자동차·대중교통, 이동 시간 자동 계산', '步行、开车、公共交通，路上时间自动算']],
      ['bell', ['趕不上時，標出「遲到」', 'Flags when you will be late', '間に合わないときは「遅れ」を表示', '늦을 것 같으면 ‘지각’ 표시', '赶不上时，标出“迟到”']],
      ['train', ['多組班次，提醒最近的那一班', 'Several departures, reminded of the next one', '複数の便から、次の便をお知らせ', '여러 편 중 가장 가까운 편 알림', '多组班次，提醒最近的那一班']],
      ['link', ['貼上 Google 地圖網址就能加地點', 'Paste a Google Maps link to add a place', 'Google マップのリンクを貼るだけで場所を追加', 'Google 지도 링크를 붙여 넣어 장소 추가', '粘贴 Google 地图链接就能加地点']],
    ],
    map: [
      ['route', ['每天一條路線', 'A route for every day', '毎日のルート', '매일의 동선', '每天一条路线']],
      ['nav', ['步行導航', 'Walking navigation', '徒歩ナビ', '도보 내비게이션', '步行导航']],
      ['bag', ['日本購物店家與營業狀態', 'Shops in Japan, with opening status', '日本の買い物スポットと営業状況', '일본 쇼핑 매장과 영업 상태', '日本购物店家与营业状态']],
      ['pin', ['想去的地方，先標在地圖上', 'Pin the places you want to go', '行きたい場所を地図にピン', '가고 싶은 곳을 지도에 표시', '想去的地方，先标在地图上']],
    ],
    'home-sec': [
      ['clock', ['封面倒數出發，旅途中顯示第幾天', 'Countdown on the cover, day number on the trip', 'カバーに出発までのカウントダウン、旅行中は何日目か', '커버에 출발 카운트다운, 여행 중엔 며칠째인지', '封面倒数出发，旅途中显示第几天']],
      ['widget', ['14 種小工具，小、中、大三種尺寸', '14 widgets in three sizes', '14 種類のウィジェット、3 サイズ', '14가지 위젯, 세 가지 크기', '14 种小工具，小、中、大三种尺寸']],
    ],
    'inspiration-sec': [
      ['link', ['網頁、地圖、貼文、照片，一次收進來', 'Web pages, places, posts and photos in one place', 'ウェブ・地図・投稿・写真をまとめて保存', '웹페이지, 지도, 게시물, 사진을 한곳에', '网页、地图、帖子、照片，一次收进来']],
      ['pin', ['貼文裡的地點自動找出來', 'Places in posts found automatically', '投稿の場所を自動で見つける', '게시물 속 장소를 자동으로 찾기', '帖子里的地点自动找出来']],
      ['image', ['標題、預覽圖自動補上', 'Titles and previews filled in', 'タイトルとプレビューを自動で', '제목과 미리보기 자동 입력', '标题、预览图自动补上']],
    ],
  };
  for (const [id, rows] of Object.entries(POINTS)) {
    const ul = document.querySelector(`#${id} article .points`) || document.querySelector(`#${id} .points`);
    if (!ul) continue;
    ul.innerHTML = rows.map(([ic, t]) => `<li><svg class="i"><use href="#i-${ic}"/></svg><span></span></li>`).join('');
    ul.querySelectorAll('li span').forEach((sp, i) => (sp.textContent = rows[i][1][C]));
  }

  // 方案：標題改成使用者給的那句；這一區不放下載鈕（頁尾的下載區塊已經有，使用者 2026-12-11）
  set(document.querySelector('#plans h2'), ['免費使用，付費更好用', 'Free to use. Better with Premium.', '無料で使える。Premium でもっと便利に', '무료로 쓰고, Premium으로 더 편하게', '免费使用，付费更好用']);
  document.querySelector('#plans h2')?.setAttribute('data-keep', '1');
  document.querySelectorAll('#plans a.btn').forEach(hide);
  hide(document.querySelector('#plans .lede'));   // 「排行程、地圖、旅伴共編都免費…」使用者 2026-12-11 移除；比較表自己說了
})();
