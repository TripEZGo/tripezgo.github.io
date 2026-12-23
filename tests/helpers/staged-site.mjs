/* 部署出來的語言站（node tools/stage-pages.mjs，DEPLOY_LANG）起在本機：測「部署時才決定」的東西（骨架行數估值、區塊放不放）。
 * 網址用 localhost（測試的 route 只放行 localhost）。 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

export async function serveStaged(lang) {
  const dir = mkdtempSync(join(tmpdir(), `tripezgo-staged-${lang}-`));
  execFileSync(process.execPath, [join(repo, 'tools/stage-pages.mjs'), dir], { cwd: repo, env: { ...process.env, DEPLOY_LANG: lang }, stdio: 'pipe' });
  const server = createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let file = join(dir, decodeURIComponent(url.pathname));
      if (!file.startsWith(dir)) throw new Error('outside');
      if (statSync(file).isDirectory()) file = join(file, 'index.html');
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(readFileSync(file));
    } catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise((resolve) => server.listen(0, 'localhost', resolve));
  return { base: `http://localhost:${server.address().port}`, close: async () => { await new Promise((resolve) => server.close(resolve)); rmSync(dir, { recursive: true, force: true }); } };
}
