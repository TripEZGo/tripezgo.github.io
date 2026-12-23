/* 測試殼的接線：把頁面 JS 接上「假的 CloudKit」與「假的 MapKit」。
 * 場景由 Playwright 用 addInitScript 放進 window.__featured（records、qr、mapkit 開關、故障）；
 * ?auto 時不接替身，照正式殼的方式直接載入 page.js（沒有 API token → 讀取失敗）。 */
const scenario = globalThis.__featured ?? {};

if (new URLSearchParams(location.search).has('auto')) {
  await import('/assets/js/featured/page.js');
} else {
  globalThis.__featuredManualMount = true;
  const { mount } = await import('/assets/js/featured/page.js');

  const wrap = (fields) => Object.fromEntries(Object.entries(fields).map(([k, value]) => [k, { value }]));
  const raw = (name) => (scenario.records[name] ? { recordName: name, fields: wrap(scenario.records[name]), ...(scenario.created?.[name] ? { created: { timestamp: scenario.created[name] } } : {}) } : { recordName: name, serverErrorCode: 'NOT_FOUND' });
  const fail = () => {
    if (scenario.failures > 0) { scenario.failures -= 1; throw Object.assign(new Error('offline'), { ckErrorCode: 'SERVICE_UNAVAILABLE' }); }
  };
  /* scenario.gate：資料卡著不放，測試呼叫 window.__releaseData() 才回（量「讀取中」的畫面用） */
  let gated;
  const gate = () => (scenario.gate ? (gated ??= new Promise((resolve) => { globalThis.__releaseData = resolve; })) : undefined);
  const CloudKit = {
    configure() {},
    getContainer: () => ({
      publicCloudDatabase: {
        async fetchRecords(names) { await gate(); fail(); return { records: names.map(raw) }; },
        async performQuery(query) {
          await gate();
          fail();
          const target = query.filterBy[0].fieldValue.value.recordName;
          const records = Object.entries(scenario.records)
            .filter(([, f]) => f.publisher?.recordName === target && f.handle !== undefined && f.liveRevisions !== undefined)
            .map(([name]) => raw(name));
          return { records };
        },
      },
    }),
  };

  globalThis.__mapCalls = [];
  const fakeMapKit = {
    FeatureVisibility: { Hidden: 'hidden' },
    Map: Object.assign(class { constructor(el, o) { globalThis.__mapCalls.push({ type: 'map', colorScheme: o.colorScheme }); el.dataset.fakeMap = '1'; } addOverlay() { globalThis.__mapCalls.push({ type: 'overlay' }); } showItems(items) { globalThis.__mapCalls.push({ type: 'items', glyphs: items.map((i) => i.options.glyphText), titles: items.map((i) => i.options.title) }); } destroy() {} }, { ColorSchemes: { Light: 'light', Dark: 'dark' } }),
    Coordinate: class { constructor(lat, lng) { this.lat = lat; this.lng = lng; } },
    MarkerAnnotation: class { constructor(c, options) { this.c = c; this.options = options; } },
    PolylineOverlay: class { constructor(c) { this.c = c; } },
    Style: class { constructor(o) { this.o = o; } },
    Padding: class { constructor() {} },
  };

  await mount({
    CloudKit,
    config: { apiToken: 'test-token', environment: 'development' },
    qrSvg: scenario.qr ? (url) => `<svg viewBox="0 0 2 2" data-url="${url}" fill="currentColor"><path d="M0 0h1v1H0zM1 1h1v1H1z"/></svg>` : undefined,
    /* mapkit：false＝載入失敗；'gate'／'gate-fail'＝卡著不放，測試呼叫 window.__releaseMap() 才成功／失敗（量載入前後的高度用） */
    loadMapKit: scenario.mapkit === false ? () => Promise.reject(new Error('no map'))
      : scenario.mapkit === 'gate' || scenario.mapkit === 'gate-fail'
        ? (() => { let gate; return () => (gate ??= new Promise((resolve, reject) => { globalThis.__releaseMap = () => (scenario.mapkit === 'gate' ? resolve(fakeMapKit) : reject(new Error('no map'))); })); })()
        : async () => fakeMapKit,
  });
}
