// Cloudflare 統計只在正式網址載入：本機及自動測試不會計入瀏覽數字。
// 不會真正送出統計：所有對外請求都被攔截。執行：node tests/analytics-gate.js
const {chromium} = require('playwright');
const assert = require('assert');
const {readFileSync} = require('fs');
const {join} = require('path');

const docs = join(__dirname, '..', 'docs');
const types = {html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', json: 'application/json'};

(async () => {
  const browser = await chromium.launch();
  for (const [origin, expected] of [['https://socialservicelazypack.com', true], ['http://localhost:8765', false]]) {
    const context = await browser.newContext();
    const beacons = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname.endsWith('cloudflareinsights.com')) { beacons.push(url.href); return route.abort(); }
      if (url.origin !== origin) return route.abort();
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      try {
        return route.fulfill({status: 200, contentType: types[file.split('.').pop()] || 'application/octet-stream', body: readFileSync(join(docs, file))});
      } catch { return route.fulfill({status: 404, body: ''}); }
    });
    const page = await context.newPage();
    for (const file of ['index.html', 'service-home-support.html']) {
      await page.goto(`${origin}/${file}`, {waitUntil: 'load'});
      await page.waitForTimeout(300);
      const tag = await page.evaluate(() => document.querySelector('script[src*="cloudflareinsights"]')?.getAttribute('data-cf-beacon') || null);
      if (expected) assert.deepStrictEqual(JSON.parse(tag), {token: '01b7d0ab1a0a4fedb49767a055ac9b2f'}, `${file}：正式網址要載入統計碼`);
      else assert.strictEqual(tag, null, `${file}：本機不應載入統計碼`);
    }
    assert.strictEqual(beacons.length > 0, expected, `${origin}：統計請求 ${beacons.length} 次`);
    await context.close();
  }
  await browser.close();
  console.log('analytics-gate: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
