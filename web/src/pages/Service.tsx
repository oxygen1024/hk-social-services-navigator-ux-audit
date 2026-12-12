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
import {Page, Calls, Tags, DataTable, useTerms, termsIn, VideoCard} from '../ui';
import {ServiceDiagram} from '../diagrams';
import {CIVIL} from '../civil.js';
import {comparisonsFor} from '../comparisons.js';
import {SaveButton, useDistrict, DistrictSelector, UnitList} from '../features';
import {CATEGORIES, SERVICES, TERMS, FIELD_BY_ID, fieldUrl, serviceContacts, COPAY_LEVELS} from '../catalog.js';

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
      <UnitList district={district} kinds={kinds} />
    </VStack>
  );
}

const Block = ({title, id, children}: any) => (
  <VStack gap={3} className="service-section"><Heading level={2} id={id}>{title}</Heading>{children}</VStack>
);

export default function Service() {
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
  const sections = [
    ['eligibility','申請資格'], ['examples','適合人士'], ['help','服務內容'],
    ...(s.myths ? [['myths','常見誤解']] : []), ...(guides.length ? [['compare','服務比較']] : []), ['apply','申請步驟'],
    ...((s.cost || s.costTable || s.chart) ? [['cost', s.costTitle || '收費或資助']] : []), ['service-contacts','聯絡方法'],
  ];
  const bullets = (items: string[]) => <List listStyle="disc">{items.map(t => <ListItem key={t} label={<Text>{rich(t)}</Text>} />)}</List>;
  // 欄位較多的表格：手機上按 split 拆成幾個較窄的表格
  const splitTable = (rows: string[][], split?: number[][]) => split ? <>
    <div className="table-wide"><DataTable rows={rows} rich={rich} /></div>
    <div className="table-narrow">{split.map(cols => <DataTable key={cols.join()} rows={rows.map(r => cols.map(c => r[c]))} rich={rich} />)}</div>
  </> : <DataTable rows={rows} rich={rich} />;

  // 「其他名稱」只列標題以外的名稱（例如傷殘津貼的兩類津貼已在標題內）
  const otherNames = (s.alias || []).filter((a: string) => !s.name.includes(a));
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
          <Text color="secondary" lang="en">{s.en}</Text>
        </VStack>
        <section className="service-overview" aria-label="服務簡介">
          <VStack gap={3}>
            <Text type="large">{rich(s.what)}</Text>
            <Tags s={s} />
            {s.contactJump && <Link href="#service-contacts" hasUnderline>{s.contactJump}</Link>}
            <HStack gap={2} wrap="wrap"><SaveButton id={s.id} name={s.name} /><Button label="資料有誤回報" variant="ghost" onClick={report} /></HStack>
          </VStack>
          <nav className="section-index" aria-label="本頁目錄">
            <strong>本頁目錄</strong>
            <ul>{sections.map(([id, label]) => <li key={id}><a href={'#' + id}>{label}</a></li>)}</ul>
          </nav>
        </section>
      </header>

      <section className="service-eligibility" aria-labelledby="eligibility">
        <Heading level={2} id="eligibility">門檻：誰可以使用？</Heading>
        <VStack gap={3}>
          <Text>{rich(s.rule)}</Text>
          {s.compareTable && <><DataTable rows={s.compareTable} rich={rich} /><Text>兩種津貼均須符合：</Text></>}
          <List listStyle="disc">
            {(s.whoBoth || s.who).map((w: string) => <ListItem key={w} label={<Text>{rich(w)}</Text>} />)}
          </List>
          {s.eligibilityTable && <DataTable rows={s.eligibilityTable} rich={rich} />}
          {s.eligibilityMore && <><Text>{rich(s.eligibilityMore.lead)}</Text>{s.eligibilityMore.tables.map((rows: string[][]) => <DataTable key={rows[0][0]} rows={rows} rich={rich} />)}{s.eligibilityMore.notes && bullets(s.eligibilityMore.notes)}</>}
          {s.free?.length > 0 && <><Heading level={3}>須留意</Heading>{bullets(s.free)}</>}
          <Text type="supporting" color="secondary">以上是{s.org || '社署'}網頁列明的條件，最終由負責部門、社工或服務單位核實。</Text>
        </VStack>
      </section>

      <Block id="examples" title="這項服務適合哪些人士？">
        <Text>例如以下情況：</Text>
        {bullets(s.forWhom)}
      </Block>

      <Block id="help" title="服務如何提供幫助？">
        <section className="service-help-grid">
          <section><Heading level={3}>{s.userLabel || FIELD_BY_ID[s.field].userLabel}</Heading>
            {s.elderPoints ? bullets(s.elderPoints) : <Text>{rich(s.elder)}</Text>}
          </section>
          <section><Heading level={3}>對家人／照顧者</Heading><Text>{rich(s.carer)}</Text></section>
          <section><Heading level={3}>具體服務內容</Heading>{bullets(s.helps)}</section>
        </section>
      </Block>

      <VideoCard id={s.youtube} heading="短片：了解這項服務" title={`${s.name}介紹短片`} />

      {s.myths && <Block id="myths" title="常見誤解">
        <Text>網上及社交媒體流傳的說法，有時引用舊數字或舊安排。以下列出常見說法，並按官方資料說明實際情況：</Text>
        <List listStyle="disc">{s.myths.map(([claim, fact]: string[]) => <ListItem key={claim} label={<Text>「{claim}」：{rich(fact)}</Text>} />)}</List>
        <Text type="supporting" color="secondary">資料來源：{s.mythSources.map(([t, u]: string[], i: number) => <span key={u}>{i > 0 && '；'}<Link href={u} target="_blank" rel="noopener noreferrer" hasUnderline>{t}</Link></span>)}。</Text>
      </Block>}

      {guides.map((guide: any, gi: number) => <Block key={guide.id} id={gi ? `compare-${guide.id}` : 'compare'} title={guide.title}>
        <Text>{guide.intro}</Text>
        <div className="compare-wide"><DataTable rows={guide.table} rich={rich} /></div>
        <div className="compare-cards">{guide.table[0].slice(1).map((name: string, i: number) => (
          <section key={name} className="compare-card"><Heading level={3}>{name}</Heading>
            <dl>{guide.table.slice(1).map((row: string[]) => <div key={row[0]}><dt>{row[0]}</dt><dd>{rich(row[i + 1])}</dd></div>)}</dl>
          </section>))}</div>
        <List listStyle="disc">{guide.notes.map((t: string) => <ListItem key={t} label={<Text>{rich(t)}</Text>} />)}</List>
        <Text type="supporting" color="secondary">資料來源：{guide.sources.map(([t, u]: string[], i: number) => <span key={u}>{i > 0 && '；'}<Link href={u} target="_blank" rel="noopener noreferrer" hasUnderline>{t}</Link></span>)}。最近核對日期 <time dateTime={guide.checked}>{guide.checked}</time>。</Text>
      </Block>)}

      {s.policy && <Text><Text weight="bold">最新政策：</Text>{rich(s.policy[0])}<Link href={s.policy[1]} target="_blank" rel="noopener noreferrer" hasUnderline>{s.policy[2] || '施政報告原文'}</Link></Text>}

      <Block id="apply" title="如何申請">
        <ServiceDiagram id={s.id} />
        <Stepper activeStep={-1} orientation="vertical" label="申請步驟">
          {s.steps.map(([t, d]: string[], i: number) => <Step key={i} step={i} label={t} indicator="number"><Text>{rich(d)}</Text></Step>)}
        </Stepper>
      </Block>

      {(s.cost || s.costTable || s.chart) && (
        <Block id="cost" title={s.costTitle || (s.cat === 'money' ? '津貼金額' : '收費')}>
          {s.cost && <Text>{rich(s.cost)}</Text>}
          {s.chart === 'copay' && <CopayChart />}
          {s.costTable && splitTable(s.costTable, s.costSplit)}
          {s.limitTable && splitTable(s.limitTable, s.limitSplit)}
          {s.costNotes && <List listStyle="disc">{s.costNotes.map((t: string) => <ListItem key={t} label={<Text>{rich(t)}</Text>} />)}</List>}
          {s.example && <Text type="supporting" color="secondary">{s.example}</Text>}
        </Block>
      )}
      {s.hoursTable && <Block title="服務時間"><DataTable rows={s.hoursTable} rich={rich} /></Block>}

      {UNIT_KINDS[s.id] && <NearbyUnits kinds={UNIT_KINDS[s.id]} />}

      <section id="service-contacts" tabIndex={-1} aria-label="聯絡"><Block title="聯絡">
        <Calls items={serviceContacts(s)} />
        {s.links.length > 0 && <List listStyle="disc">{s.links.map(([t, u]: string[]) => <ListItem key={u} label={<Link href={contentLink(u)} target={/^https?:/.test(u) ? '_blank' : undefined} rel={/^https?:/.test(u) ? 'noopener noreferrer' : undefined} hasUnderline>{t}{/^https?:/.test(u) && '（外部網站，另開分頁）'}</Link>} />)}</List>}
      </Block></section>

      {CIVIL[s.id] && <Block id="civil" title="延伸閱讀（民間資料）">
        <List listStyle="disc">{CIVIL[s.id].map(([t, org, u]) => <ListItem key={u} label={<Text><Link href={u} target="_blank" rel="noopener noreferrer" hasUnderline>{t}（外部網站，另開分頁）</Link>：{org}</Text>} />)}</List>
        <Text type="supporting" color="secondary">民間網站由其營運機構編寫，本網站已與官方資料核對；如有不同，以官方資料為準。</Text>
      </Block>}

      {s.ask && <Block title="致電時可查詢的問題">{bullets(s.ask)}<Text type="supporting" color="secondary">以上為建議問題，可按實際情況修改。</Text></Block>}

      {(s.note || otherNames.length > 0) && (
        <Block title="其他資料">
          {s.note && <Text>{rich(s.note)}</Text>}
          {otherNames.length > 0 && <Text>其他名稱：{otherNames.join('、')}</Text>}
        </Block>
      )}

      <Text type="supporting" color="secondary">
        來源：<Link href={s.source} hasUnderline>{s.sourceLabel || (s.org || '社署') + '網頁'}</Link>
        {s.source2 && <>；<Link href={s.source2[0]} hasUnderline>{s.source2[1]}</Link></>}，最近核對日期 <time dateTime={serviceChecked(s)}>{serviceChecked(s)}</time>。發現資料有錯？<Link href="#" hasUnderline onClick={e => { e.preventDefault(); report(); }}>回報資料有誤</Link>
      </Text>

      {others.length > 0 && (
        <Block title="同類服務">
          <List listStyle="disc">{others.map((o: any) => <ListItem key={o.id} label={<Link href={serviceUrl(o.id)} hasUnderline>{o.name}</Link>} />)}</List>
        </Block>
      )}
      <HStack gap={2}>
        {from !== null && <Link href={`results.html${from}`} hasUnderline>返回你的搜尋結果</Link>}
        <Link href="services.html" hasUnderline>返回所有服務</Link>
      </HStack>
    </Page>
  );
}
