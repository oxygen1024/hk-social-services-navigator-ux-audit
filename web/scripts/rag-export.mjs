// AI 問答伺服器用的服務資料：每次 build 由網站同一份資料輸出 docs/services.json。
// 每項服務的 text 是服務頁上的資料文字（按頁面次序、純文字），問答伺服器可直接用來檢索及交給 AI。
// 不輸出介面文字、「致電時可查詢的問題」、延伸閱讀（民間資料）及按地區列出的中心名單：答案只根據官方資料。
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {SERVICES, FIELD_BY_ID, CATEGORIES, ROUTES, CHECKED, serviceContacts, COPAY_LEVELS} from '../src/catalog.js';
import {serviceUrl, contentLink} from '../src/paths.js';
import {comparisonsFor} from '../src/comparisons.js';
import {FLOWS, FLOW_FOR, captionText} from '../src/diagram-text.js';
import {SYNONYMS} from '../src/search.js';

const origin = 'https://socialservicelazypack.com/';
const plain = t => String(t ?? '').replaceAll('**', '').trim();
// 電話號碼與網頁一樣分組顯示（2343 2255、182 182），方便 AI 照抄
// 與網站相同：七位數熱線按官方寫法分組（綜合戒煙熱線 1833 183、平和基金戒賭熱線 183 4633）
const TEL_DISPLAY = {'1833183': '1833 183', '1834633': '183 4633'};
const tel = n => TEL_DISPLAY[n] ?? (/^\d{6}$/.test(n) ? `${n.slice(0, 3)} ${n.slice(3)}` : /^\d{8}$/.test(n) ? `${n.slice(0, 4)} ${n.slice(4)}` : n);
// 「又稱」只列標題以外的名稱，與服務頁的「其他名稱」相同
const otherNames = s => (s.alias || []).filter(a => !s.name.includes(a));
const CAT = Object.fromEntries(CATEGORIES.map(([id, label]) => [id, label]));
const REVIEWS = JSON.parse(readFileSync(new URL('../src/review-dates.json', import.meta.url), 'utf8'));
// 與服務頁相同：取資料內日期（或預設日期）及覆核紀錄中較新者
const checkedOf = s => [s.checked || CHECKED, REVIEWS.services?.[s.id]].filter(Boolean).sort().at(-1);
// 站內連結用現行網址（舊式 service.html?id= 只靠 JavaScript 轉頁）
const link = u => new URL(contentLink(u), origin).href;
const cite = ([title, url]) => `${plain(title)}（${url}）`;

// 首格空白的比較表逐行寫出欄名（「是甚麼——院舍券：…；…」）；其他表格以「｜」分隔欄位
function table(rows) {
  if (!rows?.length) return '';
  const [head, ...body] = rows;
  if (!plain(head[0]) && body.length) {
    return body.map(r => `${plain(r[0])}——${r.slice(1).map((c, i) => `${plain(head[i + 1])}：${plain(c)}`).join('；')}`).join('\n');
  }
  return rows.map(r => r.map(plain).join('｜')).join('\n');
}

// 每段（段落、清單或表格）之間空一行
function section(title, ...parts) {
  const body = parts.flat(Infinity).filter(p => typeof p === 'string').map(plain).filter(Boolean).join('\n\n');
  return body ? `【${title}】\n${body}` : '';
}

const bullets = list => (list || []).map(item => '- ' + plain(item)).join('\n');

const copay = () => ['社區券六個共同付款級別：長者及政府分別支付的比例', '級別｜長者支付｜政府支付',
  ...COPAY_LEVELS.map((p, i) => `${i + 1}｜${p}%｜${100 - p}%`)].join('\n');

function flow(id) {
  const f = FLOWS[FLOW_FOR[id]];
  return f && [`${f.title}：${f.desc}`, captionText(f.caption)];
}

// 一項服務可以有幾個比較表，全部輸出
function guides(id) {
  return comparisonsFor(id).map(g => section(g.title, g.intro, table(g.table), bullets(g.notes),
    `資料來源：${g.sources.map(cite).join('；')}。最近核對日期：${g.checked}`)).filter(Boolean).join('\n\n');
}

