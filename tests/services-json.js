// docs/services.json：給 AI 問答伺服器的完整服務資料，須與網站同一份資料一致。
// 執行：node tests/services-json.js（先 build）
const assert = require('assert');
const {existsSync, readFileSync} = require('fs');
const {join} = require('path');

const docs = join(__dirname, '..', 'docs');
const reviews = JSON.parse(readFileSync(join(__dirname, '..', 'web', 'src', 'review-dates.json'), 'utf8'));
const data = JSON.parse(readFileSync(join(docs, 'services.json'), 'utf8'));
const pages = readFileSync(join(docs, 'sitemap.xml'), 'utf8').match(/service-[\w-]+\.html/g) || [];

assert.strictEqual(data.site, 'https://socialservicelazypack.com/');
assert.match(data.updated, /^\d{4}-\d{2}-\d{2}$/);
assert.strictEqual(data.count, data.services.length);
assert.strictEqual(new Set(data.services.map(s => s.id)).size, data.count, '服務 id 不可重複');
assert.strictEqual(data.count, new Set(pages).size, '每個服務頁都有一項資料');
// 日常用語對照與網站搜尋相同，問答伺服器可用來擴闊查詢
assert(Object.keys(data.synonyms || {}).length > 50, '有日常用語對照');
assert.deepStrictEqual(data.synonyms['老人院'], ['安老宿位', '院舍']);
for (const [k, v] of Object.entries(data.synonyms)) assert(Array.isArray(v) && v.length && v.every(t => typeof t === 'string' && t), `日常用語「${k}」`);
for (const s of data.services) {
  const file = s.url.replace(data.site, '');
  assert(existsSync(join(docs, file)), `${s.id}：${file} 不存在`);
  assert(s.text.startsWith(s.name), `${s.id}：text 以服務名稱開始`);
  for (const heading of ['【簡介】', '【門檻：誰可以使用？】', '【如何申請】', '【資料來源】']) assert(s.text.includes(heading), `${s.id}：欠 ${heading}`);
  assert(!s.text.includes('**'), `${s.id}：已移除粗體符號`);
  assert(/^https?:\/\//.test(s.source), `${s.id}：來源網址`);
  assert(s.text.includes('【聯絡】'), `${s.id}：每頁都有聯絡方法（包括後備熱線）`);
  if (s.en) assert(s.text.includes(`英文名稱：${s.en}`), `${s.id}：英文名稱`);
  assert.match(s.checked, /^\d{4}-\d{2}-\d{2}$/, `${s.id}：核對日期`);
  assert(!reviews.services[s.id] || s.checked >= reviews.services[s.id], `${s.id}：核對日期不早於覆核紀錄`);
  assert(s.text.endsWith(`最近核對日期：${s.checked}`), `${s.id}：text 的核對日期與 checked 相同`);
  assert(!s.text.includes('service.html?id='), `${s.id}：站內連結用現行網址`);
  assert(!/(^|\n)｜/.test(s.text), `${s.id}：表格首格不可留空`);
}
const text = id => data.services.find(s => s.id === id).text;
assert.match(text('rcsv'), /【資助宿位、改善買位、院舍券及自費院舍有何分別？】[\s\S]*平均輪候時間——津助／合約院舍：24 個月/, '比較表');
assert.match(text('ccsv'), /6｜40%｜60%/, '社區券共同付款級別');
assert.match(text('socsec-cssa'), /綜援：申請流程：第一步/, '流程圖文字');
assert.match(text('assessment'), /照顧者支援專線，24 小時由社工接聽｜182 183/, '後備熱線');
assert.match(text('ssa'), /年齡——高齡津貼：70 歲或以上[\s\S]*兩種津貼均須符合：/, '兩種津貼比較');
for (const id of ['edu-tsfs', 'edu-fasp', 'edu-nls']) {
  assert.match(text(id), /【TSFS、FASP 及免入息審查貸款有何分別？】[\s\S]*年齡——TSFS（公帑資助課程）：不設年齡限制；FASP（自資課程）：30 歲或以下/, `${id}：專上資助比較表`);
}
assert.match(text('edu-nls'), /【聯絡】\n學生資助處（免入息審查貸款申請）｜2150 6222/, '免入息審查貸款的查詢電話');
console.log(`services-json: ${data.count} services passed`);
