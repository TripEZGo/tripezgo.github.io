import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cspMismatches, refreshScriptHashes, scriptHash } from '../../tools/csp-hashes.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? htmlFiles(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : []);
}

test('every built page: each inline script hash is allowed by its CSP, on every language site', () => {
  for (const lang of ['router', 'zh-tw', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko']) {
    const out = mkdtempSync(join(tmpdir(), 'tripezgo-csp-'));
    try {
      execFileSync('node', [join(repo, 'tools/stage-pages.mjs'), out], { cwd: repo, env: { ...process.env, DEPLOY_LANG: lang }, stdio: 'pipe' });
      const bad = htmlFiles(out).map((f) => [f.slice(out.length), cspMismatches(readFileSync(f, 'utf8'))]).filter(([, m]) => m.length);
      assert.deepEqual(bad, [], lang + ': CSP hashes out of date');
    } finally { rmSync(out, { recursive: true, force: true }); }
  }
});

test('refreshScriptHashes swaps only the hash of the script that changed', () => {
  const a = 'x = 1', b = 'y = 2';
  const page = (s) => `<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${scriptHash(a)} ${scriptHash(b)}"><script>${s}</script><script>${b}</script>`;
  const original = page(a);
  const rewritten = original.replace('<script>x = 1', '<script>x = 3');
  const fixed = refreshScriptHashes(original, rewritten);
  assert.deepEqual(cspMismatches(rewritten).length, 1);
  assert.deepEqual(cspMismatches(fixed), []);
  assert.ok(fixed.includes(scriptHash(b)));
  assert.ok(!fixed.includes(scriptHash(a)));
});
