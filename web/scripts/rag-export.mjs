// AI 問答伺服器用的服務資料：每次 build 由網站同一份資料輸出 docs/services.json。
// 每項服務的 text 是頁面上全部文字（按頁面次序、純文字），問答伺服器可直接用來檢索及交給 AI。
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {SERVICES, FIELD_BY_ID, CATEGORIES, ROUTES} from '../src/catalog.js';
import {serviceUrl} from '../src/paths.js';

const origin = 'https://socialservicelazypack.com/';
const plain = t => String(t ?? '').replaceAll('**', '').trim();
// 電話號碼與網頁一樣分組顯示（2343 2255、182 182），方便 AI 照抄
const tel = n => /^\d{6}$/.test(n) ? `${n.slice(0, 3)} ${n.slice(3)}` : /^\d{8}$/.test(n) ? `${n.slice(0, 4)} ${n.slice(4)}` : n;
const CAT = Object.fromEntries(CATEGORIES.map(([id, label]) => [id, label]));

function table(rows) {
  return rows ? rows.map(r => r.map(plain).join('｜')).join('\n') : '';
}

function section(title, ...parts) {
  const body = parts.flat().filter(Boolean).map(p => typeof p === 'string' ? plain(p) : '').filter(Boolean).join('\n');
  return body ? `【${title}】\n${body}` : '';
}

const bullets = list => (list || []).map(item => '- ' + plain(item)).join('\n');

export function serviceText(s) {
  return [
    `${s.name}${s.alias?.length ? `（又稱：${s.alias.join('、')}）` : ''}`,
    section('簡介', s.what),
    section('費用及申請途徑', `費用：${s.fund || ''}`, `申請：${s.routeLabel || ROUTES[s.route] || ''}`),
    section('門檻：誰可以使用？', s.rule, table(s.compareTable), bullets(s.whoBoth || s.who), table(s.eligibilityTable),
      s.eligibilityMore && [s.eligibilityMore.lead, ...s.eligibilityMore.tables.map(table)]),
    section('須留意', bullets(s.free)),
    section('這項服務適合哪些人士？', bullets(s.forWhom)),
    section('服務如何提供幫助？', s.elderPoints ? bullets(s.elderPoints) : s.elder, s.carer && `對家人／照顧者：${plain(s.carer)}`, bullets(s.helps)),
    section('常見誤解', (s.myths || []).map(([claim, fact]) => `- 「${plain(claim)}」：${plain(fact)}`).join('\n')),
    section('最新政策', s.policy && `${plain(s.policy[0])}（${s.policy[2] || '施政報告原文'}：${s.policy[1]}）`),
    section('如何申請', (s.steps || []).map(([title, text], i) => `${i + 1}. ${plain(title)}：${plain(text)}`).join('\n'), s.how),
    section(s.costTitle || (s.cat === 'money' ? '津貼金額' : '收費'), s.cost, table(s.costTable), table(s.limitTable), bullets(s.costNotes), s.example),
    section('服務時間', table(s.hoursTable)),
    section('聯絡', (s.contacts || []).map(c => Array.isArray(c) ? c.filter(Boolean).map(x => tel(plain(x))).join('｜') : plain(c)).join('\n')),
    section('其他資料', s.note),
    section('相關連結', (s.links || []).map(l => Array.isArray(l) ? `${plain(l[0])}：${new URL(l[1], origin).href}` : plain(l)).join('\n')),
    section('資料來源', s.source, s.source2 && `${plain(s.source2[1])}：${s.source2[0]}`, s.checked && `核對日期：${s.checked}`),
  ].filter(Boolean).join('\n\n');
}

export function buildServicesJson(out) {
  const services = SERVICES.map(s => ({
    id: s.id,
    name: s.name,
    alias: s.alias || [],
    field: FIELD_BY_ID[s.field]?.label || s.field,
    category: CAT[s.cat] || s.cat,
    url: origin + serviceUrl(s.id),
    source: s.source,
    checked: s.checked || null,
    text: serviceText(s),
  }));
  // 最近一次核對資料的日期：問答伺服器可用來判斷是否需要重建索引
  const reviews = JSON.stringify(JSON.parse(readFileSync(new URL('../src/review-dates.json', import.meta.url), 'utf8')));
  const dates = [...services.map(s => s.checked), ...reviews.match(/\d{4}-\d{2}-\d{2}/g) || []].filter(Boolean).sort();
  const data = {site: origin, updated: dates.at(-1), count: services.length, services};
  writeFileSync(join(out, 'services.json'), JSON.stringify(data, null, 1) + '\n');
  return data;
}
