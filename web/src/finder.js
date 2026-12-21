// 「按需要找服務」問卷（方案甲＋方案 D，2026-12-21）：
//   第 1 步 邊個需要幫手 → 第 2 步 按對象量身顯示相關日常困難（其餘可按展開；照顧者橫跨我自己、長者、殘疾／病患家人）
//   → 第 3 步 只問與所選困難及對象有關的問題（急唔急、照顧邊類家人、年齡、居港年期、津貼，全部可答「不知道」或略過）
//   結果分三級：符合基本條件／要再確認／可能唔啱你，每項列出原因。
// 資格資料來自 eligibility.js（只由各服務原有的官方資料抽出；沒有資料的服務一律列作「要再確認」）。
import {SERVICES, NEEDS, ENTRY} from './catalog.js';
import {ELIG} from './eligibility.js';

export const WHO = [
  ['me', '我自己', ''],
  ['elder', '屋企長者', '60 歲或以上'],
  ['child', '小朋友或學生', ''],
  ['disab', '殘疾或長期病患的家人', ''],
  ['other', '其他人／不肯定', ''],
];
// 未答年齡時，按「邊個需要幫手」推斷大約年齡範圍（小朋友或學生包含大專生，不預設 18 歲以下）
const WHO_AGE = {elder: [60, 200]};

// 第 2 步：以日常困難作入口；每項對應現有的「需要」(needs)。
export const PROBLEMS = [
  ['money', '突然沒有錢開飯、交租', '失業、家人入院、等緊綜援', ['relief-money', 'relief-food', 'socsec-living', 'money', 'support-food', 'socsec-mainland']],
  ['disaster', '火災、水浸或意外之後', '屋企燒咗、家人受傷或交通意外', ['relief-fire', 'socsec-disaster', 'socsec-traffic', 'socsec-violence', 'legal-injury']],
  ['death', '家人離世', '辦手續、殮葬費、遺產、情緒', ['relief-death', 'bereave-register', 'bereave-money', 'bereave-estate', 'bereave-green', 'bereave-grief']],
  ['medical', '睇病或買藥太貴', '醫藥費、牙科、中醫、身體檢查', ['relief-medical', 'health-fee', 'health-drug', 'health-dental', 'health-elder', 'health-cm', 'health-screen', 'health-hiv']],
  ['care', '需要人照顧日常起居', '送飯、上門照顧、日間中心、院舍', ['personal', 'meals', 'home', 'nursing', 'day', 'residential', 'alone', 'socsec-care', 'rehab-day', 'rehab-resid', 'daily-alarm', 'health-patient']],
  ['carer', '照顧家人好吃力', '想休息、暫託、照顧者津貼、搵人傾', ['break', 'rehab-carer']],
  ['housing', '沒有地方住或住得好差', '露宿、劏房、申請公屋、交唔起租', ['support-homeless', 'support-subdivided', 'housing-apply', 'housing-wait', 'housing-rent', 'legal-rent']],
  ['study', '讀書開支', '書簿、車船、學費、考試費', ['edu-kg', 'edu-school', 'edu-post', 'edu-adult', 'edu-exam', 'edu-sen', 'edu-transport']],
  ['work', '搵工或收入低', '在職津貼、培訓、失業', ['work-low', 'work-train', 'work-youth', 'work-older', 'work-disab', 'socsec-work', 'rehab-work', 'diverse-job', 'daily-learn']],
  ['legal', '被欠糧、工傷、官司或欠債', '老闆走佬、收到法庭信、被騙', ['relief-wage', 'legal-wage', 'legal-injury', 'legal-court', 'legal-arrest', 'legal-debt', 'legal-scam', 'legal-divorce', 'legal-discrim', 'support-legal', 'socsec-appeal', 'support-offender']],
  ['emotion', '情緒困擾、家庭衝突或暴力', '想搵人傾、家暴、性暴力', ['family-abuse', 'family-sexual', 'family-shelter', 'family-emotion', 'health-mental', 'health-counsel', 'youth-growth', 'youth-talk', 'rehab-mental', 'health-addict', 'support-gambling']],
  ['disab', '殘疾或長期病患', '傷殘津貼、復康、輔助器材', ['socsec-disab', 'rehab-child', 'rehab-living', 'health-longterm', 'daily-card', 'daily-mobility', 'support-disab', 'work-disab']],
  ['bills', '想減輕電費、交通費等開支', '電費煤氣優惠、樂悠咭、復康巴士', ['daily-bill', 'transport', 'rehab-transport', 'support-transport', 'edu-transport', 'daily-home', 'daily-card']],
  ['kids', '小朋友無人照顧或成長問題', '託管、幼兒中心、流連在外', ['family-nocare', 'family-childcare', 'youth-care', 'youth-street', 'youth-hidden', 'youth-drug', 'youth-activity', 'family-pregnant', 'youth-family', 'family-adopt']],
  ['diverse', '新來港、少數族裔或外傭', '語言不通、外傭被欠薪', ['diverse-fdh', 'diverse-fdh-preg', 'diverse-language', 'diverse-new', 'diverse-cross', 'diverse-asylum', 'support-em']],
];
const PROBLEM_BY_ID = Object.fromEntries(PROBLEMS.map(p => [p[0], p]));

