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
  // 首頁只在選單列出各範疇，點選後直達相應範疇。
  await open('index.html');
  const fieldLinks = await p.locator('.care-menu a[href^="field-"]').evaluateAll(links =>
    links.map(link => [link.getAttribute('href'), link.textContent]));
  assert.ok(fieldLinks.length >= 10);
  for (const [href, label] of fieldLinks) {
    if (!await p.locator('.care-menu').evaluate(el => el.open)) await p.locator('.care-menu summary').click();
    await p.locator(`.care-menu a[href="${href}"]`).click();
    assert.strictEqual(await p.locator('h1').innerText(), label);
    assert.ok(await p.locator('[role=main] a[href^="service-"]').count());
    assert.equal(await p.getByRole('combobox', {name: '中心類型'}).count(), 0);
    await p.goBack();
  }
  await open('index.html');
  await p.locator('.home-alternatives [href="centres.html"]').click();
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

  // 新問卷（方案 D，2026-12-21）：邊個 → 困難（可多選）→ 相關問題（可略過）→ 三級結果
  await open("need.html");
  await p.getByRole("button", { name: "下一步：揀困難" }).click();
  assert.ok(await p.getByText("請先選擇一項").first().isVisible(), "未選對象要提示");
  await p.getByRole("radio", { name: /屋企長者/ }).check();
  await p.getByRole("button", { name: "下一步：揀困難" }).click();
  assert.strictEqual(await p.getByRole("radio", { name: /屋企長者/ }).count(), 0, "第 2 步不再顯示第 1 題");
  await p.goBack(); await p.waitForTimeout(200);
  assert.ok(await p.getByRole("radio", { name: /屋企長者/ }).isChecked(), "返回第 1 步要保留選擇");
  await p.getByRole("button", { name: "下一步：揀困難" }).click();
  await p.getByRole("button", { name: "下一步", exact: true }).click();
  assert.ok(await p.getByText("請最少揀一項").first().isVisible(), "未揀困難要提示");
  await p.getByRole("checkbox", { name: /突然沒有錢開飯/ }).check();
  await p.getByRole("checkbox", { name: /需要人照顧日常起居/ }).check();
  await p.getByRole("button", { name: "下一步：補充資料" }).click();
  await p.waitForSelector("text=第 3 步，共 3 步");
  assert.ok(await p.getByText("點解問：").first().isVisible(), "每題講明點解問");
  await p.getByRole("radio", { name: "70 歲或以上" }).check();
  await p.getByRole("radio", { name: "7 年或以上" }).check();
  await p.getByRole("checkbox", { name: "全部都冇" }).check();
  await p.getByRole("checkbox", { name: "綜援" }).check();
  assert.ok(!(await p.getByRole("checkbox", { name: "全部都冇" }).isChecked()), "「全部都冇」與其他津貼互斥");
  await p.getByRole("checkbox", { name: "全部都冇" }).check();
  await p.getByRole("button", { name: "睇結果" }).click();
  await p.waitForSelector(".match-tier-ok");
  const url = new URL(p.url());
  assert.deepStrictEqual([url.searchParams.get("who"), url.searchParams.get("p"), url.searchParams.get("age"), url.searchParams.get("yr"), url.searchParams.get("ben")], ["elder", "money,care", "70+", "7+", "none"]);
  const ok = await p.$$eval(".match-tier-ok h3", (h) => h.map((x) => x.textContent.trim()));
  assert.ok(ok.includes("高齡津貼／長者生活津貼（OAA／OALA）"), ok.join());
  assert.ok(!ok.includes("資助安老宿位"), "要統一評估的服務不可放入「符合基本條件」");
  const no = await p.$$eval(".match-tier-no h3", (h) => h.map((x) => x.textContent.trim()));
  assert.ok(no.includes("自力更生支援計劃（SFS）"), "只限綜援人士的計劃列入「可能唔啱你」");
  assert.ok((await p.textContent(".match-tier-no")).includes("只限正在領取綜援的人士"), "列明唔啱嘅原因");
  assert.strictEqual(await p.locator(".match-first").count(), 0, "揀咗急事：急事熱線就係第一步，不另外建議");
  assert.ok(await p.locator('[role=main] a[href="tel:999"]').first().isVisible(), "急事熱線");
  assert.ok(await p.locator('[role=main] a[href="tel:23432255"]').first().isVisible(), "社署熱線");
  for (const t of ["可以得到", "主要條件", "最終由負責部門或社工決定"]) assert.ok((await p.textContent("[role=main]")).includes(t), t);
  await noOverflow("results.html 新問卷");
  if (shots) await p.screenshot({ path: `${shots}/320-match.png`, fullPage: true });
  // 結果 → 服務頁（有「一眼睇晒」）→ 修改答案保留選擇
  await p.locator(".match-tier-ok h3 a").first().click();
  await p.waitForSelector("[role=main] h1");
  assert.ok(await p.locator(".glance-summary").isVisible(), "服務頁有「一眼睇晒」");
  await p.goBack(); await p.waitForSelector(".match-tier-ok");
  await p.getByRole("link", { name: "修改答案" }).click();
  await p.waitForSelector("text=第 3 步，共 3 步");
  assert.ok(await p.getByRole("radio", { name: "70 歲或以上" }).isChecked(), "修改答案要保留選擇");
  await p.getByRole("link", { name: "返回上一步" }).click(); await p.waitForTimeout(200);
  assert.ok(await p.getByRole("checkbox", { name: /需要人照顧日常起居/ }).isChecked(), "返回第 2 步保留困難");
  // 唔知點講：介紹社工及熱線，不再追問
  await open("need.html");
  await p.getByRole("radio", { name: "我自己" }).check();
  await p.getByRole("button", { name: "下一步：揀困難" }).click();
  await p.getByRole("checkbox", { name: /唔知點講/ }).check();
  assert.strictEqual(await p.getByRole("checkbox", { checked: true }).count(), 1, "「唔知點講」與其他困難互斥");
  await p.getByRole("button", { name: "下一步", exact: true }).click();
  await p.waitForSelector("#start-calls");
  for (const n of ["23432255", "182183"]) assert.ok(await p.locator(`[role=main] a[href="tel:${n}"]`).isVisible(), `熱線 ${n}`);
  assert.ok(await p.locator('[role=main] a[href="service-youth-ifs.html"]').count(), "連到綜合家庭服務頁");
  await noOverflow("need.html 唔知點講");
  // 「唔知點講」按頁頂「返回上一步」要回到第 2 步揀困難，唔會跳返第 1 步
  await p.getByRole("link", { name: "返回上一步" }).click(); await p.waitForTimeout(200);
  assert.ok(await p.getByRole("checkbox", { name: /突然沒有錢開飯/ }).isVisible(), "唔知點講按返回上一步應回到揀困難");
  // 18 歲以下豁免居港年期：未滿 1 年的 6-17 歲小朋友，綜援及傷殘津貼不應被判「可能唔啱你」
  await open("results.html?who=child&p=money,disab&age=6-17&yr=lt1&ben=none");
  const childNo = await p.$$eval(".match-tier-no h3", (h) => h.map((x) => x.textContent.trim()));
  assert.ok(!childNo.some(t => t.includes("綜合社會保障援助") || t.includes("傷殘津貼")), "18 歲以下豁免居港年期，不應排入可能唔啱你");
  // 照顧者答「我自己」+ 18-59 歲：日間暫託不應因照顧者年齡而被判「可能唔啱你」，且跨範疇涵蓋醫療及健康照顧者資源中心
  await open("results.html?who=me&p=carer&age=18-59&yr=7%2B&ben=none");
  const carerNo = await p.$$eval(".match-tier-no h3", (h) => h.map((x) => x.textContent.trim()));
  assert.ok(!carerNo.some(t => t.includes("暫託")), "照顧者未滿 60 歲不應排除長者暫託");
  const carerCheck = await p.$$eval(".match-tier-check h3", (h) => h.map((x) => x.textContent.trim()));
  assert.ok(carerCheck.some(t => t.includes("精神復元人士照顧者資源中心")), "照顧者結果應涵蓋醫療及健康照顧者支援");
  // 方案甲：揀「屋企長者」時第 2 步先顯示長者常見情況，其餘收於展開列；第 3 步唔會問「未夠 6 歲」
  await open("need.html");
  await p.getByRole("radio", { name: /屋企長者/ }).check();
  await p.getByRole("button", { name: "下一步：揀困難" }).click();
  assert.ok(await p.locator(".more-problems > summary").isVisible(), "屋企長者第 2 步有其他情況展開列");
  await p.getByRole("checkbox", { name: /照顧長者好吃力/ }).check();
  await p.getByRole("button", { name: "下一步：補充資料" }).click();
  assert.strictEqual(await p.getByRole("radio", { name: "未夠 6 歲" }).count(), 0, "屋企長者不應問未夠 6 歲");
  // 手機以按需要找服務為第一步，主頁保留大型直版影片
  await open("index.html");
  const homeVid = await p.locator(".home-film .video-poster").boundingBox();
  const start = await p.locator(".start-actions a").boundingBox();
  assert.ok(start && start.height >= 60 && start.y + start.height < 700);
  assert.ok(homeVid && homeVid.y > start.y && homeVid.width >= 270 && Math.abs(homeVid.width/homeVid.height-9/16)<.01);
  // 醫療及健康範疇頁包含導覽講解及 182 183 照顧者支援專線
  await open("field-health.html");
  assert.ok(await p.locator(".field-guide").isVisible(), "範疇主頁要有導覽講解");
  assert.ok(await p.locator('[role=main] a[href="service-carer-line.html"]').count() >= 1, "醫療及健康範疇應列出 182 183");
  // 首頁選單按需要排先後；長者服務跨範疇包含 18 區中醫及長者醫療券
  await open("index.html");
  const topFields = await p.locator('.care-menu a[href^="field-"]' ).evaluateAll(els => els.slice(0, 5).map(e => e.textContent.trim()));
  assert.deepStrictEqual(topFields, ["緊急現金援助", "社會保障", "醫療及健康", "房屋", "長者服務"], "首頁前五個範疇應按需要排序");
  await open("field-elderly.html");
  assert.ok(await p.locator('[role=main] a[href="service-health-cmc.html"]').count() >= 1, "長者服務應列出 18 區政府資助中醫門診");
  assert.ok(await p.locator('[role=main] a[href="service-health-hcv.html"]').count() >= 1, "長者服務應列出長者醫療券");
  // 非急事：顯示「建議你先做嘅一件事」
  await open("results.html?who=elder&p=care&age=70%2B&yr=7%2B&ben=none");
  assert.ok(await p.locator(".match-first").isVisible(), "建議先做嘅一件事");
  // 冇相關問題的困難：第 2 步直接睇結果；情緒困擾顯示 24 小時熱線
  await open("need.html");
  await p.getByRole("radio", { name: "我自己" }).check();
  await p.getByRole("button", { name: "下一步：揀困難" }).click();
  await p.getByRole("checkbox", { name: /情緒/ }).check();
  const btn = p.getByRole("button", { name: "睇結果" });
  if (await btn.count()) await btn.click(); else { await p.getByRole("button", { name: "下一步：補充資料" }).click(); await p.getByRole("button", { name: "睇結果" }).click(); }
  await p.waitForSelector(".match-tier");
  assert.ok(await p.locator('[role=main] a[href="tel:18111"]').first().isVisible(), "情緒困擾要即時顯示 18111");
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
