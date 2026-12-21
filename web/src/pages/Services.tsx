import {useEffect, useLayoutEffect, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Button} from '@astryxdesign/core/Button';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ArrowRightIcon} from '@heroicons/react/24/outline';
import {Banner} from '@astryxdesign/core/Banner';
import {Page, Calls, Tags, VideoCard} from '../ui';
import {SaveButton, useDistrict, DistrictSelector, UnitList, KindSelector} from '../features';
import {CATEGORIES, SERVICES, FIELDS, ROUTES, fieldUrl, serviceUrl} from '../catalog.js';
import {FIELD_GUIDES} from '../field-guides.js';
import {VIDEOS, liveVideo} from '../videos.js';
import {terms, score, coreTerms} from '../search.js';

const norm = (v: string) => v.normalize('NFKC').trim().toLowerCase();
const isSubsidised = (s: any) => s.fund.startsWith('資助') || s.fund.startsWith('免費') || s.fund === '合資格人士免費' || s.fund === '毋須供款' || s.fund === '社署服務';
const isSelfPay = (s: any) => s.fund.startsWith('自費');

function ServiceRow({s, showEnglish}: {s: any; showEnglish: boolean}) {
  return (
    <li className="service-row">
      <a className="service-row-main" href={serviceUrl(s.id)}>
        <strong className="service-row-link">{s.name}<ArrowRightIcon aria-hidden="true" /></strong>
        {showEnglish && s.en && <Text color="secondary" lang="en">{s.en}</Text>}
        <Tags s={s} />
        <Text>{s.what.replace(/\*\*/g, '')}</Text>
      </a>
      <SaveButton id={s.id} name={s.name} />
    </li>
  );
}

