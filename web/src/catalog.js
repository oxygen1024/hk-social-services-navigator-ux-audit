// 合併各服務範疇：長者服務（data.js）及其他範疇（fields/*.js）。頁面一律由此讀取資料。
import * as elderlyData from './data.js';
import * as rehab from './fields/rehab.js';
import * as youth from './fields/youth.js';
import * as socsec from './fields/socsec.js';
import * as moreRehab from './fields/more-rehab.js';
import * as moreYouth from './fields/more-youth.js';
import * as moreSocsec from './fields/more-socsec.js';
import * as edu from './fields/edu.js';
import * as family from './fields/family.js';
import * as housing from './fields/housing.js';
import * as health from './fields/health.js';
import * as moreHealth from './fields/more-health.js';
import * as moreFamily from './fields/more-family.js';
import * as moreLegal from './fields/more-legal.js';
import * as moreRehabSensory from './fields/more-rehab-sensory.js';
import * as moreSupport from './fields/more-support.js';
import * as work from './fields/work.js';
import * as support from './fields/support.js';
import * as relief from './fields/relief.js';
import * as moreRelief from './fields/more-relief.js';
import * as moreRelief2 from './fields/more-relief2.js';
import * as moreDaily from './fields/more-daily.js';
import * as bereave from './fields/bereave.js';
import * as legal from './fields/legal.js';
import * as diverse from './fields/diverse.js';
import * as daily from './fields/daily.js';
import {liveVideo} from './videos.js';

// 補充服務：併入相應範疇
const extend = (base, ...mores) => ({
  FIELD: base.FIELD,
  CATEGORIES: [...base.CATEGORIES, ...mores.flatMap(m => m.NEW_CATEGORIES || [])],
  // 「不清楚」一律排在最後
  NEEDS: Object.fromEntries(Object.entries(Object.assign({}, base.NEEDS, ...mores.map(m => m.NEW_NEEDS || {}))).sort((a, b) => +a[0].endsWith('unsure') - +b[0].endsWith('unsure'))),
  SERVICES: [...base.SERVICES, ...mores.flatMap(m => m.MORE)],
  ALSO: [...(base.ALSO || []), ...mores.flatMap(m => m.ALSO || [])],
});

export {CHECKED, CENTRE_LIST, ROUTES} from './data.js';

const elderly = {
  FIELD: {id: 'elderly', label: '長者服務', intro: '長者日常起居開始需要人協助、家人照顧感到吃力，或想了解日間照顧和院舍，可由這裏開始。'},
  CATEGORIES: elderlyData.CATEGORIES,
  NEEDS: elderlyData.NEEDS,
  SERVICES: elderlyData.SERVICES,
  // 跨範疇長者高頻服務：維持單一主頁，同步列於長者服務範疇頁
  ALSO: [
    ['health-hcv', ['elderly-health'], []],
    ['health-ehc', ['elderly-health'], []],
    ['health-cmc', ['elderly-health'], []],
    ['health-cdsp', ['elderly-health'], []],
    ['health-dcsp', ['elderly-health'], []],
    ['health-eldersuicide', ['elderly-health'], []],
    ['health-ageathome', ['elderly-health'], []],
    ['daily-pec', ['elderly-health'], []],
    ['daily-bmgs', ['elderly-health'], []],
    ['socsec-gdfj', ['money'], []],
    ['socsec-pcssa', ['money'], []],
    ['relief-sage', ['money'], []],
    ['daily-joyyou', ['money'], []],
  ],
};
// 範疇顯示次序（2026-12-21 用家選定）：按用家迫切性及日常高頻需要由前至後排列
const parts = [
  extend(relief, moreRelief, moreRelief2),
  extend(socsec, moreSocsec),
  extend(health, moreHealth),
  housing,
  elderly,
  extend(family, moreFamily),
  extend(rehab, moreRehab, moreRehabSensory),
  extend(youth, moreYouth),
  edu,
  work,
  extend(daily, moreDaily),
  extend(legal, moreLegal),
  diverse,
  bereave,
  extend(support, moreSupport),
].filter(p => p.SERVICES.length);

