// 用法：cd web && npx vite build，然後 python3 -m http.server 8765 --directory docs，再 node tests/site-check.js [截圖目錄]
const { chromium } = require("playwright");
const assert = require("assert");
const base = process.env.SITE_BASE || "http://localhost:8765/";
const shots = process.argv[2];

(async () => {
  const b = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  const p = await b.newPage({ viewport: { width: 320, height: 700 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const open = async (u) => { await p.goto(base + u); await p.waitForSelector("[role=main] h1"); await p.waitForTimeout(250); };
  // 首頁應直接進入相應範疇，而非完整目錄。
  await open('index.html');
  const fieldLinks = await p.locator('.field-grid a').evaluateAll(links =>
    links.map(link => [link.getAttribute('href'), link.querySelector('strong').textContent]));
  assert.ok(fieldLinks.length >= 10);
  for (const [href, label] of fieldLinks) {
    await p.locator(`.field-grid a[href="${href}"]`).click();
    assert.strictEqual(await p.locator('h1').innerText(), label);
    assert.ok(await p.locator('[role=main] a[href^="service-"]').count());
    assert.equal(await p.getByRole('combobox', {name: '中心類型'}).count(), 0);
    await p.goBack();
  }
  await p.getByRole('link', {name: '按地區尋找綜合家庭服務中心及其他服務中心'}).click();
  assert.equal(await p.locator('h1').innerText(), '尋找就近服務中心');
  assert.ok(await p.getByRole('combobox', {name: '中心類型'}).isVisible());
  const h2s = () => p.$$eval("[role=main] h2", (h) => h.map((x) => x.textContent.trim()));
  const noOverflow = async (name) =>
    assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 320, `${name} 320px 橫向溢出`);

  for (const page of ["index.html", "need.html", "services.html"]) {
    await open(page);
    await noOverflow(page);
    if (shots) await p.screenshot({ path: `${shots}/320-${page}.png`, fullPage: true });
  }
  await open("index.html");
  assert.ok(await p.locator('a[href="tel:999"]').count(), "首頁要有 999");
  assert.ok(await p.locator("#urgent").count(), "急事求助錨點");

  const nav = p.getByRole('navigation', { name: '主選單' });
  const size = p.locator('.care-size summary');
  for (const width of [320, 390, 1440]) {
    await p.setViewportSize({width, height: 700});
    await open('index.html');
    const menu = width === 1440 ? p.locator('.care-group summary').first() : p.locator('.care-menu summary');
    assert.ok(await nav.getByRole('link', {name:'所有服務', exact:true}).isHidden());
    await menu.focus(); await p.keyboard.press('Enter');
    assert.ok(await nav.getByRole('link', {name:'所有服務', exact:true}).isVisible());
    await p.keyboard.press('Escape'); assert.ok(await nav.getByRole('link', {name:'所有服務', exact:true}).isHidden());
    // Safari 按連結時焦點不轉移（relatedTarget 為 null），選單不可因此收起
    await menu.click(); await menu.evaluate(el => el.blur());
    assert.ok(await nav.getByRole('link', {name:'所有服務', exact:true}).isVisible(), 'Safari 式失焦後選單應保持開啟');
    // 鍵盤把焦點移到選單外時仍要收起
    await menu.focus(); await p.locator('.care-name').focus();
    assert.ok(await nav.getByRole('link', {name:'所有服務', exact:true}).isHidden(), '焦點離開選單後應收起');
    const original = await p.locator('h1').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    await size.click();
    await p.getByRole('button', {name:'特大', exact:true}).click();
    assert.ok(await p.locator('h1').evaluate(el => parseFloat(getComputedStyle(el).fontSize)) > original);
    await menu.click(); await nav.getByRole('link', {name:'所有服務'}).click();
    await p.waitForSelector('h1');
    assert.ok(await size.getAttribute('aria-label') === '更改字級，目前特大');
    await p.evaluate(() => window.scrollTo(0, 600));
    await p.waitForTimeout(220);
    assert.ok(await p.locator('.care-header').evaluate(el => el.getBoundingClientRect().bottom < 0));
    await p.evaluate(() => window.scrollBy(0, -80));
    await p.waitForTimeout(220);
    assert.ok(await p.locator('.care-header').evaluate(el => Math.abs(el.getBoundingClientRect().top) < 1));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await size.click(); await p.getByRole('button', {name:'標準', exact:true}).click();
  }
  await p.setViewportSize({width:320,height:700});
  // 服務目錄及搜尋
  await open("services.html");
  const ids = await p.$$eval('[role=main] a[href^="service-"]', (as) => [...new Set(as.map((a) => new URL(a.href).pathname.split("/").pop().slice(8, -5)))]);
  // 數目由網站資料計算，新增服務毋須修改測試
  const {SERVICES} = await import(require("path").join(__dirname, "../web/src/catalog.js"));
  assert.strictEqual(ids.length, SERVICES.length, "服務目錄應收錄各範疇的服務");
  await p.getByLabel("搜尋服務").fill("社區券");
  assert.ok(await p.locator('[role=main] a[href="service-ccsv.html"]').first().isVisible(), "搜尋社區券");
  assert.strictEqual(await p.locator('[role=main] a[href="service-ssa.html"]').count(), 0, "搜尋結果只顯示相關服務");
  // 日常用語：「送飯」搵到家居支援服務；零結果時有建議
  await p.getByRole("searchbox", { name: "搜尋服務" }).fill("送飯");
  assert.ok(await p.locator('[role=main] a[href="service-home-support.html"]').first().isVisible(), "搜尋日常用語送飯");
  await p.getByRole("searchbox", { name: "搜尋服務" }).fill("老人院");
  assert.ok(await p.locator('[role=main] a[href="service-subsidised-rc.html"]').first().isVisible(), "搜尋老人院");
  await p.getByRole("searchbox", { name: "搜尋服務" }).fill("xyzabc");
  assert.ok(await p.getByText("可以試試").isVisible(), "零結果有建議");

  // 每項服務一頁：門檻先行、簡介、流程、電話
  for (const id of ids) {
    await open(`service.html?id=${id}`);
    const h = await h2s();
    assert.strictEqual(h[0], "門檻：誰可以使用？", `${id} 第一段不是門檻`);
    assert.deepStrictEqual(h.slice(1, 3), ["這項服務適合哪些人士？", "服務如何提供幫助？"], `${id} 沒有服務簡介`);
    assert.ok(h.includes("如何申請"), `${id} 沒有申請步驟`);
    // 每頁要有聯絡方法：電話；機構官方沒有公開電話的，要有官方網上聯絡表格
    assert.ok((await p.locator('[role=main] a[href^="tel:"]').count()) + (await p.locator('[role=main] a.glance-tel[href^="http"]').count()) >= 1, `${id} 沒有電話或網上聯絡表格`);
    assert.ok(!(await p.textContent("[role=main]")).includes("undefined"), `${id} 有 undefined`);
    await noOverflow(id);
    if (shots && ["home-support", "ccsv", "ssa"].includes(id)) await p.screenshot({ path: `${shots}/320-service-${id}.png`, fullPage: true });
  }
  // 辦事處的服務時間在詳細資料和比較表都要與電話一同顯示。
  for (const url of ["service.html?id=crisis-suicide", "compare.html?ids=crisis-suicide,fam-victim"]) {
    await open(url);
    const office = p.locator('[role=main] a[href="tel:23417227"]');
    assert.equal(await office.count(), 1);
    // 服務頁在手機闊度下「聯絡」一段預設收起，先展開再檢查文字
    await p.evaluate(() => document.querySelectorAll('details.service-fold').forEach((d) => { d.open = true; }));
    assert.ok((await p.locator('[role=main]').innerText()).includes("星期日及公眾假期休息"));
  }
  await open("service.html?id=home-support");
  assert.ok((await p.$$eval("[role=main] .key", (k) => k.map((x) => x.textContent.trim()))).includes("60 歲或以上"), "年齡要粗體加底線");
  assert.ok((await p.textContent("[role=main]")).includes("Home Support Services (HSS)"), "服務要有英文名");
  await open("service.html?id=frail-home");
  const body = await p.textContent("[role=main]");
  assert.ok(body.includes("長者鄰舍中心 (NEC)") && body.includes("綜合家庭服務中心 (Integrated Family Service Centre)"), "名詞首次出現要有英文");
  assert.strictEqual(body.split("(NEC)").length - 1, 1, "同一名詞英文只出一次");
  await open("service.html?id=ccsv");
  // 手機闊度下「收費」一段預設收起，經重點區的連結展開
  assert.ok(!(await p.getByText("社區券六個共同付款級別").isVisible()), "手機上收費一段預設收起");
  await p.locator('.glance-next').getByRole('link', { name: '收費', exact: true }).click();
  assert.ok(await p.getByText("社區券六個共同付款級別").isVisible(), "社區券共同付款圖");
  // 每個服務頁都有「資料有誤回報」，開啟意見表格並附服務名稱（不會提交）
  await open("service-home-support.html");
  await p.getByRole("button", { name: "資料有誤回報" }).click();
  assert.strictEqual((await p.locator("#suggestion-title").textContent()).trim(), "回報服務資料有誤", "服務資料回報表格");
  await p.keyboard.press("Escape");
  await open("service.html?id=nope");
  assert.ok(await p.getByText("找不到這項服務").first().isVisible());

  // 問答 → 結果 → 服務頁 → 返回結果 → 修改答案
  await open("need.html");
  await p.getByRole("button", { name: "下一步" }).click();
  assert.ok(await p.getByText("請先選擇一項").first().isVisible(), "未選情況要提示");
  await p.getByRole("radio", { name: "長者需要照顧" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  // 一頁一題：第 2 步才出現需要清單；瀏覽器「返回」回到第 1 步並保留選擇
  assert.strictEqual(await p.getByRole("radio", { name: "長者需要照顧" }).count(), 0, "第 2 步不再顯示第 1 題");
  await p.goBack(); await p.waitForTimeout(200);
  assert.ok(await p.getByRole("radio", { name: "長者需要照顧" }).isChecked(), "返回第 1 步要保留選擇");
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("checkbox", { name: "個人照顧" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("radio", { name: "自費", exact: true }).check();
  await p.getByRole("button", { name: "查看結果" }).click();
  await p.waitForSelector("[role=main] h2");
  const titles = await h2s();
  assert.ok(titles.includes("家居支援服務（HSS）") && titles.includes("體弱長者家居照顧服務（HCS for Frail Elderly Persons）"), titles.join());
  assert.ok(titles.includes("長者地區中心／長者鄰舍中心（DECC／NEC）"), "必定有長者中心社工");
  assert.ok(await p.getByText("暫未收錄自費上門照顧").isVisible());
  assert.ok((await p.textContent("[role=main]")).includes("為何可能合適：你選了「個人照顧」"), "結果卡顯示為何可能合適");
  assert.ok(await p.locator("details.more-results").count(), "最相關 3 項以外的服務摺埋");
  await noOverflow("results.html");
  if (shots) await p.screenshot({ path: `${shots}/320-results.png`, fullPage: true });
  await p.getByRole("link", { name: "了解這項服務" }).first().click();
  await p.waitForSelector("[role=main] h1");
  assert.strictEqual((await p.textContent("[role=main] h1")).trim(), "家居支援服務");
  await p.getByRole("link", { name: "返回你的搜尋結果" }).first().click();
  await p.waitForSelector("[role=main] h2");
  assert.deepStrictEqual(await h2s(), titles, "返回結果要同之前一樣");
  await p.getByRole("link", { name: "修改答案" }).click();
  await p.waitForSelector("[role=main] h1");
  assert.ok(await p.getByRole("checkbox", { name: "個人照顧" }).isChecked(), "修改答案要保留選擇");

  // 其他範疇：揀康復服務只顯示康復服務，並有真人聯絡途徑
  await open("need.html");
  await p.getByRole("radio", { name: "殘疾或精神健康" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("checkbox", { name: "不清楚" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("button", { name: "查看結果" }).click();
  await p.waitForSelector("[role=main] h2");
  const rehab = await h2s();
  assert.ok(rehab.includes("康復服務中央轉介系統（CRSRehab）") && !rehab.includes("家居支援服務（HSS）"), rehab.join());
  // 冇自費服務的範疇：第 2 步直接查看結果，不問資助或自費
  await open("need.html");
  await p.getByRole("radio", { name: "讀書及學費" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("checkbox", { name: /中小學書簿/ }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("radio", { name: "小學或中學" }).check();
  await p.getByRole("button", { name: "查看結果" }).click();
  await p.waitForSelector("[role=main] h2");
  assert.ok((await h2s()).includes("學校書簿津貼、學生車船津貼及上網費津貼（TA／STS／SIA）"), "教育範疇結果");
  assert.ok(!new URL(p.url()).searchParams.get("fund"), "冇自費服務的範疇不帶 fund");
  assert.strictEqual(new URL(p.url()).searchParams.get("t"), "school", "分流題答案帶到結果頁");
  // 不清楚選哪一項：第 2 步介紹毋須轉介的社工及熱線，不再追問需要；返回第 1 步保留選擇
  await open("need.html");
  await p.getByRole("radio", { name: "不清楚，想先找人商量" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.waitForSelector("#start-calls");
  assert.strictEqual((await p.textContent("[role=main] h1")).trim(), "可以先找社工商量");
  assert.deepStrictEqual(await h2s(), ["綜合家庭服務中心", "長者地區中心／長者鄰舍中心", "想先打電話查詢？"], "不清楚：綜合家庭服務中心、長者中心及熱線");
  assert.strictEqual(await p.getByRole("checkbox").count(), 0, "不清楚時不追問需要");
  for (const n of ["23432255", "182183"]) assert.ok(await p.locator(`[role=main] a[href="tel:${n}"]`).isVisible(), `熱線 ${n}`);
  assert.ok(await p.locator('[role=main] a[href="service-youth-ifs.html"]').count(), "連到綜合家庭服務頁");
  await noOverflow("need.html 不清楚");
  await p.goBack(); await p.waitForTimeout(200);
  assert.ok(await p.getByRole("radio", { name: "不清楚，想先找人商量" }).isChecked(), "返回第 1 步保留「不清楚」");
  // 按瀏覽器「下一頁」回到之前範疇的第 3 步：所選範疇沒有第 3 步，停在第 2 步；返回上一步回到第 1 步
  await open("need.html");
  await p.getByRole("radio", { name: "長者需要照顧" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.waitForSelector("text=第 3 步，共 3 步");
  await p.goBack(); await p.goBack(); await p.waitForTimeout(200);
  await p.getByRole("radio", { name: "不清楚，想先找人商量" }).check();
  await p.goForward(); await p.goForward(); await p.waitForTimeout(200);
  assert.strictEqual((await p.textContent("[role=main] h1")).trim(), "可以先找社工商量", "下一頁不會顯示不存在的第 3 步");
  assert.match(await p.textContent(".step-position"), /第 2 步，共 2 步/);
  await p.getByRole("link", { name: "返回上一步" }).click(); await p.waitForTimeout(200);
  assert.strictEqual((await p.textContent("[role=main] h1")).trim(), "你想搵邊方面嘅支援？", "返回上一步回到第 1 步");
  // 由「修改答案」打開第 2 步：返回上一步到第 1 步；改選步驟較少的範疇後按「下一頁」，不會離開問卷或停在沒有的第 3 步
  await open("results.html?field=elderly&need=personal");
  await p.getByRole("link", { name: "修改答案" }).click();
  await p.waitForSelector("text=第 2 步，共 3 步");
  await p.getByRole("button", { name: "下一步" }).click();
  await p.waitForSelector("text=第 3 步，共 3 步");
  await p.goBack(); await p.waitForTimeout(200);
  await p.getByRole("link", { name: "返回上一步" }).click(); await p.waitForTimeout(200);
  assert.strictEqual((await p.textContent("[role=main] h1")).trim(), "你想搵邊方面嘅支援？", "修改答案後返回上一步到第 1 步");
  await p.getByRole("radio", { name: "住屋" }).check();
  await p.goForward(); await p.waitForTimeout(300);
  assert.match(new URL(p.url()).pathname, /need\.html$/, "按下一頁不會離開問卷");
  assert.strictEqual((await p.textContent("[role=main] h1")).trim(), "你想搵邊方面嘅支援？", "不會停在沒有的第 3 步");
  // 重新載入後按「返回」：未選範疇時顯示第 1 步，不顯示空白的第 2 步
  await open("need.html");
  await p.getByRole("radio", { name: "長者需要照顧" }).check();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.getByRole("button", { name: "下一步" }).click();
  await p.waitForSelector("text=第 3 步，共 3 步");
  await p.reload(); await p.goBack(); await p.waitForTimeout(200);
  assert.strictEqual((await p.textContent("[role=main] h1")).trim(), "你想搵邊方面嘅支援？", "未選範疇時顯示第 1 步");
  assert.ok(!(await p.textContent("[role=main]")).includes("你選擇了：。"), "不顯示空白的第 2 步");
  // 分流題：未滿 65 歲，高齡津貼放入摺埋部分並註明原因
  await open("results.html?field=socsec&need=socsec-living&t=no");
  assert.ok(await p.locator('details.more-results h2', { hasText: "高齡津貼／長者生活津貼" }).count(), "未滿 65 歲時高齡津貼摺埋");
  assert.ok((await p.textContent("[role=main]")).includes("須留意：須年滿 65 歲或以上"), "註明不適用原因");
  // 交通費：長者、康復及學生都列出相關優惠
  await open("results.html?field=elderly&need=transport");
  assert.ok((await h2s()).includes("政府長者及合資格殘疾人士公共交通票價優惠計劃（兩蚊兩折）"), "長者交通費");
  await open("results.html?field=rehab&need=rehab-transport");
  assert.ok((await h2s()).includes("公共交通費用補貼計劃（PTFSS）"), "康復交通費");
  await open("results.html?field=edu&need=edu-transport");
  assert.ok((await h2s()).includes("港鐵學生乘車優惠計劃（學生八達通）"), "學生乘車優惠");
  // 危機需要：結果頁頂部顯示 24 小時熱線
  await open("results.html?field=family&need=family-abuse");
  assert.ok(await p.locator('[role=main] a[href="tel:18288"]').first().isVisible(), "家暴結果要即時顯示熱線");
  await open("results.html?field=socsec&need=socsec-living");
  assert.ok((await h2s()).includes("高齡津貼／長者生活津貼（OAA／OALA）"), "社會保障結果包括高齡津貼");

  // 舊連結或打錯的需要代號：須提示，不可靜靜列出整個範疇
  await open("results.html?field=elderly&need=no-such-need");
  assert.ok(await p.getByText("部分選項未能辨認").isVisible(), "未能辨認的選項要提示");
  // 舊連結沒有 field 參數：由需要推斷範疇
  await open("results.html?need=residential");
  assert.ok((await h2s()).includes("資助安老宿位"), "由需要推斷長者範疇");
  // 綜合家庭服務中心：深水埗區
  await open("services.html");
  await p.locator('.directory-centres > summary').click();
  await p.getByRole("combobox", { name: "中心類型" }).click();
  await p.getByRole("option", { name: "綜合家庭服務中心／綜合服務中心" }).click();
  await p.getByRole("combobox", { name: /地區/ }).click();
  await p.getByRole("option", { name: "深水埗區" }).click();
  assert.ok(await p.getByText(/深水埗區：\d+ 間中心/).isVisible(), "綜合家庭服務中心名單");
  // 地區篩選：選深水埗區只顯示該區中心
  await open("services.html");
  await p.locator('.directory-centres > summary').click();
  await p.getByRole("combobox", { name: /地區/ }).click();
  await p.getByRole("option", { name: "深水埗區" }).click();
  assert.ok(await p.getByText(/深水埗區：\d+ 間中心/).isVisible(), "地區中心名單");
  assert.ok((await p.locator('[role=main] a[href^="tel:2"]').count()) >= 10, "中心電話可撳");
  // 篩選：自費只顯示自費服務
  await p.locator(".catalogue-filters > summary").click();
  await p.getByRole("radio", { name: "自費", exact: true }).click();
  const selfIds = await p.$$eval('[role=main] a[href^="service-"]', (as) => [...new Set(as.map((a) => new URL(a.href).pathname.split("/").pop().slice(8, -5)))]);
  assert.ok(selfIds.includes("private-rc") && !selfIds.includes("ccsv"), selfIds.join());
  // 我的清單：收藏兩項 → 計數 → 比較
  await open("services.html");
  await p.evaluate(() => localStorage.removeItem("hkcare-my-list"));
  await open("services.html");
  const saves = p.getByRole("button", { name: /收藏至我的清單/ });
  await saves.nth(0).click(); await saves.nth(1).click();
  assert.ok((await p.locator('.care-header a[href="list.html"]').first().textContent()).includes("(2)"), "清單計數");
  await open("list.html");
  await p.getByRole("checkbox").nth(0).check(); await p.getByRole("checkbox").nth(1).check();
  await p.getByRole("link", { name: "比較所選服務" }).click();
  await p.waitForSelector("table");
  assert.strictEqual((await p.$$eval("thead th", (t) => t.length)), 3, "比較表兩項服務");
  await open("list.html");
  p.once("dialog", (d) => d.accept());
  await p.getByRole("button", { name: "清除全部" }).click();
  assert.ok(await p.getByText("清單暫時沒有服務").isVisible(), "清除全部");
  await p.getByRole('button', {name: '提供網站意見'}).click();
  assert.ok(await p.getByRole('button', {name: '提交意見'}).isDisabled());
  await p.keyboard.press('Escape');

  assert.deepStrictEqual(errors, []);
  await b.close();
  console.log("site-check: all passed");
})().catch((e) => { console.error(e); process.exit(1); });
