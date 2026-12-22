/* 地圖分頁：MapKit JS，token 與載入方式沿用官網既有的（trip/config.js 的 CONFIG、screens/map-live.js）。
 * 載不到（沒有 token、CDN 失敗、逾時）就不畫地圖，只剩下面的清單——地圖容器一開始是 hidden，
 * 成功後才一次出現，不會先出現再消失。 */
const SCRIPT = 'https://cdn.apple-mapkit.com/mk/5.x.x/mapkit.js';
const MAPKIT_LANG = { zh: 'zh-Hant', 'zh-hk': 'zh-Hant', 'zh-cn': 'zh-Hans', en: 'en', ja: 'ja', ko: 'ko' };   // 地圖標籤跟介面語言；簡中原本漏了、會落成英文

/** 預設載入器：回 Promise<mapkit>；失敗就 reject。 */
export function createMapKitLoader({ ui, location = globalThis.location, timeoutMs = 9000 }) {
  let promise = null;
  return () => {
    promise ??= new Promise((resolve, reject) => {
      import('/trip/config.js').then(({ CONFIG }) => {
        const token = CONFIG.mapkitTokens?.[location.origin] || CONFIG.mapkitToken;
        if (!token) return reject(new Error('no token'));
        const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
        const el = document.createElement('script');
        el.src = SCRIPT; el.crossOrigin = 'anonymous';
        el.onerror = () => { clearTimeout(timer); reject(new Error('cdn')); };
        el.onload = () => {
          const mk = globalThis.mapkit;
          mk.addEventListener('configuration-change', (e) => { if (e.status === 'Initialized') { clearTimeout(timer); resolve(mk); } });
          mk.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error(e.status || 'mapkit error')); });
          mk.init({ authorizationCallback: (done) => done(token), language: MAPKIT_LANG[ui()] ?? 'en' });
        };
        document.head.appendChild(el);
      }, reject);
    });
    return promise;
  };
}

export function createMapController({ loadMapKit }) {
  let map = null;
  let serial = 0;
  const destroy = () => { serial++; try { map?.destroy?.(); } catch { /* 已經不在了 */ } map = null; };
  return {
    destroy,
    /** pins：[{ number, title, latitude, longitude }]；成功畫出後才取消 el.hidden。 */
    async show(el, pins) {
      destroy();
      const mine = serial;
      if (!pins.length) return false;
      let mk;
      try { mk = await loadMapKit(); } catch { return false; }
      if (mine !== serial || !el.isConnected) return false;
      try {
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f918e';
        const dark = matchMedia('(prefers-color-scheme: dark)').matches;
        el.hidden = false;
        map = new mk.Map(el, {
          showsCompass: mk.FeatureVisibility.Hidden, showsZoomControl: true, showsMapTypeControl: false,
          colorScheme: dark ? mk.Map.ColorSchemes.Dark : mk.Map.ColorSchemes.Light,
        });
        const coords = pins.map((p) => new mk.Coordinate(p.latitude, p.longitude));
        const annotations = pins.map((p, i) => new mk.MarkerAnnotation(coords[i], { glyphText: String(p.number), color: accent, title: p.title }));
        if (coords.length > 1) map.addOverlay(new mk.PolylineOverlay(coords, { style: new mk.Style({ lineWidth: 3, strokeColor: accent }) }));
        map.showItems(annotations, { animate: false, padding: new mk.Padding(56, 56, 56, 56) });
        return true;
      } catch { el.hidden = true; return false; }
    },
  };
}
