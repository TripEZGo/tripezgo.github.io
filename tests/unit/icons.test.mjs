/* trip/icons.js（類型圖示表）跟 App 的原始碼一致；screens/ 的示範頁載它。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { appRoot, generate, OUTPUT } from '../../tools/gen-icons.mjs';

test('trip/icons.js 跟 App 的原始碼一致（App repo 不在就略過）', (t) => {
  const app = appRoot();
  if (!existsSync(path.join(app, 'App/iOS/Modules/UI'))) {
    t.skip('找不到 App repo：' + app);
    return;
  }
  assert.equal(readFileSync(OUTPUT, 'utf8'), generate(app), '跑 node tools/gen-icons.mjs 重產');
});
