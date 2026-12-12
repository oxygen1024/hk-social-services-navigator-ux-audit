// AI 問答：用假答案測試（不會呼叫真正的問答伺服器，亦不會載入統計碼）。
// 執行：node tests/ask-ai.js（須先在 docs/ 開 http://localhost:8765/）
const {chromium} = require('playwright');
const assert = require('assert');

const base = new URL(process.env.SITE_BASE || 'http://localhost:8765/');
const API = 'https://api.socialservicelazypack.com/chat';
const ANSWER = {
  answer: '根據你的情況，可考慮以下服務：\n\n**1. 家居支援服務**\n- 上門提供**膳食**及家居清潔。\n- 資格：60 歲或以上。\n\n另可參考未有網頁的服務、危險連結、外部網站，或致電照顧者支援專線 182 183；社署熱線 23432255。\n\n詳見[綜援指引](https://www.swd.gov.hk/storage/asset/section/296/tc/CSSAG102026(Chi).pdf)及[可疑網站](https://evil.example/a)。網址 https://www.swd.gov.hk/tc/12345678/ 不應分組。\n\n**熱線 27755555**；[致電 28966363 查詢](https://www.swd.gov.hk/tc/)；詳見https://www.swd.gov.hk/tc/，或致電23432255。\n\n<img src=x onerror="window.__xss=1">',
  sources: [
    {name: '家居支援服務', url: 'https://www.swd.gov.hk/tc/pubsvc/elderly/cat_commcare/homebase_ccs/index.html'},
    {name: '家居支援服務', url: 'https://www.swd.gov.hk/duplicate'},
    {name: '未有網頁的服務', url: 'https://www.example.gov.hk/page'},
    {name: '危險連結', url: 'javascript:window.__xss=2'},
    {name: '外部網站', url: 'https://evil.example/x'},
    {name: '照顧者支援專線182 183', url: 'https://www.swd.gov.hk/tc/pubsvc/rehab/cat_supportcom/scpd/dhcs'},
    {name: '鄰里支援幼兒照顧計劃', url: 'https://www.swd.gov.hk/tc/pubsvc/family/'},
  ],
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({viewport: {width: 1280, height: 860}});
  let reply = {status: 200, body: ANSWER};
  const asked = [];
  await context.route('**/*', async route => {
    const url = route.request().url();
    if (url === API) {
      if (route.request().method() === 'OPTIONS') return route.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type'}});
      asked.push(route.request().postDataJSON());
      if (reply === 'offline') return route.abort();
      if (reply.delay) await new Promise(done => setTimeout(done, reply.delay));
      return route.fulfill({status: reply.status, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(reply.body)});
    }
    return new URL(url).origin === base.origin ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  for (const file of ['index.html', 'need.html', 'service-home-support.html', 'centres.html']) {
    await page.goto(new URL(file, base).href, {waitUntil: 'domcontentloaded'});
    await page.waitForSelector('.ask-ball');
    const [ask, idea] = await Promise.all(['.ask-ball', '.suggestion-ball'].map(s => page.locator(s).boundingBox()));
    assert(ask.x + ask.width <= idea.x, `${file}：AI 問答掣不應蓋住意見掣`);
    assert.strictEqual(await page.locator('.ask-panel').isHidden(), true, `${file}：問答面板預設收起`);
  }

  // 開啟：焦點移到輸入框；Esc 收起並回到掣
  await page.goto(new URL('index.html', base).href);
  const ball = page.locator('.ask-ball');
  await ball.click();
  assert.strictEqual(await ball.getAttribute('aria-expanded'), 'true');
  assert.strictEqual(await page.evaluate(() => document.activeElement?.tagName), 'TEXTAREA', '開啟後焦點在輸入框');
  await page.keyboard.press('Escape');
  assert.strictEqual(await page.locator('.ask-panel').isHidden(), true, 'Esc 收起面板');
  assert.strictEqual(await page.evaluate(() => document.activeElement?.classList.contains('ask-ball')), true, '收起後焦點回到掣');

  // 發問：Enter 送出；答案只當文字；來源連到本網站服務頁，未對應的開官方網頁，非 https 的不成連結
  await ball.click();
  await page.fill('.ask-form textarea', '阿嫲一個人住，想有人送飯');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ask-sources');
  assert.deepStrictEqual(asked.at(-1), {question: '阿嫲一個人住，想有人送飯'});
  const panel = page.locator('.ask-panel');
  assert.strictEqual(await panel.locator('img').count(), 0, '答案中的 HTML 不可成為元素');
  assert.strictEqual(await page.evaluate(() => window.__xss), undefined);
  assert.strictEqual(await panel.locator('.ask-a strong', {hasText: '膳食'}).count(), 1, '**粗體** 轉為粗體');
  assert.strictEqual(await panel.locator('.ask-a > ul > li').count(), 2, '列點轉為清單');
  const links = await panel.locator('.ask-sources a').evaluateAll(as => as.map(a => [a.textContent, a.getAttribute('href'), a.target]));
  assert.deepStrictEqual(links, [
    ['家居支援服務', 'service-home-support.html', ''],
    ['未有網頁的服務（官方網頁，另開分頁）', 'https://www.example.gov.hk/page', '_blank'],
    ['照顧者支援專線182 183', 'service-carer-line.html', ''],
  ], '只列答案提及的服務，名稱不理空格，同一服務只列一次');
  assert.strictEqual(await panel.locator('.ask-sources li', {hasText: '危險連結'}).locator('a').count(), 0);
  assert.strictEqual(await panel.locator('.ask-sources li', {hasText: '外部網站'}).locator('a').count(), 0, '非政府或網站未引用的網域不成連結');
  const guide = panel.locator('.ask-a p a[href="https://www.swd.gov.hk/storage/asset/section/296/tc/CSSAG102026(Chi).pdf"]');
  assert.strictEqual(await guide.textContent(), '綜援指引（另開分頁）', '網址內的括號保留');
  assert.strictEqual(await panel.locator('.ask-a p a[href^="https://evil.example"]').count(), 0, '答案內可疑網域不成連結');
  assert.match(await panel.locator('.ask-a').first().textContent(), /可疑網站。網址 https:\/\/www\.swd\.gov\.hk\/tc\/12345678\/ 不應分組/, '網址內數字不分組');
  assert.deepStrictEqual(await panel.locator('.ask-a p a[href="https://www.swd.gov.hk/tc/12345678/"]').evaluate(a => [a.target, a.textContent, getComputedStyle(a, '::after').content]),
    ['_blank', 'https://www.swd.gov.hk/tc/12345678/', '"（另開分頁）"'], '未加格式的官方網址成為連結；另開分頁的註明看得見，但不屬連結文字，複製時不會黏在網址後');
  assert.strictEqual(await panel.locator('.ask-a strong', {hasText: '熱線 2775 5555'}).count(), 1, '粗體內電話分組');
  assert.strictEqual(await panel.locator('.ask-a p a', {hasText: '致電 2896 6363 查詢（另開分頁）'}).count(), 1, '連結文字內電話分組');
  assert.match(await panel.locator('.ask-a').first().textContent(), /詳見https:\/\/www\.swd\.gov\.hk\/tc\/，或致電2343 2255。/, '網址後緊接中文時，網址在中文前完結，其後電話仍分組');
  assert.strictEqual(await panel.locator('.ask-a p a[href="https://www.swd.gov.hk/tc/"]').count(), 2, '網址在中文標點前完結');
  assert.strictEqual(await panel.locator('.ask-sources', {hasText: '鄰里支援幼兒照顧計劃'}).count(), 0, '答案無提及的服務不列出');
  assert.match(await panel.locator('.ask-sources > p').textContent(), /答案提及的服務/);
  assert.match(await panel.locator('.ask-a').first().textContent(), /社署熱線 2343 2255/, '八位電話分組顯示');
  assert.deepStrictEqual(await panel.locator('.ask-more button').allTextContents(), ['家居支援服務點申請？', '家居支援服務幾多錢？', '家居支援服務適合邊啲人？'],
    '可以再問：只就答案提及、網站有頁面的服務發問，熱線不列');

  // 桌面：面板不蓋住頂部選單；在頁面其他位置按 Esc 亦可收起，焦點留在原位
  const [top, head] = await Promise.all(['.ask-panel', '.care-header'].map(s => page.locator(s).boundingBox()));
  assert(top.y >= head.y + head.height, '面板在頂部選單下方');
  await page.locator('h1').first().click();
  await page.keyboard.press('Escape');
  assert.strictEqual(await page.locator('.ask-panel').isHidden(), true, '頁面上按 Esc 收起面板');
  assert.strictEqual(await page.evaluate(() => document.activeElement?.classList.contains('ask-ball')), false, '焦點不跳到掣');
  // 頂部選單開啟時按 Esc 只收起選單，再按一次才收起問答
  await ball.click();
  await page.locator('.care-size summary').click();
  await page.keyboard.press('Escape');
  assert.strictEqual(await page.locator('.care-size').evaluate(d => d.open), false, 'Esc 收起字級選單');
  assert.strictEqual(await page.locator('.ask-panel').isVisible(), true, '收起選單時問答保持開啟');
  await page.keyboard.press('Escape');
  assert.strictEqual(await page.locator('.ask-panel').isHidden(), true, '再按 Esc 收起問答');
  // 在頁面搜尋欄按 Esc（清除搜尋字）不會收起問答；中文輸入法選字時的 Esc 亦不會
  await ball.click();
  await page.locator('#home-query').fill('送飯');
  await page.keyboard.press('Escape');
  assert.strictEqual(await page.locator('.ask-panel').isVisible(), true, '搜尋欄的 Esc 不收起問答');
  await page.locator('.ask-form textarea').evaluate(t => t.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', isComposing: true, bubbles: true})));
  assert.strictEqual(await page.locator('.ask-panel').isVisible(), true, '選字時的 Esc 不收起問答');
  // 按頁內連結（急事求助）時收起問答，讓用戶看到該部分
  await page.locator('.care-help').click();
  await page.waitForFunction(() => location.hash === '#urgent');
  assert.strictEqual(await page.locator('.ask-panel').isHidden(), true, '按頁內連結後收起問答');
  await page.evaluate(() => scrollTo(0, 0));

  // 意見表格（對話框）開啟時按 Esc 只關閉表格
  await ball.click();
  await page.locator('.suggestion-ball').click();
  await page.keyboard.press('Escape');
  assert.strictEqual(await page.locator('.suggestion-dialog').evaluate(d => d.open), false);
  assert.strictEqual(await page.locator('.ask-panel').isVisible(), true, '關閉意見表格不收起問答');
  await page.keyboard.press('Escape');

  // 由瀏覽器快取返回頁面時，重新讀取對話
  await page.evaluate(() => {
    const saved = JSON.parse(sessionStorage.getItem('hkcare-ask'));
    sessionStorage.setItem('hkcare-ask', JSON.stringify([...saved, {q: '在另一頁問的問題', a: '另一頁的答案'}]));
    dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));
  });
  await ball.click();
  await page.waitForFunction(() => document.querySelectorAll('.ask-q').length === 2);
  await page.keyboard.press('Escape');

  // 等候答案期間由瀏覽器快取返回，問題及稍後到達的答案都保留
  reply = {status: 200, body: {answer: '稍後到達的答案。', sources: []}, delay: 800};
  await ball.click();
  await page.fill('.ask-form textarea', '等候中的問題');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ask-wait');
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true})));
  await page.waitForFunction(() => document.querySelector('.ask-log').textContent.includes('稍後到達的答案。'));
  assert.strictEqual(await page.locator('.ask-q', {hasText: '等候中的問題'}).count(), 1, '快取返回後保留等候中的問題');
  await page.keyboard.press('Escape');

  // 已有 10 段對話時發問：等候期間紀錄仍有 10 段，答案到達後才刪去最舊一段
  await page.evaluate(() => sessionStorage.setItem('hkcare-ask', JSON.stringify(Array.from({length: 10}, (_, i) => ({q: `舊問題 ${i + 1}`, a: '舊答案'})))));
  await page.reload();
  await page.locator('.ask-ball').click();
  reply = {status: 200, body: {answer: '第十一個答案。', sources: []}, delay: 800};
  await page.fill('.ask-form textarea', '第十一條問題');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ask-wait');
  assert.strictEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem('hkcare-ask')).length), 10, '等候期間紀錄不減少');
  await page.waitForFunction(() => JSON.parse(sessionStorage.getItem('hkcare-ask')).at(-1).q === '第十一條問題');
  assert.deepStrictEqual(await page.evaluate(() => { const t = JSON.parse(sessionStorage.getItem('hkcare-ask')); return [t.length, t[0].q]; }), [10, '舊問題 2']);
  await page.keyboard.press('Escape');
  reply = {status: 200, body: ANSWER};

  // 損壞的對話紀錄不影響頁面
  for (const [bad, kept] of [['{bad', 0], ['{"a":1}', 0], ['[{"q":1,"a":"x"},{"q":"未完"},null,{"q":"x","a":"y","sources":"z"},{"q":"可用","a":"答案","sources":[1,null,{"name":5}]}]', 1]]) {
    await page.evaluate(v => sessionStorage.setItem('hkcare-ask', v), bad);
    await page.reload();
    await page.locator('.ask-ball').click();
    assert.strictEqual(await page.locator('.ask-q').count(), kept, `損壞紀錄 ${bad}`);
    await page.keyboard.press('Escape');
  }
  await page.evaluate(() => sessionStorage.removeItem('hkcare-ask'));
  await page.reload();
  await page.locator('.ask-ball').click();
  await page.fill('.ask-form textarea', '阿嫲一個人住，想有人送飯');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ask-sources');
  await page.keyboard.press('Escape');

  // 頂部選單捲走後開啟面板，選單重新出現
  await page.evaluate(() => scrollTo(0, 900));
  await page.waitForFunction(() => document.querySelector('.care-header').hasAttribute('data-away'));
  await page.locator('.ask-ball').click();
  await page.waitForFunction(() => document.querySelector('.care-header').getBoundingClientRect().top >= 0);
  await page.keyboard.press('Escape');
  await page.evaluate(() => scrollTo(0, 0));

  // 對話留在同一分頁：轉頁後再開仍見到
  await page.goto(new URL('need.html', base).href);
  await page.locator('.ask-ball').click();
  assert.strictEqual(await page.locator('.ask-q').count(), 1, '轉頁後保留對話');
  await page.locator('.ask-clear').click();
  assert.strictEqual(await page.locator('.ask-q').count(), 0, '清除對話');

  // 搵唔到：提示按需要找服務
  reply = {status: 200, body: {answer: '搵唔到相關服務。', sources: []}};
  await page.locator('.ask-examples button').first().click();
  assert.strictEqual(await page.evaluate(() => document.activeElement?.classList.contains('ask-log')), true, '按例子後焦點留在紀錄區');
  await page.waitForSelector('.ask-a');
  assert.strictEqual(await page.locator('.ask-a a[href="need.html"]').count(), 1);

  // 答案沒有提及任何來源：列出全部參考資料
  reply = {status: 200, body: {answer: '請先聯絡就近中心。', sources: [{name: '長者地區中心／長者鄰舍中心', url: 'https://www.swd.gov.hk/'}]}};
  await page.fill('.ask-form textarea', '想搵人傾下');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ask-sources').length === 1);
  assert.match(await page.locator('.ask-sources > p').textContent(), /答案參考的服務資料/);
  assert.strictEqual(await page.locator('.ask-sources a[href="service-centres.html"]').count(), 1);

  // 伺服器搵唔到服務時的固定回覆已附「按需要找服務」網址：成為本網站連結（同一分頁），不再重複提示
  reply = {status: 200, body: {answer: '抱歉，未能找到與你的問題相關的服務。本助手只回答社會福利服務的問題，你可以致電社會福利署熱線 2343 2255 查詢，或者到「按需要找服務」頁面按自己的需要尋找服務：https://socialservicelazypack.com/need.html', sources: []}};
  await page.fill('.ask-form textarea', '點樣整蛋撻？');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ask-log .ask-a').length === 3);
  assert.deepStrictEqual(await page.locator('.ask-log article').last().locator('a').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.target, a.textContent])),
    [['need.html', '', '按需要找服務']], '固定回覆的網址以頁面名稱在同一分頁開啟，不再重複提示');

  // 答案內未加格式的網址：官方網址另開分頁，本網站網址同一分頁；句末標點、左括號、多出的右括號及 markdown 符號不屬網址；可疑網域不成連結。
  // 來源名稱與網站不同時，以本網站服務頁網址對應服務
  reply = {status: 200, body: {answer: '詳見社署網頁（https://www.swd.gov.hk/tc/pubsvc/elderly/）。指引：https://www.swd.gov.hk/storage/asset/section/296/tc/CSSAG102026(Chi).pdf。另見 (https://www.swd.gov.hk/tc/a). 服務頁：https://socialservicelazypack.com/service-cssa.html 舊網址：https://www.socialservicelazypack.com/service.html?id=ssa#how 資料檔：https://socialservicelazypack.com/services.json\n可疑：https://evil.example/x **粗體網址 https://www.gov.hk/**\n- `https://www.swd.gov.hk/tc/b/` 及 https://www.swd.gov.hk/tc/c/(社署網頁)\n- |綜援|https://www.swd.gov.hk/tc/d/|\n- 官網https://www.gov.hk/tc/[社署](https://www.swd.gov.hk/tc/e/)',
    sources: [{name: '名稱不同的服務', url: 'https://socialservicelazypack.com/service-home-support.html'}]}};
  await page.fill('.ask-form textarea', '網址測試');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ask-log .ask-a').length === 4);
  const urls = page.locator('.ask-log article').last();
  assert.deepStrictEqual(await urls.locator('.ask-a > p a').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.target])), [
    ['https://www.swd.gov.hk/tc/pubsvc/elderly/', '_blank'],
    ['https://www.swd.gov.hk/storage/asset/section/296/tc/CSSAG102026(Chi).pdf', '_blank'],
    ['https://www.swd.gov.hk/tc/a', '_blank'],
    ['service-cssa.html', ''],
    ['service-ssa.html#how', ''],
    ['https://www.gov.hk/', '_blank'],
  ], '未加格式的網址按網域處理');
  assert.deepStrictEqual(await urls.locator('.ask-a > ul a').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.textContent])), [
    ['https://www.swd.gov.hk/tc/b/', 'https://www.swd.gov.hk/tc/b/'],
    ['https://www.swd.gov.hk/tc/c/', 'https://www.swd.gov.hk/tc/c/'],
    ['https://www.swd.gov.hk/tc/d/', 'https://www.swd.gov.hk/tc/d/'],
    ['https://www.gov.hk/tc/', 'https://www.gov.hk/tc/'],
    ['https://www.swd.gov.hk/tc/e/', '社署（另開分頁）'],
  ], '網址在 ` | ( [ 前完結，緊接的 [文字](網址) 仍是獨立連結');
  assert.deepStrictEqual(await urls.locator('.ask-a > p a[href^="service-"]').evaluateAll(as => as.map(a => a.textContent)),
    ['https://socialservicelazypack.com/service-cssa.html', '高齡津貼／長者生活津貼'], '本網站服務頁以服務名稱顯示；網站沒有的頁面照網址顯示');
  const said = await urls.locator('.ask-a').textContent();
  assert.match(said, /社署網頁（https:\/\/www\.swd\.gov\.hk\/tc\/pubsvc\/elderly\/）。指引/, '中文括號留在網址外');
  assert.match(said, /另見 \(https:\/\/www\.swd\.gov\.hk\/tc\/a\)\. 服務頁/, '多出的右括號及句號不屬網址');
  assert.match(said, /可疑：https:\/\/evil\.example\/x /, '可疑網域照字顯示');
  assert.strictEqual(await urls.locator('.ask-a strong a[href="https://www.gov.hk/"]').count(), 1, '粗體內的網址亦成連結');
  assert.deepStrictEqual(await urls.locator('.ask-sources a').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.textContent, a.target])),
    [['service-home-support.html', '名稱不同的服務', '']], '以服務頁網址對應服務');
  assert.strictEqual(await urls.locator('a[href="need.html"]').count(), 0, '有來源時不顯示按需要找服務提示');

  // 以網址對應的服務，答案用伺服器的名稱提及時，亦列為答案提及的服務
  reply = {status: 200, body: {answer: '可考慮**家居支援服務**；如日間需要人照顧，可申請**長者日間護理服務**。', sources: [
    {name: '家居支援服務', url: 'https://socialservicelazypack.com/service-home-support.html'},
    {name: '長者日間護理服務', url: 'https://socialservicelazypack.com/service-daycare.html'}]}};
  await page.fill('.ask-form textarea', '名稱測試');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ask-log .ask-a').length === 5);
  const both = page.locator('.ask-log article').last();
  assert.match(await both.locator('.ask-sources > p').textContent(), /答案提及的服務/);
  assert.deepStrictEqual(await both.locator('.ask-sources a').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.textContent])),
    [['service-home-support.html', '家居支援服務'], ['service-daycare.html', '長者日間護理服務']], '兩項服務都列出');

  // 由瀏覽器快取返回而紀錄沒有變：對話停在原來位置，不跳到最底
  const logBox = page.locator('.ask-log');
  assert.strictEqual(await logBox.evaluate(l => { l.scrollTop = 0; return l.scrollHeight > l.clientHeight; }), true, '紀錄需可捲動，測試才有意義');
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true})));
  await page.waitForTimeout(300);
  assert.strictEqual(await logBox.evaluate(l => l.scrollTop), 0, '快取返回後紀錄位置不變');

  // 對話樣式：問題在右、答案在左。「可以再問」只在最新答案下出現；性質相近的服務（社區照顧）先問分別
  const [qBox, aBox] = await Promise.all(['.ask-q', '.ask-a'].map(s => both.locator(s).boundingBox()));
  assert(qBox.x > aBox.x && qBox.x + qBox.width > aBox.x + aBox.width, '問題在右、答案在左');
  assert.strictEqual(await page.locator('.ask-more').count(), 1, '只在最新答案下出現');
  assert.deepStrictEqual(await page.locator('.ask-more button').allTextContents(), ['家居支援服務同長者日間護理中心／單位有咩分別？', '家居支援服務點申請？', '長者日間護理中心／單位點申請？'], '性質相近的服務問分別，再各問申請');
  // 按「可以再問」：即時發問，等候時顯示「AI 正在回覆」；連同最近兩段有答案的對話送出。
  // 輸入框內未送出的文字保留；焦點在輸入框，按 Shift+Tab 回到最新的跟進問題
  reply = {status: 200, delay: 300, body: {answer: '可先聯絡長者地區中心申請**家居支援服務**；如需較多照顧，社工可轉介**體弱長者家居照顧服務**。', sources: [
    {name: '家居支援服務', url: 'https://socialservicelazypack.com/service-home-support.html'},
    {name: '體弱長者家居照顧服務', url: 'https://socialservicelazypack.com/service-frail-home.html'}]}};
  await page.fill('.ask-form textarea', '未送出的草稿');
  await page.getByRole('button', {name: '家居支援服務點申請？', exact: true}).click();
  await page.waitForSelector('.ask-wait');
  assert.strictEqual(await page.locator('.ask-wait').textContent(), 'AI 正在回覆', '等候提示');
  assert.strictEqual(await page.locator('.ask-more').count(), 0, '等候答案時不顯示可以再問');
  await page.waitForFunction(() => document.querySelectorAll('.ask-log .ask-a').length === 6);
  assert.strictEqual(asked.at(-1).question, '家居支援服務點申請？');
  assert.strictEqual(await page.evaluate(() => document.activeElement?.tagName), 'TEXTAREA', '按跟進問題後焦點在輸入框');
  assert.strictEqual(await page.inputValue('.ask-form textarea'), '未送出的草稿', '按跟進問題不會清走未送出的文字');
  assert.deepStrictEqual(asked.at(-1).history.map(h => h.q), ['網址測試', '名稱測試'], '只送最近兩段有答案的對話');
  assert.strictEqual(asked.at(-1).history[1].a, '可考慮**家居支援服務**；如日間需要人照顧，可申請**長者日間護理服務**。', '對話連答案原文送出');
  assert.deepStrictEqual(await page.locator('.ask-more button').allTextContents(), ['家居支援服務同體弱長者家居照顧服務有咩分別？', '體弱長者家居照顧服務點申請？'],
    '同類服務問分別；問過的問題不再列');
  await page.keyboard.press('Shift+Tab');
  assert.strictEqual(await page.evaluate(() => document.activeElement?.textContent), '體弱長者家居照顧服務點申請？', 'Shift+Tab 由輸入框回到最新的跟進問題');
  // 很長的答案只送開頭 1200 字（按字計算，第 1200 字是 emoji 亦不會切開）
  reply = {status: 200, body: {answer: '長'.repeat(1199) + '📞' + '長'.repeat(300), sources: []}};
  await page.fill('.ask-form textarea', '長答案');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ask-log .ask-a').length === 7);
  reply = {status: 200, body: {answer: '主要分別：\n\n| 項目 | 甲計劃 | 乙計劃 |\n|---|:--|--:|\n| 課程 | **資助** | 自資 |\n| 年齡 | 沒有列明 | 30 歲或以下 |\n\n|單獨一行|不是表格|\n\n|申請方法|\n| 方法 | 說明 |\n|---|---|\n| 遞交 | 網上 \\| 郵寄 |\n\n級別｜入息上限｜自付比例\n0｜$5,250｜0%\n1｜$7,875｜10%\n\n社署熱線｜2343 2255\n照顧者支援專線｜182 183', sources: []}};
  await page.fill('.ask-form textarea', '表格測試');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ask-log .ask-a').length === 8);
  assert.deepStrictEqual(asked.at(-1).history.map(h => h.q), ['家居支援服務點申請？', '長答案']);
  assert.strictEqual(asked.at(-1).history[1].a, '長'.repeat(1199) + '📞', '很長的答案只送開頭 1200 字，不切開 emoji');
  // 表格：轉為表格，可左右捲動；沒有分隔行的直線照字顯示
  const tableTurn = page.locator('.ask-log article').last();
  const tables = tableTurn.locator('.ask-table table');
  assert.strictEqual(await tables.count(), 3, '三個表格；只有兩行電話的「｜」不成表格');
  const table = tables.nth(0);
  assert.deepStrictEqual(await table.locator('thead th').allTextContents(), ['項目', '甲計劃', '乙計劃'], '表頭');
  assert.deepStrictEqual(await table.locator('tbody th[scope=row]').allTextContents(), ['課程', '年齡'], '第一欄為每行標題');
  assert.strictEqual(await table.locator('tbody strong', {hasText: '資助'}).count(), 1, '表格內的粗體');
  assert.doesNotMatch(await table.textContent(), /\||---/, '表格不顯示直線及分隔行');
  assert.match(await tableTurn.locator('.ask-a').textContent(), /\|單獨一行\|不是表格\|/, '沒有分隔行的直線照字顯示');
  assert.strictEqual(await tableTurn.locator('.ask-table').first().evaluate(t => getComputedStyle(t).overflowX), 'auto', '表格可左右捲動');
  // 分隔行上一行才是表頭，再上一行照字顯示；格內「\|」是直線
  assert.match(await tableTurn.locator('.ask-a').textContent(), /\|申請方法\|/, '表格上面的單獨一行照字顯示');
  assert.deepStrictEqual(await tables.nth(1).locator('thead th').allTextContents(), ['方法', '說明']);
  assert.deepStrictEqual(await tables.nth(1).locator('tbody tr').first().locator('th, td').allTextContents(), ['遞交', '網上 | 郵寄'], '格內「\\|」是直線，不另分格');
  // 網站資料的「｜」寫法：第一行沒有數字，作為表頭；只有兩行而沒有表頭的照字顯示
  assert.deepStrictEqual(await tables.nth(2).locator('thead th').allTextContents(), ['級別', '入息上限', '自付比例']);
  assert.deepStrictEqual(await tables.nth(2).locator('tbody th[scope=row]').allTextContents(), ['0', '1']);
  assert.match(await tableTurn.locator('.ask-a').textContent(), /社署熱線｜2343 2255照顧者支援專線｜182 183/, '兩行電話照字顯示');

  // 答案提及的服務：同一段字只算最長的名稱，按提及先後排列；合併名稱只寫其中一部分亦算
  const askNow = async (question, body) => {
    reply = {status: 200, body};
    await page.fill('.ask-form textarea', question);
    await page.keyboard.press('Enter');
    await page.waitForFunction(q => { const last = [...document.querySelectorAll('.ask-log article')].at(-1);
      return last?.querySelector('.ask-q')?.textContent.endsWith(q) && !!last.querySelector('.ask-a'); }, question);
    return page.locator('.ask-log article').last();
  };
  const pageOf = id => `https://socialservicelazypack.com/service-${id}.html`;
  let turn = await askNow('子女照顧測試', {answer: '如家長暫時未能照顧子女，社工可轉介**寄養服務**或**兒童住宿照顧服務**。', sources: [
    {name: '兒童住宿照顧服務', url: pageOf('fam-rcc')}, {name: '寄養服務', url: pageOf('fam-foster')}, {name: '殘疾人士住宿照顧服務', url: pageOf('rehab-residential')}]});
  assert.deepStrictEqual(await turn.locator('.ask-sources a').allTextContents(), ['寄養服務', '兒童住宿照顧服務'], '按提及先後排列；答案沒有提及的「殘疾人士住宿照顧服務」不列出');
  assert.deepStrictEqual(await turn.locator('.ask-more button').allTextContents(), ['寄養服務同兒童住宿照顧服務有咩分別？', '寄養服務點申請？', '兒童住宿照顧服務點申請？']);
  turn = await askNow('劏房測試', {answer: '輪候期間，可申請**簡約公屋**或**過渡性房屋**。', sources: [
    {name: '公共租住房屋（公屋）申請', url: pageOf('housing-prh')}, {name: '簡約公屋', url: pageOf('housing-lph')}, {name: '過渡性房屋', url: pageOf('housing-th')}]});
  assert.deepStrictEqual(await turn.locator('.ask-sources a').allTextContents(), ['簡約公屋', '過渡性房屋'], '「簡約公屋」不算提及「公屋」');
  assert.deepStrictEqual(await turn.locator('.ask-more button').allTextContents(), ['簡約公屋同過渡性房屋有咩分別？', '簡約公屋點申請？', '過渡性房屋點申請？']);
  turn = await askNow('長者津貼測試', {answer: '可考慮**長者生活津貼**；如入息及資產較低，亦可申請**綜援**。', sources: [
    {name: '綜合社會保障援助（綜援）計劃', url: pageOf('socsec-cssa')}, {name: '高齡津貼／長者生活津貼', url: pageOf('ssa')}]});
  assert.deepStrictEqual(await turn.locator('.ask-sources a').allTextContents(), ['高齡津貼／長者生活津貼', '綜合社會保障援助（綜援）計劃'], '合併名稱只寫其中一部分亦算提及');
  assert.deepStrictEqual(await turn.locator('.ask-more button').allTextContents(), ['高齡津貼／長者生活津貼同綜援有咩分別？', '高齡津貼／長者生活津貼點申請？', '綜援點申請？'], '不同範疇但性質相近，亦問分別');
  turn = await askNow('書簿及熱線測試', {answer: '如遇家庭危機，可致電**向晴熱線 18288**。中學生可申請**學校書簿津貼、學生車船津貼及上網費津貼**；應考文憑試可申請**香港中學文憑考試考試費減免**。', sources: [
    {name: '家庭危機支援中心（向晴軒）', url: pageOf('fam-fcsc')}, {name: '學校書簿津貼、學生車船津貼及上網費津貼', url: pageOf('edu-school-grants')}, {name: '香港中學文憑考試考試費減免', url: pageOf('edu-dse')}]});
  assert.deepStrictEqual(await turn.locator('.ask-more button').allTextContents(), ['學校書簿津貼、學生車船津貼及上網費津貼點申請？', '香港中學文憑考試考試費減免點申請？'],
    '危機及情緒支援熱線一類不列；互相配合的同範疇服務不問分別');
  // 伺服器以簡稱列出服務並附官方網址（例如「綜援」），亦算提及，連到本網站服務頁
  turn = await askNow('簡稱測試', {answer: '可申請**家居支援服務**；如經濟有困難，亦可申請**綜援**。', sources: [
    {name: '家居支援服務', url: pageOf('home-support')}, {name: '綜援', url: 'https://www.swd.gov.hk/tc/pubsvc/socsecu/comprehens/cssa/'}]});
  assert.deepStrictEqual(await turn.locator('.ask-sources a').allTextContents(), ['家居支援服務', '綜援'], '以簡稱列出的服務亦算提及');
  assert.match(await turn.locator('.ask-sources a', {hasText: '綜援'}).getAttribute('href'), /service-socsec-cssa\.html$/, '簡稱連到本網站服務頁');
  assert.deepStrictEqual(await turn.locator('.ask-more button').allTextContents(), ['綜援點申請？'], '跟進問題包括以簡稱列出的服務；問過的「家居支援服務點申請？」不再列');
  // 一般用語（例如地址中的「訓練中心」）不算提及服務
  turn = await askNow('地址測試', {answer: '可申請**為低收入的殘疾人士照顧者提供生活津貼計劃**，辦事處在戴麟趾夫人訓練中心。', sources: [
    {name: '為低收入的殘疾人士照顧者提供生活津貼計劃', url: pageOf('rehab-alcpd')}, {name: '早期教育及訓練中心', url: pageOf('rehab-eetc')}]});
  assert.deepStrictEqual(await turn.locator('.ask-sources a').allTextContents(), ['為低收入的殘疾人士照顧者提供生活津貼計劃'], '「訓練中心」不算提及早期教育及訓練中心');
  // 「｜」表格：表頭有年份或金額仍是表頭；前後加「｜」及有分隔行的寫法亦成表格；有「｜」的標題行仍顯示為標題
  turn = await askNow('表頭測試', {answer: '### 申請資格｜入息限額\n\n2026/27 學年最高資助｜金額\n學費助學金｜$96,900\n學習開支助學金｜$9,370\n\n住戶人數（2026 年）｜領 $2,500 的月入上限｜領 $1,875 的月入上限\n1 人｜$25,000｜$31,300\n2 人｜$33,900｜$42,400\n\n｜項目｜甲計劃｜乙計劃｜\n｜---｜---｜---｜\n｜年齡上限｜沒有｜30 歲｜', sources: []});
  const wideTables = turn.locator('.ask-table table');
  assert.strictEqual(await wideTables.count(), 3, '三個「｜」表格');
  assert.deepStrictEqual(await wideTables.nth(0).locator('thead th').allTextContents(), ['2026/27 學年最高資助', '金額'], '表頭有年份');
  assert.deepStrictEqual(await wideTables.nth(1).locator('thead th').allTextContents(), ['住戶人數（2026 年）', '領 $2,500 的月入上限', '領 $1,875 的月入上限'], '表頭有金額');
  assert.deepStrictEqual(await wideTables.nth(2).locator('thead th').allTextContents(), ['項目', '甲計劃', '乙計劃'], '前後加「｜」不多出空欄');
  assert.deepStrictEqual(await wideTables.nth(2).locator('tbody tr').allTextContents(), ['年齡上限沒有30 歲'], '分隔行不顯示');
  assert.strictEqual(await turn.locator('.ask-a strong', {hasText: '申請資格｜入息限額'}).count(), 1, '有「｜」的標題行仍顯示為標題');
  assert.doesNotMatch(await turn.locator('.ask-a').textContent(), /###/);

  // 錯誤：顯示原因，並把問題放回輸入框
  reply = {status: 429, body: {detail: 'Too many requests'}};
  await page.fill('.ask-form textarea', '第二條問題');
  await page.locator('.ask-form button[type=submit]').click();
  await page.waitForSelector('.ask-error');
  assert.match(await page.locator('.ask-error').last().textContent(), /一分鐘/);
  assert.strictEqual(await page.evaluate(() => document.activeElement?.tagName), 'TEXTAREA', '按發問後焦點留在輸入框');
  assert.strictEqual(await page.inputValue('.ask-form textarea'), '第二條問題');
  reply = 'offline';
  await page.locator('.ask-form button[type=submit]').click();
  await page.waitForFunction(() => document.querySelectorAll('.ask-error').length === 2);
  assert.match(await page.locator('.ask-error').last().textContent(), /未能連接/);

  // 手機：面板不令頁面橫向捲動，頁尾最後一行不被掣蓋住
  await page.setViewportSize({width: 320, height: 640});
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, '320px 無橫向捲動');
  await page.waitForFunction(() => document.querySelector('.site-footer').inert);
  const phone = await page.evaluate(() => {
    const header = document.querySelector('.care-header'), sheet = document.querySelector('.ask-panel');
    return {header: header.inert, sheet: sheet.inert, gap: sheet.getBoundingClientRect().top - header.getBoundingClientRect().bottom,
      paused: [...sheet.parentElement.children].filter(el => el !== header && el !== sheet).every(el => el.inert)};
  });
  assert.deepStrictEqual({...phone, gap: phone.gap >= 0}, {header: false, sheet: false, gap: true, paused: true}, '手機：面板在選單下方，其餘頁面暫停操作');
  // 矮螢幕（手機打橫）：面板可捲動到發問掣
  await page.setViewportSize({width: 640, height: 320});
  const send = page.locator('.ask-form button[type=submit]');
  await send.scrollIntoViewIfNeeded();
  const sendBox = await send.boundingBox();
  assert(sendBox.y >= 0 && sendBox.y + sendBox.height <= 320, '矮螢幕仍可見發問掣');
  // 矮螢幕發問後，面板捲回頂部，答案在視線之內
  await page.setViewportSize({width: 740, height: 360});
  reply = {status: 200, body: {answer: '矮螢幕的答案。', sources: []}};
  await page.fill('.ask-form textarea', '矮螢幕問題');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.ask-log').textContent.includes('矮螢幕的答案。'));
  assert.strictEqual(await page.locator('.ask-panel').evaluate(p => p.scrollTop), 0, '答案出現後面板在頂部');
  await page.setViewportSize({width: 640, height: 320});
  await page.setViewportSize({width: 320, height: 640});
  await page.keyboard.press('Escape');
  assert.strictEqual(await page.locator('.ask-panel').isHidden(), true, '手機 Esc 收起面板');
  assert.strictEqual(await page.evaluate(() => document.querySelector('.site-footer').inert), false, '收起後頁面恢復操作');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const last = await page.locator('.site-footer p').last().boundingBox();
  const askBox = await page.locator('.ask-ball').boundingBox();
  assert(last.y + last.height <= askBox.y, '捲到底時頁尾文字在掣上方');

  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log('ask-ai: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
