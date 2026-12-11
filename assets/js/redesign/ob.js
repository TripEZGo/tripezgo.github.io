/* 各區的標題與說明：優先用 App 引導頁（Welcome）那一頁的字（使用者 2026-12-11「所有文案都優先參考 onboarding 的更換」）。
   來源：App/iOS/Modules/Welcome/Sources/Welcome/Resources/Localizable.xcstrings（welcome.step.privacy.*、welcome.demo.*.title／detail），
   語言順序 zh-Hant-TW、en、ja、ko、zh-Hans。引導頁沒有對應那一頁的區（路程與票券、還有這些、公告、方案…）維持原樣。
   跑在 copy.js 之後、fit.js 之前（標題縮放照新字算）。 */
(() => {
  const lang = document.documentElement.lang;
  const C = lang.startsWith('ja') ? 2 : lang.startsWith('en') ? 1 : lang.startsWith('ko') ? 3 : lang === 'zh-Hans' ? 4 : 0;
  const ROWS = [
    ["privacy", "h2", "p.lede", ["隱私優先、離線可用", "Privacy first, works offline", "プライバシー優先、オフライン対応", "개인정보 우선, 오프라인 사용", "隐私优先、离线可用"],
      ["旅程加密保存在你的裝置與 iCloud，在各裝置間備份同步。我們沒有自己的伺服器，看不到你的資料。沒有網路也能查看與編輯。", "Trips are encrypted on your devices and in iCloud, with Backup & Sync across devices. We have no server of our own and cannot see your data. View and edit offline.", "旅程は暗号化されて、この端末と iCloud に保存され、端末間でバックアップと同期されます。独自のサーバーはなく、データは見られません。ネットワークがなくても、表示と編集ができます。", "여행은 암호화되어 내 기기와 iCloud에 저장되고, 기기 간에 백업 및 동기화됩니다. 자체 서버가 없어 데이터를 볼 수 없습니다. 오프라인에서도 보고 편집할 수 있습니다.", "旅程加密保存在你的设备和 iCloud，在各设备间备份同步。我们没有自己的服务器，看不到你的数据。没有网络也能查看和编辑。"]],
    ["home-sec", "h2", "h2 + p", ["主頁小工具自己排", "Arrange your home cards", "ホームのウィジェットを自由に配置", "홈 위젯을 직접 배치", "主页小组件自己排"],
      ["即時動態、待辦、匯率、總覽，長按可移動。", "Live Activity, to-dos, currency and overview. Touch and hold to move.", "ライブアクティビティ・やること・為替・概要。長押しで移動できます。", "라이브 액티비티, 할 일, 환율, 개요를 길게 눌러 옮길 수 있어요.", "实时活动、待办、汇率、总览，长按可移动。"]],
    ["ai", "h2", ".ai-band h2 ~ p:not([class])", ["AI 行程規劃", "Plan with AI", "AI で旅程を組む", "AI로 일정 짜기", "AI 行程规划"],
      ["Apple® Private Cloud Compute、TripEZGo MCP 或你自己的 API 金鑰（Claude、OpenAI、Gemini）都能排。TripEZGo 免費，也沒有自己的伺服器。", "Plan with Apple® Private Cloud Compute, TripEZGo MCP, or your own API key (Claude, OpenAI, Gemini). TripEZGo is free and has no servers of its own.", "Apple® Private Cloud Compute、TripEZGo MCP、またはご自身の API キー（Claude・OpenAI・Gemini）で組めます。TripEZGo は無料で、独自のサーバーもありません。", "Apple® Private Cloud Compute, TripEZGo MCP, 또는 내 API 키(Claude, OpenAI, Gemini)로 짤 수 있어요. TripEZGo는 무료이고, 자체 서버도 없어요.", "Apple® Private Cloud Compute、TripEZGo MCP 或你自己的 API 密钥（Claude、OpenAI、Gemini）都能排。TripEZGo 免费，也没有自己的服务器。"]],
    ["features", "h2", "h2 + p", ["今天的行程與路程", "Today's events and legs", "今日の予定と移動", "오늘의 일정과 이동", "今天的行程与路程"],
      ["行程、空檔與路程排在同一條時間軸，點開看地址、待辦與附件。", "Events, free time and legs share one timeline. Tap one for its address, to-dos and files.", "予定・間隔・移動を 1 本のタイムラインに表示。タップすると住所、やること、添付を確認できます。", "일정, 빈 시간, 이동이 하나의 시간 축에 놓여요. 눌러서 주소, 할 일, 첨부 파일을 확인하세요.", "行程、空档和路程排在同一条时间轴，点开查看地址、待办和附件。"]],
    ["inspiration-sec", "h2", "h2 + p", ["從其他 App 分享進靈感", "Share to Inspiration from other apps", "他の App から、インスピレーションに共有", "다른 앱에서 영감 공유", "从其他 App 分享进灵感"],
      ["Safari、地圖、社群、相簿分享進來，可直接排成行程。", "Share from Safari, Maps, social apps and Photos. Turn any item into an event.", "Safari・地図・SNS・写真から共有して、そのまま予定にできます。", "Safari, 지도, SNS, 사진에서 공유하면 바로 일정으로 만들 수 있어요.", "Safari、地图、社交、相册分享进来，可直接排成行程。"]],
    ["map", "h2", "h2 + p", ["地圖顯示每天的路線", "The map shows each day's route", "地図に毎日のルートを表示", "지도에 하루 동선 표시", "地图显示每天的路线"],
      ["行程連成路線，沿路店家標在地圖上。", "Events join into a route. Shops along the way are marked on the map.", "予定がルートでつながります。道沿いの店も地図に表示されます。", "일정이 동선으로 이어지고, 길 위의 가게가 지도에 표시돼요.", "行程连成路线，沿路店家标在地图上。"]],
    ["mates", "h2", "h2 + p", ["旅伴共編與位置分享", "Co-editing and location sharing", "旅の仲間と共同編集・現在地の共有", "동행 공동 편집과 위치 공유", "旅伴共编与位置分享"],
      ["旅伴一起編行程。出發後可打開位置分享。", "Companions edit the plan together. After you set off, turn on location sharing.", "旅の仲間と一緒に予定を編集します。出発後は、現在地の共有をオンにできます。", "동행과 일정을 함께 편집해요. 출발 후에는 위치 공유를 켤 수 있어요.", "旅伴一起编行程。出发后可打开位置分享。"]],
    ["glance", "h3", "h3 + p", ["鎖定畫面與 Widget", "Lock Screen and widgets", "ロック画面とウィジェット", "잠금 화면과 위젯", "锁定屏幕与桌面小组件"],
      ["顯示目前行程、剩餘時間與下一站。行程資訊主動推播給你。", "Shows the current event, time left and next stop. Trip information comes to you as notifications.", "現在の予定、残り時間、次の目的地を表示します。旅程の情報をプッシュ通知でお知らせします。", "현재 일정, 남은 시간, 다음 장소를 표시합니다. 여행 정보를 푸시 알림으로 알려 드립니다.", "显示当前行程、剩余时间和下一站。行程信息主动推送给你。"]],
    ["tools", "h2", "p.lede", ["筆記與購物清單", "Notes and shopping list", "メモと買い物リスト", "메모와 쇼핑 목록", "笔记与购物清单"],
      ["可以只給自己看，或分享給旅伴。", "Keep them private or share them with companions.", "自分だけに表示するか、旅の仲間に共有できます。", "나만 보거나 동행과 공유할 수 있어요.", "可以只给自己看，或分享给旅伴。"]],
  ];
  for (const [id, hSel, lSel, T, D] of ROWS) {
    const s = document.getElementById(id); if (!s) continue;
    const h = s.querySelector(hSel), l = s.querySelector(lSel);
    if (h) { h.textContent = T[C]; h.dataset.keep = '1'; }
    if (l) l.textContent = D[C];
  }
  // AI：引導頁的說明已經講了「免費、沒有自己的伺服器」，下面那行同一件事的不再重複
  document.querySelector('#ai .ai-band p.foot')?.setAttribute('hidden', '');
})();
