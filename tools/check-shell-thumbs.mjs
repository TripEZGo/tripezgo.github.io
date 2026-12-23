/* 部署後抽查（pages.yml 的 check-shell-thumbs 那個 job）：六個語言站各抽一張 cover-600.jpg（用 featured/index.json 的第一筆），
 * 不是 200 就 ::warning:: 並寫進 job summary。永遠 exit 0，不擋部署。
 *
 * 等待與重試：語言站是主站部署完成後才被 repository_dispatch 叫起來、各自在自己的 repo 建置與部署，
 * 要幾分鐘（第一次上線或 runner 排隊更久）。所以每 30 秒查一次，最多 16 次（約 8 分鐘）；
 * 已經 200 的站不再查，全部 200 就提早結束。時間到還不是 200 的才警告。
 * 用 HEAD 查（縮圖不必下載）；HEAD 被拒（405 等）改用 GET。 */
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const HOSTS = ['zh-tw', 'zh-cn', 'zh-hk', 'en', 'ja', 'ko'].map((l) => `https://${l}.tripezgo.com`);
export const ATTEMPTS = 16;
export const INTERVAL_MS = 30_000;

export const firstThumbPath = (indexJson) => {
  const cover = indexJson?.entries?.[0]?.cover;
  return typeof cover === 'string' && /cover\.jpg$/.test(cover) ? cover.replace(/cover\.jpg$/, 'cover-600.jpg') : null;
};

export async function checkShellThumbs({ path, hosts = HOSTS, fetchImpl = globalThis.fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), attempts = ATTEMPTS, intervalMs = INTERVAL_MS, log = (m) => console.log(m), env = process.env, append = appendFileSync }) {
  if (!path) { log('check-shell-thumbs: featured/index.json 沒有可抽查的封面，略過'); return { failing: [] }; }
  const status = async (url) => {
    try {
      let response = await fetchImpl(url, { method: 'HEAD', signal: AbortSignal.timeout(15_000), cache: 'no-store' });
      if (response.status === 405 || response.status === 501) response = await fetchImpl(url, { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
      return response.status;
    } catch (error) { return `錯誤：${error?.name === 'TimeoutError' ? '逾時' : error?.message ?? error}`; }
  };
  const last = new Map(hosts.map((h) => [h, null]));
  let pending = [...hosts];
  for (let attempt = 1; attempt <= attempts && pending.length; attempt++) {
    const results = await Promise.all(pending.map(async (host) => [host, await status(host + path)]));
    for (const [host, code] of results) last.set(host, code);
    pending = results.filter(([, code]) => code !== 200).map(([host]) => host);
    if (pending.length && attempt < attempts) { log(`check-shell-thumbs: 第 ${attempt} 次，還沒有縮圖：${pending.join('、')}；${intervalMs / 1000} 秒後再查`); await sleep(intervalMs); }
  }
  const failing = pending.map((host) => ({ host, status: last.get(host) }));
  if (failing.length) {
    const text = `語言站的封面縮圖不是 200（${path}）：${failing.map((f) => `${f.host}（${f.status}）`).join('、')}。這些站的精選卡會先 404 再退回原圖`;
    log(env.GITHUB_ACTIONS ? `::warning::${text}` : text);
    if (env.GITHUB_STEP_SUMMARY) append(env.GITHUB_STEP_SUMMARY, `### 語言站封面縮圖不是 200\n\n抽查 \`${path}\`，等了 ${Math.round(attempts * intervalMs / 60000)} 分鐘：\n\n${failing.map((f) => `- ${f.host}：${f.status}`).join('\n')}\n\n`);
  } else log(`check-shell-thumbs: 六個語言站的 ${path} 都是 200`);
  return { failing };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = JSON.parse(readFileSync(new URL('../featured/index.json', import.meta.url), 'utf8'));
  await checkShellThumbs({ path: firstThumbPath(index) });
}
