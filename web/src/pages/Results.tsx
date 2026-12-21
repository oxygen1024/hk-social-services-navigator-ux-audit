import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {List, ListItem} from '@astryxdesign/core/List';
import {Page, Calls, Tags, useTerms} from '../ui';
import {SaveButton} from '../features';
import {TRIAGE} from '../triage.js';
import Match from './Match';
import {CATEGORIES, NEEDS, NEEDS_BY_FIELD, SERVICES, ENTRY, FIELD_BY_ID, TERMS, fieldUrl, serviceUrl, withAbbr} from '../catalog.js';

// 沒有專屬電話的服務，以 182 183 作最後一步（社署頁面：提供資訊、諮詢及轉介）
const FALLBACK = [['不知道應聯絡誰？照顧者支援專線，24 小時由社工接聽', '182183', '']];
const FALLBACK_OTHER = [['不知道應聯絡誰？社署熱線，可查詢福利服務及轉介', '23432255', '']];
// 危機需要：結果頁頂部即時顯示 24 小時熱線（號碼見社署「支援虐兒、虐待配偶／同居情侶及性暴力受害人服務」及陪我講網站）
const CRISIS = ['family-abuse', 'family-sexual', 'family-shelter', 'family-emotion'];
const FUND = {both: '資助和自費都想查看', sub: '資助', self: '自費', unsure: '不清楚'} as Record<string, string>;