// 服務頁「服務如何提供幫助？」的對象名稱
const USER_LABEL = {elderly: '對長者', rehab: '對殘疾人士／精神復元人士', youth: '對兒童及青少年', socsec: '對申請人', edu: '對學生', family: '對求助者', housing: '對申請住戶', health: '對病人', work: '對求職者及在職人士', support: '對求助者', relief: '對求助者', bereave: '對家屬', legal: '對當事人', diverse: '對當事人', daily: '對申請人'};

export const FIELDS = parts.map(p => ({...p.FIELD, userLabel: USER_LABEL[p.FIELD.id] || '對服務使用者'}));
export {fieldUrl, serviceUrl, canonicalId, centreUrl} from './paths.js';
export const FIELD_BY_ID = Object.fromEntries(FIELDS.map(f => [f.id, f]));
export const CATEGORIES = parts.flatMap(p => p.CATEGORIES.map(([id, label]) => [id, label, p.FIELD.id]));
export const NEEDS_BY_FIELD = Object.fromEntries(parts.map(p => [p.FIELD.id, p.NEEDS]));
export const NEEDS = Object.assign({}, ...parts.map(p => p.NEEDS));
// extraCats：同一服務亦列於其他類別（例如高齡津貼亦屬社會保障）
// 其他範疇的服務如同屬某範疇可用的援助（各範疇檔案的 ALSO），一併列在該範疇的類別及需要之下；同一服務可被多個範疇列入
const also = {};
for (const [id, cats, needs] of parts.flatMap(p => p.ALSO || [])) {
  also[id] = {cats: [...(also[id]?.cats || []), ...cats], needs: [...(also[id]?.needs || []), ...needs]};
}
const allServices = parts.flatMap(p => p.SERVICES.map(s => ({...s, field: p.FIELD.id, ...(s.youtube ? {youtube: liveVideo(s.youtube)} : {})}))).map(s => also[s.id] ? {
  ...s, extraCats: [...(s.extraCats || []), ...also[s.id].cats], needs: [...s.needs, ...also[s.id].needs],
} : s);
const carerSupport = allServices.find(s => s.id === 'rehab-carer-hotline');
export const SERVICES = allServices.filter(s => s !== carerSupport).map(s => s.id === 'carer-line' ? {
  ...s, extraCats: [...new Set([...(s.extraCats || []), carerSupport.cat])], needs: [...new Set([...s.needs, ...carerSupport.needs])],
  who: carerSupport.who, fund: carerSupport.fund, cost: carerSupport.cost, helps: carerSupport.helps,
  source2: [carerSupport.source, '社署：照顧者支援專線'], contacts: carerSupport.contacts, note: carerSupport.note, links: [...s.links, ...carerSupport.links],
  forWhom: [...s.forWhom, ...carerSupport.forWhom], checked: carerSupport.checked,
} : s);
const isUnsure = n => n === 'unsure' || n.endsWith('-unsure');
// 每個範疇必定保留的真人聯絡途徑：標有「不清楚」需要的第一項服務
export const ENTRY = Object.fromEntries(FIELDS.map(f => [f.id, f.entry || SERVICES.find(s => s.field === f.id && s.needs.some(isUnsure))?.id]));

// 名詞英文：長者範疇原有詞彙 + 其他範疇服務的英文名稱縮寫（如有）
const extraTerms = SERVICES.filter(s => s.field !== 'elderly' && s.en).flatMap(s => {
  const abbr = s.en.match(/\(([A-Z][A-Za-z/ ]{1,15})\)\s*$/);
  return abbr ? [[s.name.replace(/（.*?）/g, ''), abbr[1]]] : [];
});
export const TERMS = [...elderlyData.TERMS, ...extraTerms].sort((a, b) => b[0].length - a[0].length);