export default function Services() {
  const params = new URLSearchParams(location.search);
  const field = FIELDS.find(f => f.id === (document.body.dataset.field || params.get('field') || location.hash.replace(/^#field-/, '')));
  const centresOnly = document.body.dataset.view === 'centres' || params.get('view') === 'centres';
  const title = centresOnly ? '尋找就近服務中心' : field?.label || '所有服務';
  const fieldCats = CATEGORIES.filter(([, , fid]) => fid === field?.id).map(([id]) => id);
  useLayoutEffect(() => {
    const id = location.hash.slice(1);
    if (id.startsWith('cat-')) document.getElementById(id)?.scrollIntoView();
  }, []);
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') || '');
  // 搜尋字眼寫入網址，按「返回」或重新載入時保留
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (query) p.set('q', query); else p.delete('q');
    const next = location.pathname + (p.toString() ? '?' + p : '') + location.hash;
    if (next !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', next);
  }, [query]);
  const [fund, setFund] = useState('all');
  const [route, setRoute] = useState<string | null>(null);
  const [sort, setSort] = useState('category');
  const [district, setDistrict] = useDistrict();
  const [kind, setKind] = useState('all');
  const q = norm(query);
  const fullTerms = terms(query);
  const core = coreTerms(query);
  const searchTerms = q && core.length && !SERVICES.some((s: any) => score(s, fullTerms) > 0) ? core : fullTerms;
  const shown = SERVICES.filter((s: any) =>
    (!field || [s.cat, ...(s.extraCats || [])].some(cat => fieldCats.includes(cat))) &&
    (!q || score(s, searchTerms) > 0) &&
    (fund === 'all' || (fund === 'sub' ? isSubsidised(s) : isSelfPay(s))) &&
    (!route || s.route === route || s.alsoRoutes?.includes(route)));
  const filtered = q || fund !== 'all' || route;

  const fieldVideo = field && liveVideo((VIDEOS as Record<string, string>)[field.id]);
  const guide: any = field && (FIELD_GUIDES as Record<string, any>)[field.id];
  const fieldCatEntries = field ? CATEGORIES.filter(([, , fid]: string[]) => fid === field.id) : [];
  const centreFinder = (
    <VStack gap={3}>
        {!centresOnly && <Heading level={2}>尋找就近服務中心</Heading>}
        <Text>綜合家庭服務中心為區內任何有需要的個人及家庭提供服務；亦可選擇長者、青少年、殘疾人士或精神健康的地區中心。</Text>
        <KindSelector value={kind} onChange={setKind} />
        <DistrictSelector value={district} onChange={setDistrict} />
        <UnitList district={district} onClearDistrict={() => setDistrict(null)} kinds={kind === 'all' ? undefined : [kind]} />
      </VStack>
  );
  if (centresOnly) return (
    <Page current="services.html" title={title}>
      <Heading level={1}>{title}</Heading>
      {centreFinder}
      <Link href="services.html" hasUnderline>瀏覽所有服務</Link>
    </Page>
  );
  const searchInput = <TextInput type="search" label="搜尋服務" description="可以輸入服務名，或者「送飯」「交租」等日常用語。" value={query} onChange={setQuery} startIcon="search" hasClear width="100%" />;
  const filters = (
    <VStack gap={3}>
        <VStack gap={1}>
          <Text weight="bold">資助或自費</Text>
          <SegmentedControl label="資助或自費" value={fund} onChange={setFund}>
            <SegmentedControlItem value="all" label="全部" />
            <SegmentedControlItem value="sub" label="資助／免費" />
            <SegmentedControlItem value="self" label="自費" />
          </SegmentedControl>
        </VStack>
        <Selector label="申請途徑" placeholder="全部途徑" value={route} onChange={setRoute} hasClear
          options={Object.entries(ROUTES).map(([v, l]) => ({value: v, label: l as string}))} />
        <VStack gap={1}>
          <Text weight="bold">排列方式</Text>
          <SegmentedControl label="排列方式" value={sort} onChange={setSort}>
            <SegmentedControlItem value="category" label={q ? '按相關程度' : '按範疇及類別'} />
            <SegmentedControlItem value="name" label="按名稱" />
          </SegmentedControl>
        </VStack>
      </VStack>
  );
  return (
    <Page current="services.html" title={title}>
      {field ? (
        <section className={'field-hero' + (fieldVideo ? ' field-hero-video' : '')} aria-label={field.label + '簡介'}>
          <VStack gap={2} className="field-hero-head">
            <Heading level={1}>{title}</Heading>
            <Text>{field.intro}</Text>
          </VStack>
          {fieldVideo && <section id="field-video" className="field-video-slot" aria-label={field.label + '短片'}>
            <VideoCard id={fieldVideo} heading={`短片：認識${field.label}`} title={`${field.label}介紹短片`} compact note="快速了解呢個範疇幫到啲乜" />
          </section>}
          <VStack gap={3} className="field-hero-guide">
            {guide && <section className="field-guide" aria-label="呢個範疇適合邊個">
              <dl>
                <div><dt>提供俾邊個</dt><dd>{guide.who}</dd></div>
                <div><dt>啱邊啲情況用</dt><dd><ul>{guide.fits.map((t: string) => <li key={t}>{t}</li>)}</ul></dd></div>
                {fieldCatEntries.length > 0 && <div>
                  <dt>入面分邊幾類</dt>
                  <dd><nav aria-label="本範疇分類" className="field-cat-jumps">
                    {fieldCatEntries.map(([id, catLabel]: string[]) => <a key={id} href={`#cat-${id}`}>{catLabel}</a>)}
                  </nav></dd>
                </div>}
                <div><dt>唔知點開始？</dt><dd>{guide.start} 亦可以用<Link href="need.html" hasUnderline>按需要找服務</Link>逐步配對。</dd></div>
              </dl>
            </section>}
            <HStack gap={4} wrap="wrap">
              <Link href="services.html" hasUnderline>查看其他服務範疇</Link>
              <Link href="need.html" hasUnderline>按需要找服務</Link>
            </HStack>
          </VStack>
        </section>
      ) : (
        <VStack gap={2}>
          <Heading level={1}>{title}</Heading>
          <Text>按服務範疇及類別列出社署及其他政府部門的服務。按服務名稱即可查看門檻、申請步驟、收費及聯絡方法。</Text>
          {!q && <nav aria-label="服務範疇"><ul className="field-links">
            {FIELDS.map(f => <li key={f.id}><a href={fieldUrl(f.id)}>{f.label}</a></li>)}
          </ul></nav>}
        </VStack>
      )}
      {!field && !params.get('q') && <details className="field-filters directory-centres">
        <summary>想按地區找服務中心？</summary>{centreFinder}
      </details>}
      <section className="catalogue-tools" aria-label="搜尋及篩選服務">
        {!field && searchInput}
        <details className="field-filters catalogue-filters">
          <summary>篩選及排列服務{(fund !== 'all' || route || sort !== 'category') && '（已套用）'}</summary>
          <VStack gap={3}>{field && searchInput}{filters}</VStack>
        </details>
      </section>
      {filtered && <Text role="status">{shown.length ? `找到 ${shown.length} 項服務` : '未找到相關服務。'}</Text>}
      {filtered && !shown.length && <VStack gap={2}>
        <Text>可以試試：用較短的字詞或日常用語（例如「送飯」「睇醫生」「交租」），清除上方的篩選，或改用問答按需要找服務。</Text>
        <HStack gap={2} wrap="wrap" className="hero-action"><Button label="按需要找服務" variant="primary" size="lg" href="need.html" /></HStack>
      </VStack>}
      {q && sort === 'category' ? (
        <ul className="service-rows">
          {[...shown].sort((a: any, b: any) => score(b, searchTerms) - score(a, searchTerms)).map((s: any) => <ServiceRow key={s.id} s={s} showEnglish />)}
        </ul>
      ) : sort === 'name' ? (
        <ul className="service-rows">
          {[...shown].sort((a: any, b: any) => a.name.localeCompare(b.name, 'zh-HK')).map((s: any) => <ServiceRow key={s.id} s={s} showEnglish={!!q} />)}
        </ul>
      ) : (field ? [field] : FIELDS).map((f: any) => {
        const fieldCats = CATEGORIES.filter(([, , fid]: string[]) => fid === f.id);
        const inCat = (cat: string) => shown.filter((s: any) => {
          if (s.cat === cat) return true;
          return field && !fieldCats.some(([id]) => id === s.cat) && s.extraCats?.includes(cat);
        });
        if (!fieldCats.some(([cat]: string[]) => inCat(cat).length)) return null;
        return (
          <VStack key={f.id} gap={4}>
            <VStack gap={1}>
              {!field && <><Heading level={2} id={`field-${f.id}`}>{f.label}</Heading>
              <Text color="secondary">{f.intro}</Text></>}
              {f.id === 'elderly' && <Text>不少資助長者服務均須先接受<Link href={serviceUrl('assessment')} hasUnderline>安老服務統一評估</Link> (SCNAMES)。</Text>}
            </VStack>
            {fieldCats.map(([cat, title]: string[]) => {
              const items = inCat(cat);
              if (!items.length) return null;
              return (
                <VStack key={cat} gap={2}>
                  <Heading level={field ? 2 : 3} id={`cat-${cat}`}>{title}</Heading>
                  <ul className="service-rows">{items.map((s: any) => <ServiceRow key={s.id} s={s} showEnglish={!!q} />)}</ul>
                </VStack>
              );
            })}
          </VStack>
        );
      })}

      {(!field || field.id === 'elderly') && <Banner status="warning" title="懷疑長者受虐" description="可聯絡長者地區中心或綜合家庭服務中心，或致電以下熱線：" collapsible={false}>
        <VStack gap={1}>
          <Calls items={[['社署 (SWD) 熱線', '23432255', ''], ['向晴熱線', '18288', ''], ['芷若園危機熱線', '18281', '']]} />
          <Text type="supporting" color="secondary">來源：<Link href="https://www.swd.gov.hk/tc/pubsvc/elderly/cat_commsupp/serabuseelder/" hasUnderline>社署：預防及協助受虐待長者</Link>，核實日期 2026-11-23</Text>
        </VStack>
      </Banner>}
    </Page>
  );
}