// 方案甲：按第 1 步所選對象，先顯示最相關的日常困難（照顧者支援橫跨我自己、屋企長者及殘疾／病患家人），其餘收於展開列
const WHO_PRIMARY = {
  elder: ['care', 'carer', 'money', 'medical', 'bills', 'housing', 'emotion', 'death'],
  me: ['money', 'carer', 'work', 'housing', 'medical', 'legal', 'emotion', 'bills', 'study', 'death'],
  child: ['study', 'kids', 'emotion', 'money', 'disab', 'medical', 'housing'],
  disab: ['disab', 'carer', 'care', 'medical', 'money', 'bills', 'emotion', 'housing'],
};
// 按對象微調第 2 步字眼，讓用家一眼感覺與第 1 步相連
const WHO_COPY = {
  elder: {
    care: ['需要人照顧日常起居', '送飯、洗澡陪診、日間中心、院舍'],
    carer: ['照顧長者好吃力', '長者暫託、護老者津貼、緊急住宿、182 183 專線'],
    money: ['突然沒有錢開飯、交租或生活費唔夠', '長者生活津貼、生果金、綜援、緊急現金援助'],
    medical: ['睇病、買藥或補牙太貴', '醫療費減免、醫療券、中醫、牙科、認知障礙支援'],
    bills: ['想減輕電費、煤氣費、車費等開支', '樂悠咭、電費煤氣長者優惠、平安鐘、復康巴士'],
    housing: ['住屋問題或維修單位', '公屋、租金援助、過渡性房屋、長者維修津貼'],
    emotion: ['情緒困擾、獨居孤單或懷疑被虐', '想搵人傾、家暴危機、長者情緒支援'],
  },
  me: {
    carer: ['照顧屋企人好吃力', '照顧長者、殘疾或精神復元／病患家人：暫託、津貼、搵人傾'],
    study: ['讀書或進修開支', '持續進修、大專資助、學費或考試費'],
  },
  child: {
    study: ['讀書開支', '書簿、車船、學費、課外活動、考試費'],
    kids: ['小朋友無人照顧或成長問題', '幼兒中心、課餘託管、情緒或交友'],
    disab: ['發展遲緩、殘疾或長期病患', '學前康復訓練、傷殘津貼、特殊學習支援'],
  },
  disab: {
    disab: ['殘疾或長期病患支援', '傷殘津貼、康復訓練、輔助器材、復康巴士'],
    carer: ['照顧家人好吃力', '殘疾／精神復元照顧者津貼、暫顧、資源中心、182 183'],
    bills: ['想減輕交通費、電費等開支', '殘疾人士登記證、兩蚊車費、復康巴士'],
    emotion: ['情緒困擾、精神健康或家庭壓力', '精神健康社區中心、輔導、24 小時熱線'],
  },
};
export function problemsFor(who) {
  const order = WHO_PRIMARY[who];
  if (!order) return {primary: PROBLEMS, more: []};
  const copy = WHO_COPY[who] || {};
  const format = id => {
    const base = PROBLEM_BY_ID[id];
    const custom = copy[id];
    return custom ? [base[0], custom[0], custom[1], base[3]] : base;
  };
  const primary = order.filter(id => PROBLEM_BY_ID[id]).map(format);
  const more = PROBLEMS.filter(([id]) => !order.includes(id));
  return {primary, more};
}