// 結果頁標題旁的英文簡稱：只列官方英文網頁為該服務本身所用的簡稱（2026 年 12 月核對）。
// 官方沒有簡稱的服務不加；名稱本身已有簡稱的（例如 NLSFT／NLSPS、ChildPRO）亦不重複。
const ABBR = {
  assessment: 'SCNAMES／CWL', centres: 'DECC／NEC', ste: 'STE', 'home-support': 'HSS', 'frail-home': 'HCS for Frail Elderly Persons',
  ccsv: 'CCSV', daycare: 'DE／DCU', rcsv: 'RCSV', ssa: 'OAA／OALA',
  'rehab-crs': 'CRSRehab', 'rehab-dsc': 'DSC', 'rehab-iccmw': 'ICCMW', 'rehab-eetc': 'EETC', 'rehab-oprs': 'OPRS',
  'rehab-sccc': 'SCCC', 'rehab-dac': 'DAC', 'rehab-ivrsc': 'IVRSC', 'rehab-rrs': 'RRS', 'rehab-drs': 'DRS', 'rehab-set': 'SET', 'rehab-snt': 'SNT',
  'youth-icysc': 'ICYSCs', 'youth-school-sw': 'SSW', 'youth-ascp': 'ASCP', 'youth-cyst': 'CYSTs', 'youth-ccpsa': 'CCPSAs', 'youth-cdc': 'CDCs',
  'youth-cyc': 'CYCs', 'youth-csss': 'CSSS', 'youth-nsccp': 'NSCCP',
  'socsec-cssa': 'CSSA', 'socsec-da': 'DA', 'socsec-cleic': 'CLEIC', 'socsec-tava': 'TAVA', 'socsec-sfs': 'SFS', 'socsec-pcssa': 'PCSSA',
  'socsec-gdfj': 'GD Scheme／FJ Scheme',
  'fam-fcsc': 'FCSC', 'fam-fcpsu': 'FCPSUs',
  'edu-school-grants': 'TA／STS／SIA', 'edu-kcfr': 'KCFRS／Grant-KG', 'edu-kgs': 'KGES', 'edu-tsfs': 'TSFS', 'edu-fasp': 'FASP', 'edu-enls': 'ENLS',
  'edu-nmtss': 'NMTSS', 'edu-sssdp': 'SSSDP', 'edu-cef': 'CEF', 'edu-dae': 'DAEFR／DYJFR／FAEAEC', 'edu-dse': 'EFR', 'edu-eslasg': 'ESLASG',
  'health-sf': 'SF／CCF', 'health-hcv': 'EHVS', 'health-ehc': 'EHCs', 'health-cdsp': 'CDSP', 'health-shs': 'SHS', 'health-easy': 'EASY',
  'housing-prh': 'PRH', 'housing-ras': 'RAS', 'housing-lph': 'LPH', 'housing-th': 'TH',
  'work-wfa': 'WFA', 'work-erb': 'ERB', 'work-yetp': 'YETP', 'work-epem': 'EPEM', 'work-spd': 'SPD',
  'support-ptfss': 'PTFSS',
};
export const withAbbr = s => (ABBR[s.id] ? `${s.name}（${ABBR[s.id]}）` : s.name);

// 服務沒有列出聯絡方法時，服務頁顯示的熱線（長者及康復服務：照顧者支援專線；其他：社署熱線）
const FALLBACK_CARE = [['不知道應聯絡誰？照顧者支援專線，24 小時由社工接聽', '182183', '']];
const FALLBACK_OTHER = [['不知道應聯絡誰？社署熱線，可查詢福利服務及轉介', '23432255', '']];
const FALLBACK_LEGAL = [['不知道應找誰？香港律師會免費法律諮詢專線（星期一至五上午 9 時至下午 5 時 30 分），由義務律師回電', '82008002', '']];
export const serviceContacts = s => s.contacts.length ? s.contacts : (s.field === 'elderly' || s.field === 'rehab' ? FALLBACK_CARE : s.field === 'legal' ? FALLBACK_LEGAL : FALLBACK_OTHER);

// 社區券共同付款：六級長者支付的百分比（社署頁面列明 5%、8%、12%、16%、25%、40%）
export const COPAY_LEVELS = [5, 8, 12, 16, 25, 40];

// 其他範疇的服務頁：列出與該範疇相關的急難援助（每個類別的服務，不包括本頁自己）
export const urgentFor = s => {
  if (s.field === 'relief') return [];
  const cats = relief.URGENT_FOR_FIELD[s.field] || [];
  return SERVICES.filter(o => o.id !== s.id && cats.some(c => o.cat === c || (o.extraCats || []).includes(c)));
};
