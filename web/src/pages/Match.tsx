import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {Page, Calls, useTerms} from '../ui';
import {SaveButton} from '../features';
import {serviceUrl, serviceContacts, withAbbr, TERMS} from '../catalog.js';
import {WHO, PROBLEMS, AGES, YEARS, BENEFITS, URGENCY, CARE_TARGETS, CRISIS_PROBLEMS, URGENT_PROBLEMS, match, readAnswers, startFor} from '../finder.js';

// 新問卷結果（方案 D）：三級——符合基本條件／要再確認／多數不適合；每項寫明可以得到甚麼、原因、下一步。
const SHOW = 3;
const TIER: Record<string, [string, string]> = {
  ok: ['符合基本條件', '部分服務仍須審查入息及資產。'],
  check: ['要再確認', '睇吓仲有邊啲條件要確認，唔肯定可以問社工。'],
  no: ['可能唔啱你', '展開睇原因。如果揀錯咗，可以修改答案。'],
};
const label = (list: string[][], id: string) => list.find(([v]) => v === id)?.[1];

export default function Match() {
  const a = readAnswers();
  const tiers = match(a);
  const rich = useTerms(TERMS.map(([, en]: string[]) => en));
  const back = `need.html${location.search}`;
  const crisis = a.problems.some(p => CRISIS_PROBLEMS.includes(p));
  const urgent = a.problems.some(p => URGENT_PROBLEMS.includes(p));
  const total = tiers.ok.length + tiers.check.length + tiers.no.length;
  // 體諒說話：只在較沉重的情況出現（不涉及任何資格或結果的承諾）
  const comfort = a.problems.includes('death') ? '家人離世，要處理嘅事好多，慢慢嚟，一步一步做就得。'
    : a.problems.includes('disaster') ? '遇到意外或災難，先照顧好自己同家人嘅安全，其他事可以慢慢處理。'
    : a.problems.includes('emotion') ? '你願意搵幫手已經好重要。唔使一個人頂。' : '';
  // 建議先做的一件事：有「符合基本條件」就先介紹第一項，否則先找社工
  // 已揀急事（冇錢開飯、冇地方住、災難）時，急事熱線就係第一步，唔再另外建議
  const first: any = urgent || crisis || a.urg === 'now' ? null : tiers.ok[0] ? {kind: 'service', s: tiers.ok[0].s} : total ? {kind: 'call'} : null;
  const answered = [
    label(WHO, a.who),
    a.problems.map(p => label(PROBLEMS, p)).filter(Boolean).join('、'),
    a.ct && `照顧對象：${label(CARE_TARGETS, a.ct)}`,
    a.urg && label(URGENCY, a.urg),
    a.age && label(AGES, a.age),
    a.years && `住港 ${label(YEARS, a.years)}`,
    a.ben.length && (a.ben.includes('none') ? '沒有領取津貼' : a.ben.includes('unknown') ? '' : '正在領取' + a.ben.map(b => label(BENEFITS, b)).join('、')),
  ].filter(Boolean).join('；');
  const share = () => {
    const url = location.href;
    if (navigator.share) navigator.share({title: '社福懶人包：可能適合的服務', url}).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent('社福懶人包：可能適合的服務 ' + url)}`, '_blank', 'noopener');
  };

  const card = (r: any) => {
    const s = r.s; const e = r.e;
    const contact = serviceContacts(s)[0];
    // 可以得到：資格資料的 gets；否則用援助形式；再否則只用短而完整的收費句（不用「見下表」之類引導句），最後用收費類別
    const shortCost = s.cost && s.cost.replace(/\*\*/g, '').length <= 40 && !/[：:]$|下表|如下/.test(s.cost.trim()) ? s.cost.trim().replace(/。$/, '') : '';
    const gets = e?.gets || s.aid || shortCost || s.fund;
    return (
      <article className="result-entry match-entry" key={s.id} aria-labelledby={'m-' + s.id}>
        <VStack gap={2}>
          <Heading level={3} id={'m-' + s.id}><Link href={`${serviceUrl(s.id)}?from=${encodeURIComponent(location.search)}`} hasUnderline type="inherit">{withAbbr(s)}</Link></Heading>
          <p className="match-gets"><span>可以得到</span>{rich(gets)}</p>
        </VStack>
        <VStack gap={2} className="result-reading">
          {r.ok.length > 0 && <ul className="match-reasons match-ok" aria-label="符合的條件">{r.ok.map((t: string) => <li key={t}>{t}</li>)}</ul>}
          {r.no.length > 0 && <ul className="match-reasons match-no" aria-label="不符合的條件">{r.no.map((t: string) => <li key={t}>{t}</li>)}</ul>}
          {r.check.length > 0 && <ul className="match-reasons match-check" aria-label="仲要確認">{r.check.map((t: string) => <li key={t}>{t}</li>)}</ul>}
          {r.rules?.length > 0 && <div className="match-rules"><Text weight="bold">主要條件：</Text><ul>{r.rules.map((t: string) => <li key={t}>{rich(t)}</li>)}</ul></div>}
          {r.tier !== 'no' && <Text><Text weight="bold">下一步：</Text>{rich(s.how)}</Text>}
          <HStack gap={2} wrap="wrap">
            <Button label="睇詳情" variant="secondary" href={`${serviceUrl(s.id)}?from=${encodeURIComponent(location.search)}`} />
            <SaveButton id={s.id} name={s.name} />
          </HStack>
          {r.tier !== 'no' && contact && <Calls items={[contact]} />}
        </VStack>
      </article>
    );
  };
  const section = (key: 'ok' | 'check' | 'no') => {
    const list = tiers[key];
    if (!list.length) return null;
    const [title, intro] = TIER[key];
    const head = key === 'no' ? [] : list.slice(0, SHOW);
    const rest = key === 'no' ? list : list.slice(SHOW);
    return (
      <section className={`match-tier match-tier-${key}`} aria-labelledby={'tier-' + key}>
        <Heading level={2} id={'tier-' + key}>{title}（{list.length} 項）</Heading>
        <Text color="secondary">{intro}</Text>
        <VStack gap={4}>{head.map(card)}</VStack>
        {rest.length > 0 && <details className="more-results">
          <summary>{key === 'no' ? `顯示 ${rest.length} 項及原因` : `顯示其餘 ${rest.length} 項`}</summary>
          <VStack gap={4}>{rest.map(card)}</VStack>
        </details>}
      </section>
    );
  };

  return (
    <Page current="need.html" title="可能適合你的服務">
      <HStack gap={3} wrap="wrap"><Link href={back} hasUnderline>修改答案</Link><Link href="need.html" hasUnderline>重新開始</Link></HStack>
      <VStack gap={2}>
        <Heading level={1}>可能適合你的服務</Heading>
        {answered && <Text><Text weight="bold">你的答案：</Text>{answered}</Text>}
        <Text role="status">{total > 0 && `找到 ${total} 項相關服務。`}是否合資格，最終由負責部門或社工決定。</Text>
      </VStack>
      {comfort && <Text>{comfort}</Text>}
      {a.urg === 'now' && !crisis && !urgent && <Banner status="warning" title="急需幫手？已為你將可直接聯絡及免長輪候的服務排最前" collapsible={false}>
        <Calls items={[...(a.who === 'elder' || a.problems.includes('carer') ? [['照顧者支援專線（24 小時社工接聽）', '182183', '']] : []), ['社署熱線：查詢緊急援助及轉介', '23432255', '']]} />
      </Banner>}
      {first && <aside className="match-first" aria-labelledby="match-first-title">
        <strong id="match-first-title">建議第一步</strong>
        {first.kind === 'service'
          ? <Text><Link href={`${serviceUrl(first.s.id)}?from=${encodeURIComponent(location.search)}`} hasUnderline>{withAbbr(first.s)}</Link>。{rich(first.s.how)}</Text>
          : <Text>可以先打社署熱線 <a href="tel:23432255">2343 2255</a>{a.who === 'elder' || a.problems.includes('carer') ? <>，或照顧者支援專線 <a href="tel:182183">182 183</a>（24 小時）</> : ''}，請社工幫你確認資格。</Text>}
      </aside>}
      {(crisis || urgent) && <Banner status="error" title={crisis ? '有即時危險或想傷害自己？' : a.problems.includes('disaster') && !a.problems.includes('money') && !a.problems.includes('housing') ? '遇上緊急事故或需要即時協助？' : '今日沒有食物或地方住？'} collapsible={false}>
        <Calls items={crisis
          ? [['報警或召喚救護車', '999', ''], ['「情緒通」精神健康支援（24 小時）', '18111', ''], ['向晴熱線（家庭危機，24 小時）', '18288', ''], ['芷若園（性暴力及家庭暴力，24 小時）', '18281', '']]
          : [['報警或召喚救護車', '999', ''], ['社署熱線：查詢緊急援助及轉介', '23432255', '']]} />
      </Banner>}
      {total === 0 && <Text>未找到相關服務。可以<Link href={back} hasUnderline>修改答案</Link>，或者致電以下熱線由社工了解。</Text>}
      {[tiers.ok, tiers.check, tiers.no].filter(list => list.length).length > 1 &&
        <nav className="match-jumps" aria-label="跳到配對結果">
          {(['ok', 'check', 'no'] as const).map(key => tiers[key].length > 0 &&
            <a href={`#tier-${key}`} key={key}>{TIER[key][0]}（{tiers[key].length}）</a>)}
        </nav>}
      {section('ok')}
      {section('check')}
      {section('no')}
      <section aria-labelledby="match-help"><Heading level={2} id="match-help">唔肯定？可以先搵人傾</Heading>
        <Text>以下社工可以了解你的情況，再介紹合適服務：{startFor(a.who).map((id, i) => <span key={id}>{i ? '、' : ''}<Link href={serviceUrl(id)} hasUnderline>{withAbbr({id, name: id === 'centres' ? '長者地區中心／長者鄰舍中心' : '綜合家庭服務中心'})}</Link></span>)}。</Text>
        <Calls items={[['社署熱線：查詢福利服務及轉介', '23432255', ''], ['照顧者支援專線（24 小時社工接聽）', '182183', '']]} />
      </section>
      <HStack gap={2} wrap="wrap" className="match-actions">
        <Button label="列印結果" variant="secondary" onClick={() => { document.querySelectorAll<HTMLDetailsElement>('details.more-results').forEach(d => { d.open = true; }); print(); }} />
        <Button label="用 WhatsApp 分享" variant="secondary" onClick={share} />
      </HStack>
      <Text type="supporting" color="secondary">你的答案只會放在這頁的網址內，網站不會儲存。分享網址時，對方亦會見到你揀的答案。</Text>
    </Page>
  );
}
