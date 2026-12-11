// docs/services.json：給 AI 問答伺服器的完整服務資料，須與網站同一份資料一致。
// 執行：node tests/services-json.js（先 build）
const assert = require('assert');
const {existsSync, readFileSync} = require('fs');
const {join} = require('path');

const docs = join(__dirname, '..', 'docs');
const data = JSON.parse(readFileSync(join(docs, 'services.json'), 'utf8'));
const pages = readFileSync(join(docs, 'sitemap.xml'), 'utf8').match(/service-[\w-]+\.html/g) || [];

assert.strictEqual(data.site, 'https://socialservicelazypack.com/');
assert.match(data.updated, /^\d{4}-\d{2}-\d{2}$/);
assert.strictEqual(data.count, data.services.length);
assert.strictEqual(new Set(data.services.map(s => s.id)).size, data.count, '服務 id 不可重複');
assert.strictEqual(data.count, new Set(pages).size, '每個服務頁都有一項資料');
for (const s of data.services) {
  const file = s.url.replace(data.site, '');
  assert(existsSync(join(docs, file)), `${s.id}：${file} 不存在`);
  assert(s.text.startsWith(s.name), `${s.id}：text 以服務名稱開始`);
  for (const heading of ['【簡介】', '【門檻：誰可以使用？】', '【如何申請】', '【資料來源】']) assert(s.text.includes(heading), `${s.id}：欠 ${heading}`);
  assert(!s.text.includes('**'), `${s.id}：已移除粗體符號`);
  assert(/^https?:\/\//.test(s.source), `${s.id}：來源網址`);
}
console.log(`services-json: ${data.count} services passed`);