export const UNSURE = 'unsure';
// 選了這些困難時，結果頁頂部顯示即時熱線
export const CRISIS_PROBLEMS = ['emotion'];
export const URGENT_PROBLEMS = ['money', 'housing', 'disaster'];

// 第 3 步問題（全部可答「不知道」）
export const AGES = [['0-5', '未夠 6 歲', [0, 5]], ['6-17', '6 至 17 歲', [6, 17]], ['18-59', '18 至 59 歲', [18, 59]], ['60-64', '60 至 64 歲', [60, 64]], ['65-69', '65 至 69 歲', [65, 69]], ['70+', '70 歲或以上', [70, 200]]];
export const YEARS = [['lt1', '未夠 1 年', [0, 0.9]], ['1-6', '1 至 6 年', [1, 6.9]], ['7+', '7 年或以上', [7, 100]]];
export const BENEFITS = [['cssa', '綜援'], ['oala', '長者生活津貼'], ['oaa', '高齡津貼（生果金）'], ['da', '傷殘津貼']];
export const URGENCY = [
  ['now', '好急，這幾日或今個月就要幫手', '優先顯示可以直接聯絡、不用長時間輪候的服務及熱線'],
  ['plan', '未算最急，想先了解同提早準備', '同時列出需要評估或輪候的長遠資助服務'],
];
export const CARE_TARGETS = [
  ['elder', '長者（60 歲或以上）'],
  ['disab', '殘疾人士'],
  ['health', '精神復元或長期病患家人'],
  ['unknown', '唔肯定／多於一類'],
];
const BEN_LABEL = Object.fromEntries(BENEFITS);

// 按第 1 步對象及照顧對象精簡年齡選項，避免問出不合常理的選項（例如屋企長者問未夠 6 歲）
export function agesFor(who, careTarget = '') {
  if (who === 'elder' || careTarget === 'elder') {
    return [['18-59', '未滿 60 歲', [18, 59]], ...AGES.filter(([id]) => ['60-64', '65-69', '70+'].includes(id))];
  }
  if (who === 'child') {
    return [['0-5', '未夠 6 歲', [0, 5]], ['6-17', '6 至 17 歲', [6, 17]], ['18-59', '18 歲或以上（例如大專生）', [18, 59]]];
  }
  if (who === 'me') return AGES.filter(([id]) => id !== '0-5');
  return AGES;
}

const needsOf = (problems) => new Set(PROBLEMS.filter(([id]) => problems.includes(id)).flatMap(p => p[3]));
// 沒有對應「需要」標籤、但屬於某項困難的服務（例如照顧者跨長者、康復及醫療健康範疇的支援）
const EXTRA = {
  care: ['assessment', 'emergency-rc'],
  carer: ['emergency-rc', 'health-mhcarer', 'health-dcsp'],
  medical: ['health-shs', 'health-quit'],
};
// 候選服務：服務的「需要」與所選困難有交集
export function candidates(problems) {
  const wanted = needsOf(problems);
  const extra = new Set(problems.flatMap(p => EXTRA[p] || []));
  return SERVICES.filter(s => s.needs.some(n => wanted.has(n)) || extra.has(s.id))
    .map(s => ({s, hits: s.needs.filter(n => wanted.has(n)).length || 1}));
}
// 第 3 步要問哪幾題：只問候選服務實際用得着的；情緒困擾等單純危機不強加「急唔急」拖慢求助
export function questionsFor(problems, who = '') {
  const es = candidates(problems).map(c => ELIG[c.s.id]).filter(Boolean);
  const age = es.some(e => e.ageMin != null || e.ageMax != null);
  const years = es.some(e => e.years != null);
  const ben = es.some(e => e.noIf?.length || e.onlyIf?.length);
  const careTarget = (who === 'me' || who === 'other') && problems.includes('carer');
  const urgency = (age || years || ben || careTarget) && problems.some(p => !CRISIS_PROBLEMS.includes(p));
  return {age, years, ben, careTarget, urgency};
}