export default function Results() {
  const q = new URLSearchParams(location.search);
  // 新問卷（need.html 方案 D）的結果；舊的 ?field= 連結仍用下面的範疇結果
  if (q.has('p')) return <Match />;
  // 沒有指定範疇時，由所選需要推斷；兩者皆無則請使用者先選擇
  const needField = Object.keys(NEEDS_BY_FIELD).find(f => q.getAll('need').some(n => NEEDS_BY_FIELD[f][n]));
  const field = FIELD_BY_ID[q.get('field') || ''] ? q.get('field')! : needField;
  if (!field) {
    return (
      <Page current="need.html" title="可能相關的服務">
        <Heading level={1}>可能相關的服務</Heading>
        <Text>請先<Link href="need.html" hasUnderline>選擇服務對象及所需協助</Link>，或<Link href="services.html" hasUnderline>瀏覽所有服務</Link>。</Text>
      </Page>
    );
  }
  const entry = ENTRY[field];
  const fieldCats = CATEGORIES.filter((c: string[]) => c[2] === field).map((c: string[]) => c[0]);
  const inField = SERVICES.filter((s: any) => s.field === field || (s.extraCats || []).some((c: string) => fieldCats.includes(c)));
  const picked = q.getAll('need').filter(n => NEEDS_BY_FIELD[field]?.[n]);
  // 舊連結或打錯的選項：不可靜靜忽略，須提示使用者重新選擇
  const unknown = q.getAll('need').filter(n => !NEEDS_BY_FIELD[field]?.[n]);
  const unsure = field === 'elderly' ? 'unsure' : `${field}-unsure`;
  const needs = picked;
  const specific = needs.filter(n => n !== unsure);
  const fund = q.get('fund') || 'both';
  // 排序：配對的需要越多越前；分流題答案吻合的排前、不吻合的放入摺埋部分；同分時可直接聯絡的服務排前
  const rule = TRIAGE[field];
  const answer = q.get('t') || 'unsure';
  const EASE: Record<string, number> = {direct: 3, light: 2, referral: 1, assess: 0, invite: 0};
  // 所選需要全部毋須評估時，「未接受評估」不把統一評估及長者中心排前
  const noAssessNeeded = field === 'elderly' && specific.length > 0 && !inField.some((s: any) => s.needs.some((x: string) => specific.includes(x)) && ['assess', 'invite', 'light'].includes(s.route));
  const ranked = inField.map((s: any) => {
    const matched = s.needs.filter((x: string) => needs.includes(x));
    const tri = rule && answer !== 'unsure' && !(noAssessNeeded && !matched.length) ? rule.rank(s, answer) : null;
    return {s, matched, tri, score: matched.length * 2 + (tri?.fit || 0) * 3};
  // 分流題只重排已配對需要的服務；額外加入的只限「先向社工查詢」類入口（例如長者中心、統一評估）
  }).filter(h => !picked.length || h.matched.length || h.s.id === entry || (h.tri?.fit === 1 && /entry$/.test(h.s.cat)));
  // 必定保留真人聯絡途徑（各範疇的「不清楚」入口）
  if (entry && !ranked.some(h => h.s.id === entry)) ranked.push({s: SERVICES.find((s: any) => s.id === entry), matched: [], tri: null, score: 0});
  // 資助方式：「自費（設收費減免）」等亦屬自費；選資助時自費服務排後
  const selfPay = (s: any) => +s.fund.startsWith('自費');
  ranked.sort((a, b) => +(a.tri?.fit === -1) - +(b.tri?.fit === -1)
    || (fund === 'self' ? selfPay(b.s) - selfPay(a.s) : fund === 'sub' ? selfPay(a.s) - selfPay(b.s) : 0)
    || b.score - a.score || (EASE[b.s.route] ?? 0) - (EASE[a.s.route] ?? 0));
  const hits = ranked.map(h => h.s);
  const why = new Map(ranked.map(h => [h.s.id, h]));
  // Browsing a whole field is not a personal match. Do not rank a top three without preferences.
  const fieldOnly = !picked.length && ['both','unsure'].includes(fund) && (!rule || answer === 'unsure');
  const topCount = fieldOnly ? ranked.length : Math.min(3, ranked.filter(h => h.tri?.fit !== -1).length || ranked.length);
  const reason = (s: any) => {
    const h: any = why.get(s.id);
    const parts: string[] = [];
    if (h.matched.length) parts.push(`你選了「${h.matched.map((n: string) => NEEDS[n]?.label).join('」「')}」`);
    if (h.tri?.fit === 1) parts.push(h.tri.note);
    if (!parts.length) parts.push(s.id === entry ? '不清楚從何開始時，可先由這裏的社工了解需要' : `屬於「${FIELD_BY_ID[field].label}」範疇`);
    return parts.join('；');
  };
  const needsAssess = field === 'elderly' && hits.some((s: any) => ['assess', 'light', 'invite'].includes(s.route));
  const detail = (id: string) => `${serviceUrl(id)}?from=${encodeURIComponent(location.search)}`;
  const genericNumber = field === 'elderly' || field === 'rehab' ? '182183' : '23432255';
  const needsGeneralContact = hits.some(s => !s.contacts.length || s.contacts.some(([, number]) => number === genericNumber));
  // 結果卡不加英文名詞，免得打斷閱讀
  const rich = useTerms(TERMS.map(([, en]: string[]) => en));
  const showFund = SERVICES.some((s: any) => s.field === field && s.fund.startsWith('自費'));
  const crisis = picked.some(n => CRISIS.includes(n));

  const emergency = (
    <Banner status="error" title="有即時危險？" collapsible={false}>
        <Calls items={crisis ? [['報警或召喚救護車', '999', ''], ['向晴熱線（家庭危機，24 小時）', '18288', ''], ['芷若園（性暴力及家庭暴力，24 小時）', '18281', ''], ['「情緒通」精神健康支援（24 小時）', '18111', '']] : [['報警或召喚救護車', '999', '']]} />
      </Banner>
  );

  const card = (s: any, i: number) => (
        <VStack gap={4} key={s.id}>
          <article className="result-entry" aria-labelledby={'result-' + s.id}>
            <VStack gap={2}>
              <Heading level={2} id={'result-' + s.id}><Link href={detail(s.id)} hasUnderline type="inherit">{withAbbr(s)}</Link></Heading>
              {s.en && <Text color="secondary" lang="en">{s.en}</Text>}
              {!fieldOnly && <Text><Text weight="bold">為何可能合適：</Text>{reason(s)}。</Text>}
              {why.get(s.id)?.tri?.fit === -1 && <Text color="secondary"><Text weight="bold">須留意：</Text>{why.get(s.id).tri.note}</Text>}
              <Tags s={s} />
            </VStack>
            <VStack gap={2} className="result-reading">
              <Text>{rich(s.what)}</Text>
              {picked.length > 0 && <details className="result-criteria">
                <summary>查看門檻及申請步驟</summary>
                <VStack gap={2}>
                  {s.forWhom?.[0] && <Text>例如：{s.forWhom[0]}</Text>}
                  <Heading level={3}>門檻（須核實）</Heading>
                  <List listStyle="disc">{s.who.map((w: string) => <ListItem key={w} label={<Text>{rich(w)}</Text>} />)}</List>
                  <Heading level={3}>下一步</Heading>
                  <Text>{rich(s.how)}</Text>
                </VStack>
              </details>}
              <HStack gap={2} wrap="wrap">
                <Button label="了解這項服務" variant="secondary" href={detail(s.id)} />
                <SaveButton id={s.id} name={s.name} />
                {s.id === 'centres' && <Button label="按地區找中心" variant="ghost" href="centres.html" />}
              </HStack>
              {s.contacts.some(([, n]) => n !== genericNumber || s.id === 'carer-line') && <Calls items={s.contacts.filter(([, n]) => n !== genericNumber || s.id === 'carer-line')} />}
            </VStack>
          </article>
          {i === 0 && needsAssess && (
            <aside className="assessment-note" aria-label="評估提示">
              <strong>不少資助服務須先進行評估</strong>
              <p>資助長期護理服務須先接受「安老服務統一評估」。如未曾接受評估，請先聯絡長者中心或綜合家庭服務中心社工協助申請。</p>
              <Link href={serviceUrl('assessment')} hasUnderline>了解評估程序</Link>
            </aside>
          )}
        </VStack>
  );

  return (
    <Page current="need.html" title="可能相關的服務">
      <Link href={`need.html${location.search}`}>修改答案</Link>
      <VStack gap={2}>
        <Heading level={1}>可能相關的服務</Heading>
        {!fieldOnly && <Text>你選擇了「{FIELD_BY_ID[field].label}」{needs.length > 0 && '的' + needs.map(n => '「' + NEEDS[n]?.label + '」').join('、')}{showFund && q.has('fund') && `（${FUND[fund] || '資助方式未指定'}）`}。</Text>}
        {unknown.length > 0 && <Banner status="warning" title="部分選項未能辨認" collapsible={false}
          description={`這條連結包含網站未能辨認的選項（可能是舊連結）。${picked.length ? '以下只按其餘選項列出服務' : '以下先列出整個範疇的服務'}，請按「修改答案」重新選擇所需協助。`} />}
        <Text role="status">{fieldOnly ? `${unknown.length ? '未有可用的具體需要' : '你只選了範疇'}，以下列出「${FIELD_BY_ID[field].label}」全部 ${hits.length} 項服務` :
          !picked.length ? `整個範疇共有 ${hits.length} 項服務` :
          specific.length ? `找到 ${hits.length} 項可能有用的服務` : `以下 ${hits.length} 項服務可以協助你先了解需要`}{hits.length > topCount ? `，先列出最相關的 ${topCount} 項。` : '。'}
          是否符合資格，最終須由社工或服務單位核實。</Text>
        {field === 'elderly' && fund === 'self' && <Text>本網站暫未收錄自費上門照顧機構。如欲比較自費上門照顧，可先向長者中心社工查詢。</Text>}
      </VStack>

      {crisis && emergency}
      {hits.slice(0, topCount).map(card)}
      {hits.length > topCount && <details className="more-results">
        <summary>顯示其餘 {hits.length - topCount} 項服務</summary>
        <VStack gap={4}>{hits.slice(topCount).map((s: any, i: number) => card(s, i + topCount))}</VStack>
      </details>}
      <Link href={fieldUrl(field)} hasUnderline>瀏覽「{FIELD_BY_ID[field].label}」所有服務</Link>

      {needsGeneralContact && <section aria-label="一般查詢"><Heading level={2}>不清楚應聯絡誰？</Heading>
        <Calls items={genericNumber === '182183' ? FALLBACK : FALLBACK_OTHER} /></section>}
      {!crisis && emergency}
    </Page>
  );
}
