import {useEffect, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {Stepper, Step} from '@astryxdesign/core/Stepper';
import {Table} from '@astryxdesign/core/Table';
import {canonicalId, contentLink, serviceUrl} from '../paths.js';
import {serviceChecked} from '../reviews.js';
import {Page, Calls, DataTable, useTerms, termsIn, VideoCard, contactLink, isWebContact} from '../ui';
import {ELIG} from '../eligibility.js';
import {ServiceDiagram} from '../diagrams';
import {CIVIL} from '../civil.js';
import {VOICES, VOICE_DO} from '../voices.js';
import {comparisonsFor} from '../comparisons.js';
import {SaveButton, useDistrict, DistrictSelector, UnitList} from '../features';
import {CATEGORIES, SERVICES, TERMS, FIELD_BY_ID, ROUTES, fieldUrl, serviceContacts, COPAY_LEVELS, urgentFor} from '../catalog.js';

// 社區券共同付款：六級（社署頁面列明 5%、8%、12%、16%、25%、40%）
function CopayChart() {
  const rows = COPAY_LEVELS.map((p, i) => ({id: p, level: i + 1, p}));
  return (
    <VStack gap={1}>
      <Text weight="bold">社區券六個共同付款級別：長者及政府分別支付的比例</Text>
      <Table data={rows} idKey="id" density="compact" columns={[
        {key: 'level', header: '級別', renderCell: (r: any) => r.level},
        {key: 'me', header: '長者支付', align: 'end', renderCell: (r: any) => <Text hasTabularNumbers>{r.p}%</Text>},
        {key: 'gov', header: '政府支付', align: 'end', renderCell: (r: any) => <Text hasTabularNumbers>{100 - r.p}%</Text>},
      ]} />
    </VStack>
  );
}

// 有地區單位名單的服務：按區顯示中心
const UNIT_KINDS: Record<string, string[]> = {centres: ['長者地區中心', '長者鄰舍中心'], ste: ['長者地區中心'], assessment: ['長者地區中心', '長者鄰舍中心']};
function NearbyUnits({kinds}: {kinds: string[]}) {
  const [district, setDistrict] = useDistrict();
  return (
    <VStack gap={2}>
      <Heading level={2}>尋找就近中心</Heading>
      <DistrictSelector value={district} onChange={setDistrict} />
      <UnitList district={district} onClearDistrict={() => setDistrict(null)} kinds={kinds} />
    </VStack>
  );
}

// 版面：上半「重點」（簡介、費用、申請途徑、電話、下一步；有短片時放右欄），
// 下半「詳細資料」分左右兩欄（左：資格及服務內容；右：申請、收費、聯絡）。
// 手機及平板為單欄，除門檻外各段預設收起，按標題展開；電腦預設展開主要段落。
const WIDE = '(min-width: 60rem)';
// 展開指定段落（目標可以是段落本身或段落內的標題）
const reveal = (id: string) => {
  const fold = document.getElementById(id)?.closest('details');
  if (fold) fold.open = true;
};
function MoreRules({label, children}: {label: string; children: any}) {
  const [open] = useState(() => window.matchMedia(WIDE).matches);
  return (
    <details className="service-fold rules-more" open={open}>
      <summary>顯示{label}</summary>
      <VStack gap={3} className="service-fold-body">{children}</VStack>
    </details>
  );
}
function Fold({title, id, anchor, primary, children}: {title: string; id?: string; anchor?: string; primary?: boolean; children: any}) {
  const [open] = useState(() => !!primary && window.matchMedia(WIDE).matches);
  return (
    <details className="service-fold" id={anchor} tabIndex={anchor ? -1 : undefined} open={open}>
      <summary><Heading level={2} id={id}>{title}</Heading></summary>
      <VStack gap={3} className="service-fold-body">{children}</VStack>
    </details>
  );
}

export default function Service() {
  // 經頁內連結或網址 # 前往收起的段落時先展開；列印時全部展開
  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      reveal(id);
      document.getElementById(id)?.scrollIntoView();
    };
    const openAll = () => document.querySelectorAll<HTMLDetailsElement>('details.service-fold, details.rules-more').forEach(d => { d.open = true; });
    fromHash();
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('beforeprint', openAll);
    return () => { window.removeEventListener('hashchange', fromHash); window.removeEventListener('beforeprint', openAll); };
  }, []);
  const q = new URLSearchParams(location.search);
  const s: any = SERVICES.find((x: any) => x.id === canonicalId(document.body.dataset.service || q.get('id')));
  const current = s?.id === 'assessment' ? 'service.html?id=assessment' : 'services.html';
  if (!s && !q.has('id') && !document.body.dataset.service) {
    return <Page current="services.html" title="服務詳情"><Heading level={1}>服務詳情</Heading>
      <Text>先選一項服務，即可查看資格、申請步驟、收費及聯絡方法。</Text><Link href="services.html" hasUnderline>瀏覽所有服務</Link></Page>;
  }
  if (!s) {
    return (
      <Page current={current} title="找不到這項服務">
        <Heading level={1}>找不到這項服務</Heading>
        <Text>連結可能有誤，請<Link href="services.html" hasUnderline>查看所有服務</Link>。</Text>
      </Page>
    );
  }
  const rawFrom = q.get('from');
  const from = rawFrom === null ? null : rawFrom.startsWith('?') ? rawFrom : '';
  const rich = useTerms(s.id === 'ccsv' ? TERMS.map(([, en]) => en) : termsIn(s.name));
  // 「資料有誤回報」：開啟頁面右下角的意見表格，並附上服務名稱
  const report = () => window.dispatchEvent(new CustomEvent('report-service', {detail: {id: s.id, name: s.name}}));
  const cat = Object.fromEntries(CATEGORIES)[s.cat];
  const others = SERVICES.filter((o: any) => o.cat === s.cat && o.id !== s.id);
  const guides = comparisonsFor(s.id);
  // 與本頁範疇相關的急難援助（緊急現金援助範疇本身的服務頁不顯示）
  const urgent = urgentFor(s);
  // 過來人提醒（官方網頁沒有寫的實用資料）：先顯示一句重點，原文及出處按開才看
  const voices: any[] = (VOICES as Record<string, any[]>)[s.id] || [];
  const bullets = (items: string[]) => <List listStyle="disc">{items.map(t => <ListItem key={t} label={<Text>{rich(t)}</Text>} />)}</List>;
  // 欄位較多的表格：手機上按 split 拆成幾個較窄的表格
  const splitTable = (rows: string[][], split?: number[][]) => split ? <>
    <div className="table-wide"><DataTable rows={rows} rich={rich} /></div>
    <div className="table-narrow">{split.map(cols => <DataTable key={cols.join()} rows={rows.map(r => cols.map(c => r[c]))} rich={rich} />)}</div>
  </> : <DataTable rows={rows} rich={rich} />;

  // 「其他名稱」只列標題以外的名稱（例如傷殘津貼的兩類津貼已在標題內）
  const otherNames = (s.alias || []).filter((a: string) => !s.name.includes(a));
  const contacts: string[][] = serviceContacts(s);
  // 「一眼睇晒」：可以得到甚麼、適合／不適合（eligibility.js，第一期 62 項）
  const elig: any = (ELIG as Record<string, any>)[s.id];
  const hasCost = !!(s.cost || s.costTable || s.chart);
  const costTitle = s.costTitle || (s.cat === 'money' ? '津貼金額' : '收費');
  // 欄數多的表格在半欄內過窄：有這類表格的段落改為橫跨兩欄
  const cols = (t?: string[][]) => (t ? t[0].length : 0);
  const wideEligibility = cols(s.eligibilityTable) > 2 || !!s.compareTable || !!s.eligibilityMore;
  const wideCost = cols(s.costTable) > 2 || !!s.limitTable;
  // 重點只顯示短的收費說明；較長的說明及金額表見「收費」一段
  const costBrief = s.cost && s.cost.replace(/\*\*/g, '').length <= 48 ? s.cost : '';
  const jump = (id: string, label: string) => <Link href={'#' + id} hasUnderline onClick={() => reveal(id)}>{label}</Link>;

  const next = (
    <section className="glance-next" aria-labelledby="next-step">
      <strong id="next-step">下一步</strong>
      <Text>{rich(s.how)}</Text>
      <HStack gap={3} wrap="wrap">
        {jump('apply', '申請步驟')}
        {hasCost && jump('cost', costTitle)}
        {jump('service-contacts', contacts.length > 1 ? `全部 ${contacts.length} 個電話` : '聯絡方法')}
      </HStack>
    </section>
  );

  // 門檻（2026-12-21 用家批准，參考 GOV.UK：大部分人都需要的資料不可收起）：
  // 人人都要符合的條件（who）一律顯示；只關乎部分人的限額表及「須留意」收在「顯示……」內（手機預設收起，電腦預設展開）
  const whoList: string[] = s.whoBoth || s.who;
  const hasTables = !!(s.eligibilityTable || s.eligibilityMore);
  const moreRules = <>
    {s.eligibilityTable && <DataTable rows={s.eligibilityTable} rich={rich} />}
    {s.eligibilityMore && <><Text>{rich(s.eligibilityMore.lead)}</Text>{s.eligibilityMore.tables.map((rows: string[][]) => <DataTable key={rows[0][0]} rows={rows} rich={rich} />)}{s.eligibilityMore.notes && bullets(s.eligibilityMore.notes)}</>}
    {s.free?.length > 0 && <><Heading level={3}>須留意</Heading>{bullets(s.free)}</>}
  </>;
  const hasMoreRules = hasTables || s.free?.length > 0;
  const moreLabel = [hasTables && '限額表', s.free?.length > 0 && ` ${s.free.length} 項須留意事項`].filter(Boolean).join('及');

  const eligibility = (
    <section className={'service-eligibility' + (wideEligibility ? ' service-span' : '')} aria-labelledby="eligibility">
      <Heading level={2} id="eligibility">門檻：誰可以使用？</Heading>
      <VStack gap={3}>
        <Text>{rich(s.rule)}</Text>
        {s.compareTable && <><DataTable rows={s.compareTable} rich={rich} /><Text>兩種津貼均須符合：</Text></>}
        {bullets(whoList)}
        {hasMoreRules && <MoreRules label={moreLabel}>{moreRules}</MoreRules>}
        <Text type="supporting" color="secondary">以上是{s.org || '社署'}網頁列明的條件，最終由負責部門、社工或服務單位核實。</Text>
      </VStack>
    </section>
  );

  const cost = hasCost && (
    <section className={wideCost ? 'service-span' : undefined}>
      <Fold id="cost" title={costTitle} primary>
        {s.cost && <Text>{rich(s.cost)}</Text>}
        {s.chart === 'copay' && <CopayChart />}
        {s.costTable && splitTable(s.costTable, s.costSplit)}
        {s.limitTable && splitTable(s.limitTable, s.limitSplit)}
        {s.costNotes && <List listStyle="disc">{s.costNotes.map((t: string) => <ListItem key={t} label={<Text>{rich(t)}</Text>} />)}</List>}
        {s.example && <Text type="supporting" color="secondary">{s.example}</Text>}
      </Fold>
    </section>
  );

  return (
    <Page current={current} title={s.name}>
      <header className="service-heading">
        <VStack gap={2}>
          {from !== null && <Link href={`results.html${from}`}>返回你的搜尋結果</Link>}
          <Breadcrumbs variant="supporting" label="目前位置">
            <BreadcrumbItem href="index.html">首頁</BreadcrumbItem>
            <BreadcrumbItem href="services.html">所有服務</BreadcrumbItem>
            <BreadcrumbItem href={fieldUrl(s.field)}>{FIELD_BY_ID[s.field].label}</BreadcrumbItem>
            <BreadcrumbItem href={`${fieldUrl(s.field)}#cat-${s.cat}`}>{cat}</BreadcrumbItem>
          </Breadcrumbs>
          <Heading level={1}>{s.name}</Heading>
          {s.en && <Text color="secondary" lang="en">{s.en}</Text>}
        </VStack>
      </header>

      <section className={'service-glance' + (s.youtube ? ' service-glance-has-video' : '')} aria-label="重點">
        <section className="glance-main">
          <Text type="large">{rich(s.what)}</Text>
          {elig && <section className="glance-summary" aria-label="一眼睇晒">
            <dl>
              <div><dt>可以得到</dt><dd>{rich(elig.gets)}</dd></div>
              {elig.okIf?.length > 0 && <div><dt>適合你，如果</dt><dd><ul>{elig.okIf.map((t: string) => <li key={t}>{t}</li>)}</ul></dd></div>}
              {elig.notFor?.length > 0 && <div><dt>不適合或須留意</dt><dd><ul>{elig.notFor.map((t: string) => <li key={t}>{t}</li>)}</ul></dd></div>}
              {elig.means === true && elig.meansNote && <div><dt>入息及資產</dt><dd>{elig.meansNote}</dd></div>}
            </dl>
          </section>}
          <dl className={'glance-facts' + (s.speed ? ' glance-facts-four' : '')}>
            <div><dt>{s.aid ? '援助形式' : '費用'}</dt><dd>{s.aid || s.fund}</dd>
              {costBrief ? <dd className="glance-note">{rich(costBrief)}</dd> : hasCost && <dd className="glance-note">{jump('cost', '查看金額')}</dd>}</div>
            <div><dt>申請途徑</dt><dd>{s.routeLabel || ROUTES[s.route]}</dd></div>
            {s.speed && <div><dt>多久有結果</dt><dd>{s.speed}</dd></div>}
            <div><dt>{isWebContact(contacts[0][1]) ? '查詢方法' : '查詢電話'}</dt>
              {contacts.length <= 2 ? <>
                <dd><a className="glance-tel" href={contactLink(contacts[0][0], contacts[0][1]).href}>{contactLink(contacts[0][0], contacts[0][1]).text}</a></dd>
                <dd className="glance-note">{contacts[0][0]}{contacts[0][2] ? `｜${contacts[0][2]}` : ''}</dd>
              </> : <dd className="glance-note">{jump('service-contacts', `按地區或單位查看 ${contacts.length} 個電話`)}</dd>}</div>
          </dl>
          {s.contactJump && <Link href="#service-contacts" hasUnderline onClick={() => reveal('service-contacts')}>{s.contactJump}</Link>}
          {voices.length > 0 && jump('voices', `過來人提醒：${voices.length} 項官方網頁沒有寫的事`)}
          {s.youtube && next}
          <HStack gap={2} wrap="wrap"><SaveButton id={s.id} name={s.name} /><Button label="資料有誤回報" variant="ghost" onClick={report} /></HStack>
        </section>
        <section className="glance-side">
          {s.youtube ? <VideoCard id={s.youtube} heading="短片：了解這項服務" title={`${s.name}介紹短片`} compact /> : next}
        </section>
      </section>

      <section className="service-details">
        {wideEligibility && eligibility}
        <section className="service-col" aria-label="資格及服務內容">
          {!wideEligibility && eligibility}
          <Fold id="examples" title="這項服務適合哪些人士？" primary>
            <Text>例如以下情況：</Text>
            {bullets(s.forWhom)}
          </Fold>
          <Fold id="help" title="服務如何提供幫助？" primary>
            <section className="service-help-grid">
              <section><Heading level={3}>{s.userLabel || FIELD_BY_ID[s.field].userLabel}</Heading>
                {s.elderPoints ? bullets(s.elderPoints) : <Text>{rich(s.elder)}</Text>}
              </section>
              <section><Heading level={3}>對家人／照顧者</Heading><Text>{rich(s.carer)}</Text></section>
              <section><Heading level={3}>具體服務內容</Heading>{bullets(s.helps)}</section>
            </section>
          </Fold>
        </section>
        <section className="service-col" aria-label="申請、收費及聯絡">
          <Fold id="apply" title="如何申請" primary>
            <ServiceDiagram id={s.id} />
            <Stepper activeStep={-1} orientation="vertical" label="申請步驟">
              {s.steps.map(([t, d]: string[], i: number) => <Step key={i} step={i} label={t} indicator="number"><Text>{rich(d)}</Text></Step>)}
            </Stepper>
          </Fold>
          {!wideCost && cost}
          <Fold anchor="service-contacts" title="聯絡" primary>
            <Calls items={contacts} />
            {s.hoursTable && <><Heading level={3}>服務時間</Heading><DataTable rows={s.hoursTable} rich={rich} /></>}
            {s.links.length > 0 && <List listStyle="disc">{s.links.map(([t, u]: string[]) => <ListItem key={u} label={<Link href={contentLink(u)} target={/^https?:/.test(u) ? '_blank' : undefined} rel={/^https?:/.test(u) ? 'noopener noreferrer' : undefined} hasUnderline>{t}{/^https?:/.test(u) && '（外部網站，另開分頁）'}</Link>} />)}</List>}
            {s.ask && <><Heading level={3}>致電時可查詢的問題</Heading>{bullets(s.ask)}<Text type="supporting" color="secondary">以上為建議問題，可按實際情況修改。</Text></>}
          </Fold>
        </section>
        {wideCost && cost}
        {voices.length > 0 && <section className="service-span">
          <Fold id="voices" title="過來人提醒" primary>
            <Text>官方網頁沒有寫，但辦手續前值得知道。每項一句；想知道原因及出處，可按開。</Text>
            <ul className="voice-list">{voices.map((v: any) => <li key={v.title}>
              <details className="voice-item">
                <summary>{(VOICE_DO as Record<string, string>)[v.title] || v.title}</summary>
                <div className="voice-more">
                  <Text>{rich(v.text)}</Text>
                  {v.official && <Text><Text weight="bold">與官方資料比較：</Text>{rich(v.official)}</Text>}
                  <Text type="supporting" color="secondary">來源：<Link href={v.url} target="_blank" rel="noopener noreferrer" hasUnderline>{v.source}（外部網站，另開分頁）</Link>｜{v.sourceType}｜{v.date}{v.note ? `｜${v.note}` : ''}</Text>
                </div>
              </details>
            </li>)}</ul>
            <Text type="supporting" color="secondary">以上並非官方規定，個人經驗亦因人而異。資格、金額及安排以負責部門為準。</Text>
          </Fold>
        </section>}
      </section>

      {s.policy && <Text><Text weight="bold">最新政策：</Text>{rich(s.policy[0])}<Link href={s.policy[1]} target="_blank" rel="noopener noreferrer" hasUnderline>{s.policy[2] || '施政報告原文'}</Link></Text>}

      {UNIT_KINDS[s.id] && <NearbyUnits kinds={UNIT_KINDS[s.id]} />}

      <section className="service-more" aria-label="更多資料">
        {urgent.length > 0 && <Fold id="urgent-help" title="急需現金或即時援助？">
          <Text>申請或輪候服務期間，如短時間內需要現金、食物或住宿，可查看以下援助：</Text>
          <List listStyle="disc">{urgent.slice(0, 6).map((o: any) => <ListItem key={o.id} label={<Text><Link href={serviceUrl(o.id)} hasUnderline>{o.name}</Link>：{o.aid || o.fund}，{o.routeLabel || ROUTES[o.route]}</Text>} />)}</List>
          <Link href={fieldUrl('relief')} hasUnderline>查看全部緊急現金援助</Link>
        </Fold>}

        {s.myths && <Fold id="myths" title="常見誤解">
          <Text>網上及社交媒體流傳的說法，有時引用舊數字或舊安排。以下列出常見說法，並按官方資料說明實際情況：</Text>
          <List listStyle="disc">{s.myths.map(([claim, fact]: string[]) => <ListItem key={claim} label={<Text>「{claim}」：{rich(fact)}</Text>} />)}</List>
          <Text type="supporting" color="secondary">資料來源：{s.mythSources.map(([t, u]: string[], i: number) => <span key={u}>{i > 0 && '；'}<Link href={u} target="_blank" rel="noopener noreferrer" hasUnderline>{t}</Link></span>)}。</Text>
        </Fold>}

        {guides.map((guide: any, gi: number) => <Fold key={guide.id} id={gi ? `compare-${guide.id}` : 'compare'} title={guide.title}>
          <Text>{guide.intro}</Text>
          <div className="compare-wide"><DataTable rows={guide.table} rich={rich} /></div>
          <div className="compare-cards">{guide.table[0].slice(1).map((name: string, i: number) => (
            <section key={name} className="compare-card"><Heading level={3}>{name}</Heading>
              <dl>{guide.table.slice(1).map((row: string[]) => <div key={row[0]}><dt>{row[0]}</dt><dd>{rich(row[i + 1])}</dd></div>)}</dl>
            </section>))}</div>
          <List listStyle="disc">{guide.notes.map((t: string) => <ListItem key={t} label={<Text>{rich(t)}</Text>} />)}</List>
          <Text type="supporting" color="secondary">資料來源：{guide.sources.map(([t, u]: string[], i: number) => <span key={u}>{i > 0 && '；'}<Link href={u} target="_blank" rel="noopener noreferrer" hasUnderline>{t}</Link></span>)}。最近核對日期 <time dateTime={guide.checked}>{guide.checked}</time>。</Text>
        </Fold>)}

        {CIVIL[s.id] && <Fold id="civil" title="延伸閱讀（民間資料）">
          <List listStyle="disc">{CIVIL[s.id].map(([t, org, u]) => <ListItem key={u} label={<Text><Link href={u} target="_blank" rel="noopener noreferrer" hasUnderline>{t}（外部網站，另開分頁）</Link>：{org}</Text>} />)}</List>
          <Text type="supporting" color="secondary">民間網站由其營運機構編寫，本網站已與官方資料核對；如有不同，以官方資料為準。</Text>
        </Fold>}

        {(s.note || otherNames.length > 0) && (
          <Fold title="其他資料">
            {s.note && <Text>{rich(s.note)}</Text>}
            {otherNames.length > 0 && <Text>其他名稱：{otherNames.join('、')}</Text>}
          </Fold>
        )}

        {others.length > 0 && (
          <Fold title="同類服務">
            <List listStyle="disc">{others.map((o: any) => <ListItem key={o.id} label={<Link href={serviceUrl(o.id)} hasUnderline>{o.name}</Link>} />)}</List>
          </Fold>
        )}
      </section>

      <Text type="supporting" color="secondary">
        來源：<Link href={s.source} hasUnderline>{s.sourceLabel || (s.org || '社署') + '網頁'}</Link>
        {s.source2 && <>；<Link href={s.source2[0]} hasUnderline>{s.source2[1]}</Link></>}，最近核對日期 <time dateTime={serviceChecked(s)}>{serviceChecked(s)}</time>。發現資料有錯？<Link href="#" hasUnderline onClick={e => { e.preventDefault(); report(); }}>回報資料有誤</Link>
      </Text>

      <HStack gap={2}>
        {from !== null && <Link href={`results.html${from}`} hasUnderline>返回你的搜尋結果</Link>}
        <Link href="services.html" hasUnderline>返回所有服務</Link>
      </HStack>
    </Page>
  );
}
