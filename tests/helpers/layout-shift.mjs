/* 載入過程的版面位移量測（票 10 追加 D）：CPU 4 倍慢、網路慢（CDP），記 CLS（PerformanceObserver layout-shift）
 * 與「骨架出現之後」document 高度的變化。結果印成一行 `SHIFT|頁|寬|情況|CLS|高度變化|骨架高度|最終高度`，整理成報告的表。 */
export async function throttle(page, { cpu = 4, latency = 200, kbps = 400 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: kbps * 1024 / 8 * 8, uploadThroughput: kbps * 1024 / 8 * 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
}

/** skeletonSelector：骨架出現的標記；出現之後才開始記 document 高度。 */
/** scope：只算這個元素裡的節點造成的位移（首頁很長，別區塊的延遲載入不該算在精選區頭上）；heightOf：量這個元素的高度，預設整份 document。 */
export async function observeShifts(page, skeletonSelector, { scope = null, heightOf = null } = {}) {
  await page.addInitScript(([selector, scopeSelector, heightSelector]) => {
    window.__cls = 0; window.__swapCls = 0; window.__swapAt = null; window.__samples = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        if (scopeSelector) { const box = document.querySelector(scopeSelector); if (!box || !e.sources.some((src) => src.node && box.contains(src.node))) continue; }
        window.__cls += e.value;
        // 骨架換成真內容那一刻起 1.5 秒內的位移：這才是「換的時候動了多少」；整段載入的 CLS 還包含別的延遲載入
        if (window.__swapAt !== null && e.startTime >= window.__swapAt - 50 && e.startTime <= window.__swapAt + 1500) window.__swapCls += e.value;
      } }).observe({ type: 'layout-shift', buffered: true });
    let seen = false;
    setInterval(() => {
      if (!seen && document.querySelector(selector)) seen = true;
      if (seen && window.__swapAt === null && !document.querySelector(selector)) { window.__swapAt = performance.now(); window.__skeletonH = window.__samples.at(-1) ?? null; }
      if (seen) window.__samples.push(Math.round((heightSelector ? document.querySelector(heightSelector)?.getBoundingClientRect().height ?? 0 : document.documentElement.scrollHeight) * 100) / 100);
    }, 30);
  }, [skeletonSelector, scope, heightOf]);
}

export async function readShifts(page) {
  return page.evaluate(() => {
    const s = window.__samples;
    return { cls: Math.round(window.__cls * 10000) / 10000, swapCls: Math.round(window.__swapCls * 10000) / 10000, first: window.__skeletonH ?? s[0] ?? null, last: s.at(-1) ?? null, delta: s.length ? Math.round((s.at(-1) - (window.__skeletonH ?? s[0])) * 100) / 100 : null, range: s.length ? Math.round((Math.max(...s) - Math.min(...s)) * 100) / 100 : null };
  });
}

export const report = (name, width, label, r) => console.log(`SHIFT|${name}|${width}|${label}|${r.cls}|${r.swapCls}|${r.delta}|${r.first}|${r.last}`);
