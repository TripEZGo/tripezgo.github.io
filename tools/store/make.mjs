/* App Store 商城截圖：用 screens/ 的 HTML 畫面直接產（2026-10-12）。
 *
 *   node tools/store/make.mjs <輸出目錄>      例：…/App 的 fastlane/screenshots
 *
 * 1. 每一格用 tools/screens.mjs render 出原始畫面 → tools/store/raw/<語系>/<裝置>/NN.png
 *    · iPhone：1206×2622（402×874 @3x）
 *    · iPad  ：2064×2752（1032×1376 @2x，query 加 device=ipad；版型見 screens/chrome.js 的 DEV）
 * 2. 打開 tools/store/shots.html?only=<裝置>-<語系>-NN（iPhone 1320×2868、iPad 2064×2752，DPR 1），等 data-ready，
 *    截成 <輸出目錄>/<語系>/NN-<名稱>.png（iPhone 6.9 吋）與 ipad-NN-<名稱>.png（iPad 13 吋）。
 * 中英日韓四語。 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const outDir = process.argv[2];
if (!outDir) { console.log('usage: node tools/store/make.mjs <輸出目錄>'); process.exit(1); }

// [輸出檔名, screens 頁, query, （選）第二張的頁與 query]：順序＝商店上的順序（1.11.0 起：主頁、AI 規劃行程、行事曆、總覽、靈感、路程與票券、超商藥妝店圖資、地圖、共編＋位置分享、即時動態；
// 第 10 張掛 Premium，見 shots.html）。iPad／Duo 同序、同名，query 多帶 device=。有第二張的格子（SLOTS 第 4 欄）raw 檔存成 NNa／NNb；目前沒有格子並排。
// 主頁那一格的版面＝全站主頁同一份：即時動態（中）、待辦（小）、匯率（小）、總覽（中）；範本旅程、第 1 天＝2026-10-10。
const SLOTS = [
  ['home', 'home', 'layout=live:m,todo:s,fx:s,overview:m'],
  ['ai-flow', 'ai-flow', 't=6.5'],   // 1.11.0：AI 規劃行程，畫面停在訊息裡的變更卡〔套用 N 則〕（流程動畫 screens/ai-flow.html 的 6.5 秒；2026-12-05 新版 AI 頁）。iPad／Duo 同一支，版面見該檔
  ['calendar', 'calendar', 'day=2'],
  ['overview', 'overview', ''],
  ['inspiration', 'inspiration', ''],
  ['legs', 'leg', ''],   // 1.11.0（2026-12-13）：第 6 格路程與票券（官網「路程、票券與待辦，一次排好」）、第 7 格內建超商藥妝店圖資（官網新段落同一畫面）；隱私那格不做（App Store 2.3.3：截圖要有 App 畫面）
  ['stores', 'map-live', 'nav=0&today=2&focus=shops'],
  ['map', 'map-live', 'nav=0&today=2&mates=1'],   // 1.10.0：地圖滿版＋底部面板到中，今天的行程排成照片卡（ADR-0091）；2026-12-13 使用者裁定第 8 格放回地圖並介紹旅伴位置（購物清單與筆記那格拿掉）；mates=1＝原本地圖格（面板在中、行程照片卡）多一位旅伴的位置圖釘（map-live.js 的 MATES_ONE；官網 map-mates／focus=mates 不受影響）
  ['collaboration', 'overview-summary', ''],   // 1.11.0（2026-12-13 使用者裁定）：旅程共編＝總覽頁（第 0 顆 chip）——重要事項裡一則待辦的第二行寫「小安 加的」（App：TodoRowText.metaLine＋ui.addedby；自己加的不寫）。畫面是 overview-170（iPad／Duo 是 overview-170-wide）的 ?day=0&author=1&scroll=…，見 DEVICES 的 pageOf／queryOf
  ['live-activity', 'lock', ''],
];
const LOCALES = { zh: 'zh-Hant', hans: 'zh-Hans', en: 'en-US', ja: 'ja', ko: 'ko' };
const RENDER_LANG = {};   // zh-Hans 自己渲染（screens 的 ?lang=zh-Hans：簡體字典＋範本 zh-Hans 資料）
const TEMPLATE_LANG = { zh: 'zh-Hant', hans: 'zh-Hans', en: 'en', ja: 'ja', ko: 'ko' };  // shots.html 的語系碼
// screens.mjs 的輸出：iPad 那一張叫 ipad-<頁>.png；商城檔名 iPad 加 ipad- 前綴
const DEVICES = {
  // pageOf：這個裝置某一格改畫別的頁。總覽那一格 iPhone 先換成 1.7.0 新總覽（overview-170，day=1：停在第 1 天，行程卡、封面、待辦、路程都看得到）；iPad／Duo 的新總覽版面還沒有稿（見 .scratch/v170-todo 票 33），先沿用舊的
  iphone: { query: '', prefix: '', viewport: { width: 1320, height: 2868 }, pageOf: { overview: 'overview-170', 'overview-summary': 'overview-170' }, queryOf: { overview: 'day=1', 'overview-summary': 'day=0&author=1&scroll=470' } },
  ipad: { query: 'device=ipad', prefix: 'ipad-', viewport: { width: 2064, height: 2752 }, pageOf: { overview: 'overview-170-wide', 'overview-summary': 'overview-170-wide' }, queryOf: { overview: 'day=1', 'overview-summary': 'day=0&author=1' } },
  // iPhone Duo 內側螢幕橫放：951×669pt @3x ＝ 2853×2007（screens/ 的 ?device=duo）；商城檔名加 duo- 前綴
  duo: { query: 'device=duo', prefix: 'duo-', viewport: { width: 2853, height: 2007 }, pageOf: { overview: 'overview-170-wide', 'overview-summary': 'overview-170-wide' }, queryOf: { overview: 'day=1', 'overview-summary': 'day=0&author=1&scroll=300' } },
};

// 地圖那幾格要連 MapKit 的圖磚，偶爾等不到 data-ready（15 秒）——同一格最多再試八次（MapKit 圖磚偶爾載不齊，iPad 的位置共享那格尤其常等不到）
function render(page, query, l) {
  for (let k = 0; ; k++) {
    try {
      execFileSync('node', [path.join(root, 'tools/screens.mjs'), 'render', page, query, `--lang=${l}`], { cwd: root, stdio: 'ignore' });
      return;
    } catch (e) {
      if (k >= 8) throw e;
      console.log('retry', page, query, l);
    }
  }
}

const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);   // ONLY=hans：只出這幾個語系（key：zh、hans、en、ja、ko）
const ONLYSLOT = (process.env.SLOT || '').split(',').filter(Boolean);   // SLOT=05：只重出這幾格（格號），不清其他檔
const LKEYS = Object.keys(LOCALES).filter((l) => !ONLY.length || ONLY.includes(l));
for (const l of LKEYS) {
  for (const [dev, D] of Object.entries(DEVICES)) {
    const raw = path.join(here, 'raw', TEMPLATE_LANG[l], dev);
    fs.mkdirSync(raw, { recursive: true });
    SLOTS.forEach(([, page, q, second], i) => {
      const n = String(i + 1).padStart(2, '0');
      if (ONLYSLOT.length && !ONLYSLOT.includes(n)) return;
      for (const [k, [pg, qq]] of (second ? [[`${n}a`, [page, q]], [`${n}b`, second]] : [[n, [page, q]]])) {
        if (process.env.RESUME && fs.existsSync(path.join(raw, `${k}.png`))) continue;   // RESUME=1：已經有的 raw 不重出（地圖那幾格偶爾要重跑）
        const pg2 = (D.pageOf && D.pageOf[pg]) || pg;
        const qx = D.pageOf && D.pageOf[pg] && D.queryOf && D.queryOf[pg];   // 換頁的格子帶自己的 query（總覽：停在第 1 天）
        render(pg2, [qx || qq, D.query].filter(Boolean).join('&'), RENDER_LANG[l] || l);
        fs.copyFileSync(path.join(root, 'screens/out', RENDER_LANG[l] || l, `${D.prefix}${pg2}.png`), path.join(raw, `${k}.png`));
        console.log('raw', l, dev, k, pg);
      }
    });
  }
}

const browser = await chromium.launch();
let bad = 0;
try {
  for (const [dev, D] of Object.entries(DEVICES)) {
    const page = await browser.newPage({ viewport: D.viewport, deviceScaleFactor: 1 });
    for (const l of LKEYS) {
      const dest = path.join(outDir, LOCALES[l]);
      fs.mkdirSync(dest, { recursive: true });
      // 順序換過（1.4.0：分享那格併進靈感）：舊的 NN-名稱.png 不清掉就會跟新的並存，一起被傳上去
      const stale = new RegExp(`^${D.prefix}\\d\\d-[\\w-]+\\.png$`);   // 只清這個裝置自己的前綴：'' → NN-名稱.png、ipad-、duo-
      if (!ONLYSLOT.length) for (const f of fs.readdirSync(dest)) if (stale.test(f)) fs.rmSync(path.join(dest, f));
      for (const [i, [name]] of SLOTS.entries()) {
        const n = String(i + 1).padStart(2, '0');
        if (ONLYSLOT.length && !ONLYSLOT.includes(n)) continue;
        await page.goto(pathToFileURL(path.join(here, 'shots.html')).href + `?only=${dev}-${TEMPLATE_LANG[l]}-${n}`);
        await page.waitForSelector('html[data-ready="true"]', { timeout: 30000 });
        await page.waitForFunction(() => [...document.images].every((im) => im.complete && im.naturalWidth));
        // decoding="async" 的大圖（iPad 原始畫面 1–3.5 MB）載完還沒解碼完就會截到一片白：等每一張 decode 完再截
        await page.evaluate(() => Promise.all([...document.images].map((im) => im.decode().catch(() => {}))));
        const fit = await page.locator('.shot').getAttribute('data-fit');
        if (fit !== 'ok') { bad++; console.error('版面沒排好（data-fit=fail）：', dev, l, n); }
        const file = `${D.prefix}${n}-${name}.png`;
        await page.locator('.shot').screenshot({ path: path.join(dest, file) });
        console.log('shot', LOCALES[l], file, fit);
      }
    }
    await page.close();
  }
} finally { await browser.close(); }
if (bad) process.exit(2);
