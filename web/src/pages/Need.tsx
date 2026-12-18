import {useEffect, useRef, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {CheckboxList, CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Page, Calls} from '../ui';
import {FIELDS, FIELD_BY_ID, NEEDS_BY_FIELD, SERVICES, serviceUrl} from '../catalog.js';
import {TRIAGE} from '../triage.js';

// 第一題用生活用語，不要求使用者先認識服務範疇名稱。次序：照顧對象，然後生活範疇。
const SITUATIONS: [string, string, string][] = [
  ['relief', '急需現金、食物或住宿', '火災或意外之後、被拖欠薪金、家人離世、突然沒有收入'],
  ['bereave', '家人離世之後', '死亡登記、火葬及撒灰、遺產、喪親情緒支援'],
  ['elderly', '長者需要照顧', '日常起居、送飯、日間照顧、暫託、院舍'],
  ['rehab', '殘疾或精神健康', '學前訓練、日間照顧、就業、住宿、照顧者支援'],
  ['youth', '兒童及青少年', '成長及情緒、課餘託管、外展、戒毒'],
  ['family', '家庭危機或兒童保護', '家庭暴力、兒童無人照顧、情緒困擾'],
  ['socsec', '生活費不夠', '綜援、傷殘津貼、緊急援助'],
  ['edu', '讀書及學費', '書簿、車船、上網費、學費、進修'],
  ['health', '看病及醫療開支', '醫療費、身體檢查、中醫、牙科、情緒及精神健康、長期病患、戒毒戒酒'],
  ['housing', '住屋', '公屋、租金、過渡性房屋'],
  ['work', '工作及收入', '在職津貼、培訓、找工作'],
  ['daily', '日常生活及優惠', '電費及煤氣費優惠、樂悠咭、殘疾人士登記證、復康巴士、平安鐘、家居維修'],
  ['diverse', '少數族裔、外傭或新來港', '語言不通、外傭被欠薪或解僱、剛來港、跨境家庭、免遣返聲請'],
  ['legal', '法律問題或權益受損', '欠薪、工傷、欠債、租務、被騙、上法庭、離婚、歧視'],
  ['support', '其他困難', '露宿、食物、法律、交通費'],
];
// 不清楚選哪一項：第 2 步改為介紹可以先了解情況的社工及熱線（毋須轉介），不再追問需要
const UNSURE = 'start';
const START: [string, string, string][] = [
  ['youth-ifs', '綜合家庭服務中心', '任何個人或家庭均可直接求助，毋須轉介。社工會與你傾談，一起商討需要的輔導、實際支援或轉介。中心按住址劃分服務範圍。'],
  ['centres', '長者地區中心／長者鄰舍中心', '涉及長者的情況，長者或家人均可直接聯絡就近中心，毋須轉介。中心社工會了解長者需要，協助申請評估及其他服務。'],
];
const START_CALLS = [['社署熱線：查詢福利服務及轉介', '23432255', ''], ['照顧者支援專線：照顧長者、殘疾人士或精神復元人士遇到困難，24 小時由社工接聽', '182183', '']];
// 新增範疇時如未加入上表，仍以範疇名稱顯示
const OPTIONS = [...SITUATIONS, ...FIELDS.filter((f: any) => !SITUATIONS.some(([id]) => id === f.id)).map((f: any) => [f.id, f.label, f.intro] as [string, string, string]),
  [UNSURE, '不清楚，想先找人商量', '由社工了解情況，再介紹合適服務'] as [string, string, string]];
const FUNDS = [['both', '資助和自費都想查看'], ['sub', '資助'], ['self', '自費'], ['unsure', '不清楚']];
// 只有設自費服務的範疇才問資助或自費
const hasSelfPay = (field: string) => SERVICES.some((s: any) => s.field === field && s.fund.startsWith('自費'));

export default function Need() {
  const q = new URLSearchParams(location.search);
  const initialField = FIELD_BY_ID[q.get('field') || ''] ? q.get('field')! : '';
  const [field, setField] = useState(initialField);
  const [needs, setNeeds] = useState<string[]>(q.getAll('need'));
  const [fund, setFund] = useState(q.get('fund') || 'both');
  const [triage, setTriage] = useState(q.get('t') || 'unsure');
  const [missing, setMissing] = useState(false);
  // 由「修改答案」返回時，直接回到第 2 步並保留選擇
  const [step, setStepState] = useState(initialField ? 2 : 1);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const needsHere = NEEDS_BY_FIELD[field] || {};
  const chosen = needs.filter(n => needsHere[n]);
  // 第 3 步「補充資料」：只在有分流題或設自費服務的範疇出現
  const askTriage = !!TRIAGE[field];
  const askFund = !!field && hasSelfPay(field);
  const total = askTriage || askFund ? 3 : 2;
  // 未選範疇時（例如重新載入後按「返回」）一律顯示第 1 步
  const shown = field ? Math.min(step, total) : 1;
  const lastStep = useRef(total);
  lastStep.current = total;

  // 每一步記入瀏覽器歷史，按「返回」會回到上一步而不是離開問卷
  useEffect(() => {
    history.replaceState({...history.state, step}, '');
    const back = (e: PopStateEvent) => {
      const to = e.state?.step || 1;
      // 按瀏覽器「下一頁」可能回到之前所選範疇的第 3 步；現在所選的範疇沒有這一步，就退回上一頁，不停在沒有顯示的一步
      if (to > lastStep.current) { history.back(); return; }
      moved.current = true; setStepState(to);
    };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    heading.current?.setAttribute('tabindex', '-1');
    if (moved.current) heading.current?.focus();
  }, [step]);
  const setStep = (n: number) => { moved.current = true; history.pushState({step: n, fromWizard: true}, ''); setStepState(n); scrollTo(0, 0); };
  const previous = () => {
    if (history.state?.fromWizard) { history.back(); return; }
    // 由「修改答案」連結或書籤直接打開第 2 步時，歷史紀錄中沒有第 1 步
    moved.current = true;
    history.replaceState({step: 1}, '', 'need.html');
    setStepState(1);
    scrollTo(0, 0);
  };
  const pickField = (v: string) => {
    if (v === 'none') return;
    if (v !== field) { setNeeds([]); setTriage('unsure'); setFund('both'); }
    setField(v); setMissing(false);
  };

  const results = (withNeeds = true) => {
    const p = new URLSearchParams({field});
    if (withNeeds) chosen.forEach(n => p.append('need', n));
    if (askFund) p.set('fund', fund);
    if (askTriage && triage !== 'unsure') p.set('t', triage);
    location.href = `results.html?${p}`;
  };
  const next1 = () => field ? setStep(2) : setMissing(true);
  const next2 = () => total === 3 ? setStep(3) : results();

  const unsure = field === UNSURE;
  const titles = ['你想搵邊方面嘅支援？', unsure ? '可以先找社工商量' : '你需要邊種幫手？', askTriage && askFund ? '最後兩個問題' : '最後一個問題'];
  return (
    <Page current="need.html" title={titles[shown - 1]}>
      <header className="question-heading">
        {shown === 1 ? <Link href="index.html" hasUnderline>返回首頁</Link> : <Link href="need.html" hasUnderline onClick={e => { e.preventDefault(); previous(); }}>返回上一步</Link>}
        <Heading level={1} ref={heading}>{titles[shown - 1]}</Heading>
        <p className="step-position">{shown === 1 ? '第 1 步' : `第 ${shown} 步，共 ${total} 步`}
          <b>{shown === 1 ? '選擇情況' : shown === 2 ? (unsure ? '先找人商量' : '選擇需要') : '補充資料'}</b>
        </p>
      </header>

      {shown === 1 && <VStack gap={4}>
        <Text>先揀一個最接近你嘅情況，下一步可以再揀幾項具體需要。</Text>
        <section className="question-panel situation-options">{/* Astryx RadioList 在未有選擇（value 為空字串）時，會把點擊的焦點轉到第一項，令手機上捲動後的第一下點擊失效；
            未選擇時改用不對應任何選項的值，避開這個轉移。 */}
        <RadioList label="選擇一項" value={field || 'none'} isRequired
          onChange={pickField}
          status={missing ? {type: 'error', message: '請先選擇一項'} : undefined}>
          {OPTIONS.map(([id, label, eg]) => <RadioListItem key={id} value={id} label={label} description={eg} />)}
        </RadioList></section>
        <HStack gap={2} className="hero-action"><Button label="下一步" variant="primary" size="lg" onClick={next1} /></HStack>
        <Text type="supporting" color="secondary">有即時危險，請致電 999。情緒困擾可致電「情緒通」18111（24 小時）。</Text>
      </VStack>}

      {shown === 2 && unsure && <VStack gap={4}>
        <Text>不清楚應選哪一項也不要緊。以下社工可以先了解你的情況，再介紹合適服務。</Text>
        {START.map(([id, name, text]) => <article className="result-entry" key={id} aria-labelledby={'start-' + id}>
          <VStack gap={2}>
            <Heading level={2} id={'start-' + id}><Link href={serviceUrl(id)} hasUnderline type="inherit">{name}</Link></Heading>
          </VStack>
          <VStack gap={2} className="result-reading">
            <Text>{text}</Text>
            <HStack gap={2} wrap="wrap">
              <Button label="了解這項服務" variant="secondary" href={serviceUrl(id)} />
              <Button label="按地區找中心" variant="ghost" href="centres.html" />
            </HStack>
          </VStack>
        </article>)}
        <section aria-labelledby="start-calls"><Heading level={2} id="start-calls">想先打電話查詢？</Heading>
          <Calls items={START_CALLS} /></section>
        <Text>亦可以<Link href="services.html" hasUnderline>搜尋服務</Link>，或者按「AI 問答」，用日常說話描述情況。</Text>
      </VStack>}

      {shown === 2 && !unsure && <VStack gap={4}>
        <Text>你選擇了：<Text weight="bold">{FIELD_BY_ID[field]?.label}</Text>。可選多於一項；不肯定可選「不清楚」。</Text>
        <section className="question-panel"><CheckboxList label="需要的協助" value={chosen} onChange={setNeeds} hasDividers>
          {Object.entries(needsHere).map(([k, v]: any) => <CheckboxListItem key={k} value={k} label={v.label} description={v.eg} />)}
        </CheckboxList></section>
        <HStack gap={2} wrap="wrap" className="hero-action"><Button label={total === 3 ? '下一步' : '查看結果'} variant="primary" size="lg" onClick={next2} /></HStack>
        <Link href="#" hasUnderline onClick={e => { e.preventDefault(); results(false); }}>略過此題，查看整個範疇的服務</Link>
        {field === 'family' && <Banner status="error" title="有即時危險？" collapsible={false}>
          <Calls items={[['報警或召喚救護車', '999', ''], ['向晴熱線（家庭危機，24 小時）', '18288', ''], ['芷若園（性暴力及家庭暴力，24 小時）', '18281', ''], ['「情緒通」精神健康支援（24 小時）', '18111', '']]} />
        </Banner>}
      </VStack>}

      {shown === 3 && <VStack gap={4}>
        <Text>答案只用來把較合適的服務排前，不肯定可選「不清楚」。</Text>
        {askTriage && <section className="question-panel"><RadioList label={TRIAGE[field].question} value={triage} onChange={setTriage}>
          {TRIAGE[field].options.map(([v, l]: string[]) => <RadioListItem key={v} value={v} label={l} />)}
        </RadioList></section>}
        {askFund && <section className="question-panel"><RadioList label="想查看資助還是自費服務？" value={fund} onChange={setFund}>
          {FUNDS.map(([v, l]) => <RadioListItem key={v} value={v} label={l} />)}
        </RadioList></section>}
        <HStack gap={2} className="hero-action"><Button label="查看結果" variant="primary" size="lg" onClick={() => results()} /></HStack>
      </VStack>}

      <Text type="supporting" color="secondary">毋須填寫姓名、身份證或病歷。答案只用作篩選顯示的服務。</Text>
    </Page>
  );
}