// 主要條件全部屬年齡、居港年期、正在領取的津貼或入息資產審查（即問卷問得到）的服務
const FULLY_ASKED = new Set(['ssa', 'socsec-cssa']);
const ageText = (e) => e.ageMin != null && e.ageMax != null ? `${e.ageMin} 至 ${e.ageMax} 歲` : e.ageMin != null ? `${e.ageMin} 歲或以上` : `${e.ageMax} 歲或以下`;
const benText = (codes) => codes.map(c => BEN_LABEL[c] || c).join('或');

// 評級：ok 符合基本條件／check 要再確認／no 可能唔啱你
// answers: {who, problems, age, years, ben, urg, ct}
export function assess(s, a) {
  const e = ELIG[s.id];
  const ok = [], no = [], check = [];
  // 未整理資格資料：列出官方頭 3 項條件，一律「要再確認」
  if (!e) return {tier: 'check', ok, no, check, rules: (s.who || []).slice(0, 3), e};
  const ageBand = AGES.find(([id]) => id === a.age)?.[2] || WHO_AGE[a.who] || (a.ct === 'elder' && a.problems.length === 1 && a.problems[0] === 'carer' ? [60, 200] : null);
  // 年齡（若由照顧者答「我自己」且揀了「照顧家人好吃力」，未明言是長者年齡時，不可用照顧者自己年齡排除長者暫託等服務）
  if (e.ageMin != null || e.ageMax != null) {
    const lo = e.ageMin ?? 0, hi = e.ageMax ?? 200;
    const carerForElder = s.field === 'elderly' && e.ageMin != null && a.who === 'me' && a.problems.includes('carer') && !(a.problems.length === 1 && a.ct === 'elder');
    if (!ageBand) check.push(`年齡要${ageText(e)}`);
    else if (carerForElder && ageBand[1] < lo) check.push(`受照顧的長者須 ${ageText(e)}`);
    else if (ageBand[0] >= lo && ageBand[1] <= hi) ok.push(`年齡符合（${ageText(e)}）`);
    else if (ageBand[1] < lo || ageBand[0] > hi) no.push(`只限 ${ageText(e)}`);
    else check.push(`年齡要${ageText(e)}`);
  }
  // 居港年期（例如綜援及傷殘津貼：18 歲以下豁免居港規定）
  if (e.years != null) {
    const band = YEARS.find(([id]) => id === a.years)?.[2];
    if (e.yearsExemptUnder != null && ageBand && ageBand[1] < e.yearsExemptUnder) {
      ok.push(`${e.yearsExemptUnder} 歲以下豁免居港 ${e.years} 年規定`);
    } else if (!band) {
      check.push(e.yearsExemptUnder != null ? `要在香港住滿 ${e.years} 年（${e.yearsExemptUnder} 歲以下豁免）` : `要在香港住滿 ${e.years} 年`);
    } else if (band[0] >= e.years) {
      ok.push(`在香港住滿 ${e.years} 年`);
    } else if (band[1] < e.years) {
      if (e.yearsExemptUnder != null && (!ageBand || ageBand[0] < e.yearsExemptUnder)) {
        check.push(`要在香港住滿 ${e.years} 年（${e.yearsExemptUnder} 歲以下豁免）`);
      } else {
        no.push(`要在香港住滿 ${e.years} 年`);
      }
    } else {
      check.push(`要在香港住滿 ${e.years} 年`);
    }
  }
  // 正在領取的津貼
  const ben = a.ben || [];
  const known = ben.length && !ben.includes('unknown');
  if (s.id === 'socsec-cssa' && ben.includes('cssa')) {
    check.push('你已表示正在領取綜援；如需查詢補助金或調整金額，可聯絡負責的社會保障辦事處');
  }
  if (e.noIf?.length) {
    const hit = e.noIf.filter(c => ben.includes(c));
    if (hit.length) no.push(`正在領取${benText(hit)}的人士不可同時申請`);
    else if (!known) check.push(`如正在領取${benText(e.noIf)}，就不可申請`);
  }
  if (e.onlyIf?.length) {
    const hit = e.onlyIf.filter(c => ben.includes(c));
    if (hit.length) ok.push(`你正在領取${benText(hit)}`);
    else if (known) no.push(`只限正在領取${benText(e.onlyIf)}的人士`);
    else check.push(`只限正在領取${benText(e.onlyIf)}的人士`);
  }
  // 入息及資產審查不影響級別，但一定列入「仲要確認」
  const hard = check.length;
  if (e.means === true) check.push(e.meansNote ? `入息及資產：${e.meansNote}` : '要通過入息及資產審查');
  // 「符合基本條件」必須最少有一項條件確實對得上，而且該服務的主要條件全部由問卷問到（FULLY_ASKED）；
  // 其餘服務另有特定情況（例如患癌、經醫生證明嚴重殘疾、經統一評估、須社工轉介），問卷沒有問，一律「要再確認」並列出官方條件
  let tier = no.length ? 'no' : hard || !ok.length ? 'check' : 'ok';
  if (tier === 'ok' && !FULLY_ASKED.has(s.id)) { tier = 'check'; check.unshift('要確認是否符合下面的主要條件'); }
  return {tier, ok, no, check, rules: (e.okIf || []).slice(0, 4), e};
}