export function serviceText(s) {
  const more = s.eligibilityMore;
  return [
    [`${s.name}${otherNames(s).length ? `（又稱：${otherNames(s).join('、')}）` : ''}`, s.en && `英文名稱：${s.en}`].filter(Boolean).join('\n'),
    section('簡介', s.what),
    // 申請途徑以「；」分隔（「｜」是表格及電話的分隔符號）
    section('費用及申請途徑', [`費用：${s.fund || ''}`, `申請：${(s.routeLabel || ROUTES[s.route] || '').replaceAll('｜', '；')}`].join('\n')),
    section('門檻：誰可以使用？', s.rule, s.compareTable && [table(s.compareTable), '兩種津貼均須符合：'], bullets(s.whoBoth || s.who),
      table(s.eligibilityTable), more && [more.lead, more.tables.map(table), bullets(more.notes)]),
    section('須留意', bullets(s.free)),
    section('這項服務適合哪些人士？', bullets(s.forWhom)),
    section('服務如何提供幫助？', s.elderPoints ? bullets(s.elderPoints) : s.elder, s.carer && `對家人／照顧者：${plain(s.carer)}`, bullets(s.helps)),
    section('常見誤解', (s.myths || []).map(([claim, fact]) => `- 「${plain(claim)}」：${plain(fact)}`).join('\n'),
      s.myths && s.mythSources?.length && `資料來源：${s.mythSources.map(cite).join('；')}`),
    guides(s.id),
    section('最新政策', s.policy && `${plain(s.policy[0])}（${s.policy[2] || '施政報告原文'}：${s.policy[1]}）`),
    // how 是搜尋結果及比較頁顯示的申請摘要
    section('如何申請', flow(s.id), (s.steps || []).map(([title, text], i) => `${i + 1}. ${plain(title)}：${plain(text)}`).join('\n'),
      s.how && `申請方法摘要：${plain(s.how)}`),
    section(s.costTitle || (s.cat === 'money' ? '津貼金額' : '收費'), s.cost, s.chart === 'copay' && copay(),
      table(s.costTable), table(s.limitTable), bullets(s.costNotes), s.example),
    section('服務時間', table(s.hoursTable)),
    section('聯絡', serviceContacts(s).map(c => Array.isArray(c) ? c.filter(Boolean).map(x => tel(plain(x))).join('｜') : plain(c)).join('\n')),
    section('相關連結', (s.links || []).map(l => Array.isArray(l) ? `${plain(l[0])}：${link(l[1])}` : plain(l)).join('\n')),
    section('其他資料', s.note),
    section('資料來源', [
      `${s.sourceLabel || (s.org || '社署') + '網頁'}（${s.source}）`,
      s.source2 && `${plain(s.source2[1])}（${s.source2[0]}）`,
      `最近核對日期：${checkedOf(s)}`,
    ].filter(Boolean).join('\n')),
  ].filter(Boolean).join('\n\n');
}

export function buildServicesJson(out) {
  const services = SERVICES.map(s => ({
    id: s.id,
    name: s.name,
    en: s.en || null,
    alias: s.alias || [],
    field: FIELD_BY_ID[s.field]?.label || s.field,
    category: CAT[s.cat] || s.cat,
    url: origin + serviceUrl(s.id),
    source: s.source,
    checked: checkedOf(s),
    text: serviceText(s),
  }));
  // 最近一次核對資料的日期：問答伺服器可用來判斷是否需要重建索引
  const dates = [...services.map(s => s.checked), ...JSON.stringify(REVIEWS).match(/\d{4}-\d{2}-\d{2}/g) || []].sort();
  // 日常用語 → 網站用語（與網站搜尋相同）：問答伺服器可在檢索前把查詢擴闊，例如「傷津」亦搜尋「傷殘津貼」
  const synonyms = Object.fromEntries(Object.entries(SYNONYMS).map(([k, v]) => [k, [...v]]));
  const data = {site: origin, updated: dates.at(-1), count: services.length, synonyms, services};
  writeFileSync(join(out, 'services.json'), JSON.stringify(data, null, 1) + '\n');
  return data;
}
