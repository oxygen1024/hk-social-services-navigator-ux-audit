import {useEffect, useRef, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {CheckboxList, CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Page, Calls} from '../ui';
import {serviceUrl} from '../catalog.js';
import {WHO, YEARS, BENEFITS, URGENCY, CARE_TARGETS, UNSURE, problemsFor, agesFor, questionsFor, readAnswers, answersQuery} from '../finder.js';

// 新問卷（方案甲＋方案 D）：第 1 步 邊個需要幫手 → 第 2 步 按對象顯示相關困難（其餘可按展開）→ 第 3 步 相關補充問題（可略過）→ 結果。
// 一頁一個主題；每題可答「不知道」；按「返回」回到上一步（記入瀏覽器歷史）。
const START: [string, string, string][] = [
  ['youth-ifs', '綜合家庭服務中心', '任何個人或家庭均可直接求助，毋須轉介。社工會與你傾談，一起商討需要的輔導、實際支援或轉介。中心按住址劃分服務範圍。'],
  ['centres', '長者地區中心／長者鄰舍中心', '涉及長者的情況，長者或家人均可直接聯絡就近中心，毋須轉介。中心社工會了解長者需要，協助申請評估及其他服務。'],
];
const START_CALLS = [['社署熱線：查詢福利服務及轉介', '23432255', ''], ['照顧者支援專線：照顧長者、殘疾人士或精神復元人士遇到困難，24 小時由社工接聽', '182183', '']];
const DONT_KNOW = 'unknown';

const STEP2_TITLE: Record<string, string> = {
  me: '你遇到甚麼困難？',
  elder: '屋企長者（或你照顧長者時）遇到甚麼困難？',
  child: '小朋友或學生遇到甚麼困難？',
  disab: '家人（或照顧過程中）遇到甚麼困難？',
  other: '遇到甚麼困難？',
};

export default function Need() {
  const init = readAnswers();
  const [who, setWho] = useState(init.who);
  const [problems, setProblems] = useState<string[]>(init.problems);
  const [age, setAge] = useState(init.age || '');
  const [years, setYears] = useState(init.years || '');
  const [ben, setBen] = useState<string[]>(init.ben);
  const [urg, setUrg] = useState(init.urg || '');
  const [ct, setCt] = useState(init.ct || '');
  const [missing, setMissing] = useState('');
  // 由結果頁「修改答案」返回時，直接回到第 3 步（或第 2 步）
  const [step, setStepState] = useState(init.problems.length ? 3 : init.who ? 2 : 1);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // 揀「唔知點講」後要按掣先轉去社工介紹，唔會一剔就跳走
  const [talk, setTalk] = useState(false);
  const unsure = problems.includes(UNSURE) && talk;
  const asks = questionsFor(problems, who);
  const hasQuestions = !unsure && (asks.age || asks.years || asks.ben || asks.careTarget || asks.urgency);
  // 未揀困難前先假設有第 3 步；揀咗之後如果冇相關問題就只有 2 步
  const total = unsure ? 2 : (!problems.length || hasQuestions) ? 3 : 2;
  const shown = !who ? 1 : !problems.length ? Math.min(step, 2) : Math.min(step, total);

  const {primary, more} = problemsFor(who);
  const hasMoreSelected = more.some(([id]) => problems.includes(id));
  const onlyCarer = problems.length === 1 && problems[0] === 'carer';
  const ageOptions = agesFor(who, onlyCarer ? ct : '');

  useEffect(() => {
    history.replaceState({...history.state, step}, '');
    const back = (e: PopStateEvent) => { moved.current = true; setStepState(e.state?.step || 1); };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    heading.current?.setAttribute('tabindex', '-1');
    if (moved.current) heading.current?.focus();
  }, [step]);
  const setStep = (n: number) => { moved.current = true; history.pushState({step: n, fromWizard: true}, ''); setStepState(n); scrollTo(0, 0); };
  const previous = () => {
    if (unsure) { moved.current = true; setTalk(false); scrollTo(0, 0); return; }
    if (history.state?.fromWizard) { history.back(); return; }
    moved.current = true; const n = Math.max(1, shown - 1);
    history.replaceState({step: n}, '', 'need.html'); setStepState(n); scrollTo(0, 0);
  };

  const results = () => {
    const a = {
      who,
      problems,
      age: age === DONT_KNOW ? '' : age,
      years: years === DONT_KNOW ? '' : years,
      ben,
      urg,
      ct: ct === DONT_KNOW ? '' : ct,
    };
    location.href = `results.html?${answersQuery(a)}`;
  };
  const next1 = () => who ? (setMissing(''), setStep(2)) : setMissing('who');
  const next2 = () => {
    if (!problems.length) { setMissing('problems'); return; }
    setMissing('');
    if (problems.includes(UNSURE)) { setTalk(true); scrollTo(0, 0); return; }
    hasQuestions ? setStep(3) : results();
  };
  // 「沒有」與「不知道」與其他選項互斥
  const pickBen = (v: string[]) => {
    const added = v.find(x => !ben.includes(x));
    if (added === 'none' || added === DONT_KNOW) setBen([added]);
    else setBen(v.filter(x => x !== 'none' && x !== DONT_KNOW));
  };
  // 第 2 步分「常見困難」同「其他情況」兩組多選清單：各自修改只更新該組，互不覆蓋
  const pickGroup = (groupIds: string[], nextInGroup: string[]) => {
    const added = nextInGroup.find(x => !problems.includes(x));
    setTalk(false);
    setMissing('');
    if (added === UNSURE) { setProblems([UNSURE]); return; }
    const outside = problems.filter(x => x !== UNSURE && !groupIds.includes(x));
    setProblems([...outside, ...nextInGroup.filter(x => x !== UNSURE)]);
  };

  const ageLabel = (who === 'me' && onlyCarer) ? '受照顧的家人幾多歲？'
    : who === 'me' ? '你幾多歲？'
    : who === 'elder' ? '屋企長者幾多歲？'
    : who === 'child' ? '小朋友或學生幾多歲？'
    : '需要幫手的人幾多歲？';

  const primaryIds = [...primary.map(([id]) => id), UNSURE];
  const moreIds = more.map(([id]) => id);
  const titles = ['邊個需要幫手？', unsure ? '可以先搵社工傾下' : (STEP2_TITLE[who] || '遇到甚麼困難？'), '最後幾條問題'];
  const stepName = ['選擇對象', unsure ? '先找人商量' : '選擇困難', '補充資料'];
  return (
    <Page current="need.html" title={titles[shown - 1]}>
      <header className="question-heading">
        {shown === 1 ? <Link href="index.html" hasUnderline>返回首頁</Link> : <Link href="need.html" hasUnderline onClick={e => { e.preventDefault(); previous(); }}>返回上一步</Link>}
        <Heading level={1} ref={heading}>{titles[shown - 1]}</Heading>
        <p className="step-position">{`第 ${shown} 步，共 ${total} 步`}<b>{stepName[shown - 1]}</b></p>
      </header>

      {shown === 1 && <VStack gap={4}>
        <Text>答幾條簡單問題，就可以睇到邊啲服務可能啱用、可以得到乜嘢，同埋點解。求助係好平常嘅事，唔使覺得唔好意思。唔使填姓名、身份證或電話，答案唔會儲存；亦可以請屋企人幫手一齊答。</Text>
        <section className="question-panel situation-options">
          <RadioList label="選擇一項" value={who || 'none'} isRequired onChange={v => { if (v !== 'none') { setWho(v); setMissing(''); } }}
            status={missing === 'who' ? {type: 'error', message: '請先選擇一項'} : undefined}>
            {WHO.map(([id, label, eg]) => <RadioListItem key={id} value={id} label={label} description={eg || undefined} />)}
          </RadioList>
        </section>
        <HStack gap={2} className="hero-action"><Button label="下一步：揀困難" variant="primary" size="lg" onClick={next1} /></HStack>
        <Text type="supporting" color="secondary">有即時危險，請致電 999。情緒困擾可致電「情緒通」18111（24 小時）。照顧家人感到吃力，可致電 182 183（24 小時社工接聽）。</Text>
      </VStack>}

      {shown === 2 && !unsure && <VStack gap={4}>
        <Text>已按你剛才揀嘅對象排好最常見情況，可以揀多過一項。唔知點揀，可以揀「唔知點講」。</Text>
        <section className="question-panel"><CheckboxList label="遇到的困難" value={problems.filter(x => primaryIds.includes(x))} onChange={v => pickGroup(primaryIds, v)} hasDividers
          status={missing === 'problems' ? {type: 'error', message: '請最少揀一項'} : undefined}>
          {primary.map(([id, label, eg]) => <CheckboxListItem key={id} value={id} label={label} description={eg} />)}
          <CheckboxListItem value={UNSURE} label="唔知點講，想先搵人傾" description="由社工了解情況，再介紹合適服務" />
        </CheckboxList></section>
        {more.length > 0 && <details className="field-filters more-problems" open={hasMoreSelected || undefined}>
          <summary>仲有其他情況？顯示其餘 {more.length} 項{hasMoreSelected ? '（已選）' : ''}</summary>
          <section className="question-panel">
            <CheckboxList label="其他情況" value={problems.filter(x => moreIds.includes(x))} onChange={v => pickGroup(moreIds, v)} hasDividers>
              {more.map(([id, label, eg]) => <CheckboxListItem key={id} value={id} label={label} description={eg} />)}
            </CheckboxList>
          </section>
        </details>}
        <HStack gap={2} wrap="wrap" className="hero-action"><Button label={!problems.length || problems.includes(UNSURE) ? '下一步' : hasQuestions ? '下一步：補充資料' : '睇結果'} variant="primary" size="lg" onClick={next2} /></HStack>
      </VStack>}

      {shown === 2 && unsure && <VStack gap={4}>
        <Text>唔知點揀都唔緊要。以下社工可以先了解你的情況，再介紹合適服務；亦可以按「AI 問答」，用日常說話講你的情況。</Text>
        {START.filter(([id]) => id !== 'centres' || who === 'elder' || who === 'other').map(([id, name, text]) => <article className="result-entry" key={id} aria-labelledby={'start-' + id}>
          <VStack gap={2}><Heading level={2} id={'start-' + id}><Link href={serviceUrl(id)} hasUnderline type="inherit">{name}</Link></Heading></VStack>
          <VStack gap={2} className="result-reading">
            <Text>{text}</Text>
            <HStack gap={2} wrap="wrap">
              <Button label="了解這項服務" variant="secondary" href={serviceUrl(id)} />
              <Button label="按地區找中心" variant="ghost" href="centres.html" />
            </HStack>
          </VStack>
        </article>)}
        <section aria-labelledby="start-calls"><Heading level={2} id="start-calls">想先打電話查詢？</Heading><Calls items={START_CALLS} /></section>
        <Link href="need.html" hasUnderline onClick={e => { e.preventDefault(); setProblems([]); setTalk(false); }}>返回揀困難</Link>
      </VStack>}

      {shown === 3 && <VStack gap={5}>
        <Text>答案只用嚟幫你篩出最啱用嘅服務，唔會問身份證號碼，亦唔會儲存。唔肯定就揀「不知道」或直接略過，一樣會有結果。</Text>
        {asks.careTarget && <section className="question-panel"><RadioList label="你主要照顧緊邊類屋企人？" value={ct || 'none'} onChange={v => v !== 'none' && setCt(v)}>
          {CARE_TARGETS.map(([id, label]) => <RadioListItem key={id} value={id} label={label} />)}
        </RadioList><Text type="supporting" color="secondary">點解問：護老者、殘疾人士同精神復元人士嘅照顧者支援分屬不同計劃，揀咗可以幫你優先排最啱嘅服務。</Text></section>}
        {asks.urgency && <section className="question-panel"><RadioList label="呢件事而家有幾急？" value={urg || 'none'} onChange={v => v !== 'none' && setUrg(v)}>
          {URGENCY.map(([id, label, desc]) => <RadioListItem key={id} value={id} label={label} description={desc} />)}
        </RadioList><Text type="supporting" color="secondary">點解問：如果呢幾日就好急，我哋會將可以直接打電話、不用長輪候的服務排最前。</Text></section>}
        {asks.age && <section className="question-panel"><RadioList label={ageLabel} value={age || 'none'} onChange={v => v !== 'none' && setAge(v)}>
          {ageOptions.map(([id, label]) => <RadioListItem key={id} value={id} label={label} />)}
          <RadioListItem value={DONT_KNOW} label="不知道" />
        </RadioList><Text type="supporting" color="secondary">點解問：不少服務有年齡限制，例如長者生活津貼要 65 歲或以上。{who === 'me' && problems.includes('carer') && !onlyCarer ? '（你同時揀咗照顧家人，我哋唔會用你嘅年齡排除長者暫託。）' : ''}</Text></section>}
        {asks.years && <section className="question-panel"><RadioList label="喺香港住咗幾耐？" value={years || 'none'} onChange={v => v !== 'none' && setYears(v)}>
          {YEARS.map(([id, label]) => <RadioListItem key={id} value={id} label={label} />)}
          <RadioListItem value={DONT_KNOW} label="不知道" />
        </RadioList><Text type="supporting" color="secondary">點解問：部分津貼要在香港住滿一定年期，例如綜援一般要 1 年（18 歲以下豁免）。</Text></section>}
        {asks.ben && <section className="question-panel"><CheckboxList label="而家有冇領以下任何一樣？（可揀多項）" value={ben} onChange={pickBen}>
          {BENEFITS.map(([id, label]) => <CheckboxListItem key={id} value={id} label={label} />)}
          <CheckboxListItem value="none" label="全部都冇" />
          <CheckboxListItem value={DONT_KNOW} label="不知道" />
        </CheckboxList><Text type="supporting" color="secondary">點解問：有啲津貼不可以同時領取，例如領綜援就不可以同時領長者生活津貼。</Text></section>}
        <HStack gap={2} className="hero-action"><Button label="睇結果" variant="primary" size="lg" onClick={results} /></HStack>
        <Link href="#" hasUnderline onClick={e => { e.preventDefault(); results(); }}>略過，直接睇結果</Link>
      </VStack>}
    </Page>
  );
}
