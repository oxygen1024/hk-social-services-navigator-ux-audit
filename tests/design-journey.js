// The index, matching flow and service details work without any third-party embeds.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const base = new URL(process.env.SITE_BASE || 'http://localhost:8765/');
  const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}, reducedMotion:'reduce'});
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    const open = async file => {
      await page.goto(new URL(file,base).href,{waitUntil:'domcontentloaded'});
      await page.locator('[role=main] h1').waitFor();
    };
    await open('index.html');
    assert.equal(await page.locator('[role=main] .field-grid').count(),0);
    const start = page.locator('.start-actions a[href="need.html"]');
    const button = await start.boundingBox();
    assert.ok(button.height >= 60 && button.y + button.height < 844);
    assert.equal(await page.locator('.home-film iframe').count(),0);
    await page.locator('.home-film .video-poster').click();
    assert.match(await page.locator('.home-film iframe').getAttribute('src'), /youtube-nocookie.com\/embed\/NthyOsAjMiE/);
    await start.click();
    await page.getByRole('radio',{name:/屋企長者/}).check();
    await page.getByRole('button',{name:/下一步/}).click();
    await page.getByRole('checkbox',{name:/需要人照顧日常起居/}).check();
    await page.getByRole('button',{name:/下一步/}).click();
    await page.getByRole('radio',{name:'70 歲或以上'}).check();
    await page.getByRole('link',{name:'略過，直接睇結果'}).click();
    await page.locator('.match-entry').first().waitFor();
    assert.equal(new URL(page.url()).searchParams.has('age'),false);
    const cases = [['送飯','home-support'], ['書簿津貼','edu-school-grants'], ['交租','housing-ras']];
    for (const [word,id] of cases) {
      await open('index.html');
      await page.locator('#home-query').fill(word);
      await page.locator('.home-search button').click();
      assert.equal(await page.getByRole('searchbox',{name:'搜尋服務'}).inputValue(),word);
      assert.ok(await page.locator('.service-row-main[href="service-'+id+'.html"]').isVisible(),word);
      assert.ok(await page.locator('.service-row-main[href="service-'+id+'.html"] [lang=en]').isVisible(),word+': search results show the English name');
      assert.ok(!await page.locator('.catalogue-filters').evaluate(el=>el.open));
    }
    await open('index.html');
    await page.getByRole('searchbox',{name:'直接搜尋服務'}).fill('SCNAMES');
    await page.getByRole('searchbox',{name:'直接搜尋服務'}).press('Enter');
    await page.waitForURL(url=>url.searchParams.get('q')==='SCNAMES');
    await page.locator('.service-row-main', {hasText: '統一評估'}).locator('[lang=en]').first().waitFor();

    await open('services.html');
    assert.equal(await page.locator('.service-row-main [lang=en]').count(),0,'browsing without a search keeps rows short');
    await open('results.html?field=edu&need=edu-post&t=post');
    assert.equal(await page.locator('#result-edu-tsfs + [lang=en]').textContent(),'Tertiary Student Finance Scheme – Publicly-funded Programmes (TSFS)','result cards show the English name');
    assert.equal(await page.locator('#result-edu-fasp + [lang=en]').textContent(),'Financial Assistance Scheme for Post-secondary Students (FASP)');
    assert.equal(await page.locator('#result-edu-tsfs').textContent(),'資助專上課程學生資助計劃（TSFS）','result titles carry the official abbreviation');
    assert.equal(await page.locator('#result-edu-nls').textContent(),'免入息審查貸款計劃（NLSFT／NLSPS）','an abbreviation already in the name is not repeated');
    await open('results.html?field=elderly&need=break');
    assert.equal(await page.locator('#result-day-respite').textContent(),'長者日間暫託服務','no abbreviation is added where the official pages have none');
    await open('results.html?field=elderly&need=personal');
    const first = page.locator('.result-entry').first();
    assert.ok(await first.getByText('為何可能合適：').isVisible());
    const disclosure = first.locator('.result-criteria');
    await disclosure.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.ok(await disclosure.getByRole('heading',{name:'門檻（須核實）'}).isVisible());
    // 舊範疇結果的「修改答案」帶去新問卷第 1 步（2026-12-21 起）
    await page.getByRole('link',{name:'修改答案'}).click();
    await page.getByRole('heading',{level:1,name:'邊個需要幫手？'}).waitFor();
    // 新問卷由「修改答案」深連結打開第 3 步：返回上一步到第 2 步，選擇保留
    await open('need.html?who=elder&p=care&age=70%2B');
    await page.getByRole('radio',{name:'70 歲或以上'}).waitFor();
    assert.ok(await page.getByRole('radio',{name:'70 歲或以上'}).isChecked());
    await page.getByRole('link',{name:'返回上一步'}).click();
    assert.ok(await page.getByRole('checkbox',{name:/需要人照顧日常起居/}).isChecked());

    await open('field-elderly.html');
    // 範疇主頁有導覽講解，而且短片移到上半部（位於首個服務類別標題之上）
    await page.locator('.field-guide summary').click();
    assert.ok(await page.locator('.field-guide dl').isVisible(), 'field orientation guide expandable');
    await page.locator('.field-guide summary').click();
    const videoBox = await page.locator('#field-video').boundingBox();
    const firstCatBox = await page.locator('[role=main] h2').first().boundingBox();
    assert.ok(videoBox && firstCatBox && videoBox.y < firstCatBox.y, 'field video sits above service list');
    // 短片按播放才載入 YouTube 播放器（2026-12-21）：先見縮圖按鈕，按下後出現 iframe
    assert.equal(await page.locator('#field-video iframe').count(), 0);
    await page.locator('#field-video .video-poster').click();
    assert.ok(await page.locator('#field-video iframe').count());
    await open('service-ccsv.html');
    // 重點區「下一步」的頁內連結：按下後展開並捲動到相應段落
    const index = page.locator('.glance-next');
    for (const item of ['申請資格','申請步驟','收費','聯絡方法']) {
      const link=index.getByRole('link',{name:item,exact:true});
      const id = (await link.getAttribute('href')).slice(1);
      await link.click();
      assert.equal(new URL(page.url()).hash,'#'+id);
      assert.ok(await page.locator('[id="'+id+'"]').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;}),item);
    }
    for (const width of [320,390,768,1024,1440]) {
      await page.setViewportSize({width,height:844}); await open('index.html');
      await page.locator('.care-size summary').click(); await page.getByRole('button',{name:'特大',exact:true}).click();
      for(const file of ['index.html','need.html','field-family.html','results.html?field=elderly&need=personal','service-ccsv.html','list.html']) {
        await open(file);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),file+' '+width);
      }
      const summary=page.locator('.care-menu summary:visible, .wide-nav .care-group summary:visible').first();
      await summary.focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
      assert.ok(await summary.evaluate(el=>el===document.activeElement&&!el.parentElement.open));
      await page.locator('.care-size summary').click(); await page.getByRole('button',{name:'標準',exact:true}).click();
    }
    assert.deepEqual(errors,[]);
    console.log('Design journeys passed: home shortcuts, bilingual search, keyboard controls, answer editing, video and section links, responsive layout and large text.');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