const EASE = {direct: 3, light: 2, referral: 1, assess: 0, invite: 0};
const FAST_IDS = new Set(['carer-line', 'emergency-rc', 'day-respite', 'res-respite', 'rehab-rrs', 'rehab-drs', 'health-mhcarer']);
// 按「邊個需要幫手」（及照顧對象）優先排列的範疇
const WHO_FIELDS = {
  elder: ['elderly', 'socsec', 'relief', 'health', 'daily', 'bereave', 'support'],
  child: ['youth', 'edu', 'family', 'relief', 'health'],
  disab: ['rehab', 'health', 'socsec', 'daily', 'relief'],
  me: [],
  other: [],
};
const CARE_FIELDS = {
  elder: ['elderly', 'health', 'rehab', 'relief'],
  disab: ['rehab', 'health', 'socsec', 'elderly'],
  health: ['health', 'rehab', 'elderly', 'family'],
};
const fieldRank = (a, f) => {
  const l = (a.ct && CARE_FIELDS[a.ct]) || WHO_FIELDS[a.who] || [];
  const i = l.indexOf(f);
  return i < 0 ? l.length : i;
};
const fastScore = (s) => (s.field === 'relief' || FAST_IDS.has(s.id) ? 2 : EASE[s.route] >= 2 ? 1 : 0);

export function match(a) {
  const list = candidates(a.problems).map(({s, hits}) => ({s, hits, ...assess(s, a)}));
  list.sort((x, y) => {
    if (a.urg === 'now') {
      const f = fastScore(y.s) - fastScore(x.s);
      if (f) return f;
    }
    return fieldRank(a, x.s.field) - fieldRank(a, y.s.field) || y.hits - x.hits || (EASE[y.s.route] ?? 0) - (EASE[x.s.route] ?? 0);
  });
  const tiers = {ok: list.filter(r => r.tier === 'ok'), check: list.filter(r => r.tier === 'check'), no: list.filter(r => r.tier === 'no')};
  return tiers;
}
// 不肯定從何開始：社工入口（綜合家庭服務中心、長者中心）
export const startFor = (who) => (who === 'elder' ? ['centres', 'youth-ifs'] : ['youth-ifs']).filter(id => SERVICES.some(s => s.id === id));
export {NEEDS, ENTRY};

// 網址參數 ↔ 答案
export function readAnswers(q = new URLSearchParams(location.search)) {
  return {
    who: q.get('who') || '',
    problems: (q.get('p') || '').split(',').filter(Boolean),
    age: q.get('age') || '',
    years: q.get('yr') || '',
    ben: (q.get('ben') || '').split(',').filter(Boolean),
    urg: q.get('urg') || '',
    ct: q.get('ct') || '',
  };
}
export function answersQuery(a) {
  const p = new URLSearchParams();
  if (a.who) p.set('who', a.who);
  if (a.problems.length) p.set('p', a.problems.join(','));
  if (a.age) p.set('age', a.age);
  if (a.years) p.set('yr', a.years);
  if (a.ben.length) p.set('ben', a.ben.join(','));
  if (a.urg) p.set('urg', a.urg);
  if (a.ct) p.set('ct', a.ct);
  return p.toString();
}
