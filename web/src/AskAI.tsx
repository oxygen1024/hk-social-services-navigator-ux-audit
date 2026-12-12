// AI 問答：問題送到本網站的問答伺服器。伺服器先在服務資料中找出相關服務，再交 DeepSeek 按這些資料整理答案。
// 答案是 AI 文字：一律當純文字顯示，只把 **粗體**、列點及可信網域的 https 連結轉成元素，不插入任何 HTML。
import {Component, Fragment, useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode} from 'react';
import {ChatBubbleLeftRightIcon} from '@heroicons/react/24/outline';
import {SERVICES} from './catalog.js';
import {contentLink, serviceUrl} from './paths.js';

const ASK_URL = 'https://api.socialservicelazypack.com/chat';
const MAX = 500;
const KEEP = 10;
const HISTORY_CHARS = 1200;
// 對話只存在這個分頁（sessionStorage），關閉分頁便會清除
const HISTORY_KEY = 'hkcare-ask';
const EXAMPLES = [
  '阿嫲一個人住，想搵人送飯同幫手清潔，有咩服務？',
  '我失咗業又冇錢交租，可以點？',
  '小朋友讀小學，屋企冇錢買書，有冇資助？',
];
// 手機上面板蓋住整頁，開啟時頁面其餘部分暫停操作（頂部選單除外）
const PHONE = '(max-width: 40rem)';

type Source = {name: string; url: string};
type Turn = {id: string; q: string; a?: string; sources?: Source[]; error?: string};

let made = 0;
const newId = () => `${Date.now().toString(36)}-${(made++).toString(36)}`;

// 名稱比對不理空格（例如「照顧者支援專線182 183」）；同一服務可有多個名稱
const squash = (t: string) => t.replace(/\s+/g, '');
const ID_BY_NAME = new Map<string, string>(SERVICES.map((s: any) => [squash(s.name), s.id]));
const ID_BY_PAGE = new Map<string, string>(SERVICES.map((s: any) => [serviceUrl(s.id), s.id]));
// 合併的名稱（以「／」「及」「、」連接）亦逐部分比對，例如答案只寫「長者生活津貼」或「撒瑪利亞基金」。
// 只用 4 個字或以上、又不見於其他服務名稱的部分（例如不用「康復服務」「支援中心」）；
// 一般用語不足以代表某項服務，亦不用（例如地址中的「訓練中心」、描述服務的「危機介入」）
const GENERIC = new Set(['早期教育', '訓練中心', '危機介入', '保護家庭', '兒童服務課', '青年中心', '指定專業', '應用教育文憑']);
const plainName = (name: string) => name.replace(/（[^）]*）|\s*\([^)]*\)/g, '');
const OTHER_NAMES = SERVICES.flatMap((s: any) => [plainName(s.name), ...(s.alias || [])].map((name: string): [string, string] => [name, s.id]));
const parts = (s: any) => plainName(s.name).split(/／|及|、/)
  .filter((part: string) => part.length >= 4 && !GENERIC.has(part) && !OTHER_NAMES.some(([name, id]) => id !== s.id && name.includes(part)));
const NAMES_BY_ID = new Map<string, string[]>(SERVICES.map((s: any) => [s.id, [s.name, s.name.replace(/（[^）]*）/g, ''), ...parts(s), ...(s.alias || [])].map(squash)]));
// 伺服器列出的名稱可以是簡稱、別名或合併名稱的一部分（例如「綜援」「長者生活津貼」）；對應多於一項服務的名稱不用
const ID_BY_ANY = new Map<string, string | null>();
for (const [id, names] of NAMES_BY_ID) for (const name of names) ID_BY_ANY.set(name, ID_BY_ANY.has(name) && ID_BY_ANY.get(name) !== id ? null : id);
const BY_ID = new Map<string, any>(SERVICES.map((s: any) => [s.id, s]));
// 「可以再問」用常用叫法：括號內是簡稱就用簡稱（例如綜援、院舍券），否則去掉括號
const SHORT = new Map<string, string>(SERVICES.map((s: any): [string, string] =>
  [s.id, /（([^（）、，／\d]{2,5})）/.exec(s.name)?.[1] || s.name.replace(/（[^）]*）|\s*\([^)]*\)/g, '').trim()]));
// 「有咩分別」只問性質相近、通常要揀其一的服務（同一範疇的服務可以是互相配合的，例如書簿津貼與文憑試考試費減免）
const ALIKE = [
  ['edu-tsfs', 'edu-fasp', 'edu-nls', 'edu-nmtss', 'edu-enls'],
  ['edu-enls', 'edu-cef'],
  ['subsidised-rc', 'rcsv', 'private-rc'],
  ['home-support', 'frail-home', 'daycare', 'ccsv', 'rehab-hcs'],
  ['day-respite', 'res-respite', 'emergency-rc', 'rehab-drs', 'rehab-rrs'],
  ['ssa', 'socsec-cssa', 'socsec-gdfj', 'socsec-pcssa'],
  ['socsec-cssa', 'work-wfa'],
  ['housing-prh', 'housing-lph', 'housing-th'],
  ['health-waiver', 'health-sf'],
  ['carer-allowance', 'rehab-alcpd'],
  ['socsec-da', 'support-hda'],
  ['rehab-eetc', 'rehab-oprs', 'rehab-sccc'],
  ['fam-foster', 'fam-rcc'],
  ['fam-daycc', 'youth-nsccp', 'youth-ascppc', 'youth-ascp'],
  ['support-ptfss', 'support-2dollar'],
  ['support-legalaid', 'support-flas'],
  ['socsec-cleic', 'socsec-tava'],
];
const alike = (a: string, b: string) => ALIKE.some(group => group.includes(a) && group.includes(b));
// 答案提及的服務：同一段字只算最長的名稱，例如「兒童住宿照顧服務」不算提及「住宿照顧」，「簡約公屋」不算提及「公屋」
const ALL_NAMES = [...NAMES_BY_ID].flatMap(([id, names]) => [...new Set(names)].map((name): [string, string] => [name, id]));
function mentions(answer: string, extra: [string, string][]): Map<string, number> {
  const text = squash(answer), taken: [number, number][] = [], first = new Map<string, number>();
  for (const [name, key] of [...ALL_NAMES, ...extra].filter(([name]) => name.length > 1).sort((x, y) => y[0].length - x[0].length)) {
    for (let i = text.indexOf(name); i >= 0; i = text.indexOf(name, i + 1)) {
      if (taken.some(([from, to]) => i < to && from < i + name.length)) continue;
      taken.push([i, i + name.length]);
      if ((first.get(key) ?? Infinity) > i) first.set(key, i);
    }
  }
  return first;
}

// 只把本網站、gov.hk 及網站資料引用過的網域變成連結，以免 AI 答案帶到仿冒網站
const SITE = 'socialservicelazypack.com';
const HOSTS = new Set<string>();
const collect = (value: unknown): void => {
  if (typeof value === 'string') { if (value.startsWith('https://')) try { HOSTS.add(new URL(value).hostname); } catch { /* 略過 */ } }
  else if (Array.isArray(value)) value.forEach(collect);
  else if (value && typeof value === 'object') Object.values(value).forEach(collect);
};
collect(SERVICES);
type Target = {href: string; internal: boolean};
function safeLink(u: unknown): Target | null {
  if (typeof u !== 'string') return null;
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    // 本網站的頁面改用相對網址，在同一分頁開啟；GitHub Pages 鏡像及本機測試亦適用
    if (url.hostname === SITE || url.hostname === 'www.' + SITE) {
      const page = /^\/([\w-]+\.html)?$/.exec(url.pathname);
      return page ? {href: contentLink((page[1] || './') + url.search) + url.hash, internal: true} : null;
    }
    return url.hostname === 'gov.hk' || url.hostname.endsWith('.gov.hk') || HOSTS.has(url.hostname) ? {href: url.href, internal: false} : null;
  } catch { return null; }
}

// 網址可含一層括號（社署不少 PDF 檔名有括號）
const URL_PATTERN = 'https:\\/\\/(?:[^()\\s]|\\([^()\\s]*\\))+';
// 未加格式的網址只取英文字元（不含 * [ ] ` |），遇到中文字、中文標點或 markdown 符號即完結
const BARE = 'https:\\/\\/[!-)+-Z\\\\^_a-{}~]+';
const TOKENS = new RegExp(`(\\*\\*[^*\\n]+\\*\\*|\\[[^\\]\\n]+\\]\\(${URL_PATTERN}\\)|${BARE})`, 'g');
const LINK = new RegExp(`^\\[([^\\]\\n]+)\\]\\((${URL_PATTERN})\\)$`);
const IS_BARE = new RegExp(`^${BARE}$`);
// 句末的英文標點、左括號及多出的右括號不屬網址
const count = (s: string, c: string) => s.split(c).length - 1;
function trimUrl(u: string): string {
  let end = u.length, open = count(u, '('), close = count(u, ')');
  while (end) {
    const c = u[end - 1];
    if ('.,;:!?\'">(_~'.includes(c)) { if (c === '(') open--; end--; }
    else if (c === ')' && open < close) { close--; end--; }
    else break;
  }
  return u.slice(0, end);
}
// 未加格式的本網站網址以頁面名稱顯示，例如「按需要找服務」
const PAGE_NAME = new Map<string, string>([['need.html', '按需要找服務'], ...SERVICES.map((s: any): [string, string] => [serviceUrl(s.id), s.name])]);
// 答案已附「按需要找服務」連結（伺服器搵唔到服務時的固定回覆）便不再重複提示
const NEED = /socialservicelazypack\.com\/need\.html/;

// 本網站連結在同一分頁開啟；其他網站另開分頁並註明。未加格式的網址由 CSS 加上註明（.ask-ext），複製網址時不會連註明一併複製
function Go({to, bare, children}: {to: Target; bare?: boolean; children: ReactNode}) {
  if (to.internal) return <a href={to.href}>{children}</a>;
  if (bare) return <a className="ask-ext" href={to.href} target="_blank" rel="noopener noreferrer">{children}</a>;
  return <a href={to.href} target="_blank" rel="noopener noreferrer">{children}（另開分頁）</a>;
}
// 八位數字電話與網頁一樣分組顯示（2343 2255），網址內的數字不變（網址在第一個非 ASCII 字元前結束）
const groupPhones = (t: string) => t.split(/(https?:\/\/[!-~]+)/).map((s, j) => j % 2 ? s : s.replace(/(^|[^\d$,.])(\d{4})(\d{4})(?![\d,])/g, '$1$2 $3')).join('');

function load(): Turn[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(HISTORY_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((t: any) => t && typeof t.q === 'string'
      && (t.a === undefined || typeof t.a === 'string')
      && (t.error === undefined || typeof t.error === 'string')
      && (t.a !== undefined || t.error !== undefined)
      && (t.sources === undefined || Array.isArray(t.sources)))
      .slice(-KEEP).map((t: any) => ({...t, id: typeof t.id === 'string' ? t.id : newId()}));
  } catch { return []; }
}

function save(turns: Turn[]) {
  try {
    const done = turns.filter(t => t.a !== undefined || t.error !== undefined);
    if (done.length) sessionStorage.setItem(HISTORY_KEY, JSON.stringify(done.slice(-KEEP)));
    else sessionStorage.removeItem(HISTORY_KEY);
  } catch { /* 只在本頁有效 */ }
}

// 句內格式：**粗體**、[文字](https://…)、未加格式的 https 網址；其餘照字顯示
function inline(text: string): ReactNode[] {
  return text.split(TOKENS).filter(Boolean).map((part, i) => {
    const bold = /^\*\*([^*\n]+)\*\*$/.exec(part);
    if (bold) return <strong key={i}>{inline(bold[1])}</strong>;
    const link = LINK.exec(part);
    if (link) {
      const to = safeLink(link[2]);
      const label = groupPhones(link[1]);
      return to ? <Go key={i} to={to}>{label}</Go> : label;
    }
    if (IS_BARE.test(part)) {
      const url = trimUrl(part);
      const to = safeLink(url);
      if (to) return <Fragment key={i}><Go to={to} bare>{(to.internal && PAGE_NAME.get(to.href.replace(/[?#].*/, ''))) || url}</Go>{part.slice(url.length)}</Fragment>;
    }
    return groupPhones(part.replace(/\*\*/g, ''));
  });
}

// 表格可左右捲動，第一欄作為每行的標題；沒有表頭的表格只有內容
function Table({head, body}: {head?: string[]; body: string[][]}) {
  return <div className="ask-table" role="region" aria-label="表格" tabIndex={0}><table>
    {head && <thead><tr>{head.map((cell, i) => <th key={i} scope="col">{inline(cell)}</th>)}</tr></thead>}
    <tbody>{body.map((row, i) => <tr key={i}>{row.map((cell, j) => j ? <td key={j}>{inline(cell)}</td> : <th key={j} scope="row">{inline(cell)}</th>)}</tr>)}</tbody>
  </table></div>;
}

// 表格有兩種寫法，其餘逐行照字顯示：
// 1. markdown（| 甲 | 乙 |）：分隔行（|---|---|）的上一行是表頭；格內的「\|」是直線
// 2. 網站資料的寫法（甲｜乙，前後可加「｜」）：連續兩行或以上、每行格數相同。第一行是表頭，
//    除非有格只是數字、金額或電話（例如聯絡電話表）；有分隔行（---｜---）時，分隔行的上一行是表頭。只有兩行時須有表頭
const SEPARATOR = /^:?-+:?$/;
const DATA_CELL = /^[$＄]|^[\d,.]+\s*(元|人|歲|%|％|天|日|個月|年)?$|\d{4}\s?\d{4}|\d{3}\s\d{3}/;
function Answer({text}: {text: string}) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  let rows: string[] = [];
  let wide: string[] = [];
  const plain = (line: string) => blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  const flush = () => {
    if (items.length) blocks.push(<ul key={blocks.length}>{items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>);
    items = [];
    const cells = rows.map(row => row.replace(/\\\|/g, '\0').split('|').map(cell => cell.trim().replace(/\0/g, '|')));
    const sep = cells.findIndex((row, i) => i > 0 && row.every(cell => SEPARATOR.test(cell)));
    const start = sep > 0 && sep + 1 < cells.length ? sep - 1 : rows.length;
    rows.slice(0, start).forEach(row => plain('|' + row + '|'));
    if (start < rows.length) blocks.push(<Table key={blocks.length} head={cells[start]} body={cells.slice(sep + 1)} />);
    rows = [];
    const all = wide.map(row => row.split('｜').map(cell => cell.trim()));
    const isSep = (row: string[]) => row.every(cell => SEPARATOR.test(cell));
    const grid = all.filter(row => !isSep(row));
    const head = (all.length > 1 && isSep(all[1])) || (!!grid.length && !all.some(isSep) && !grid[0].some(cell => DATA_CELL.test(cell)));
    if (grid.length > 1 && grid.every(row => row.length === grid[0].length) && (head || grid.length > 2)) {
      blocks.push(<Table key={blocks.length} head={head ? grid[0] : undefined} body={head ? grid.slice(1) : grid} />);
    } else wide.forEach(plain);
    wide = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const row = /^\|(.+)\|$/.exec(line);
    if (row) { if (items.length || wide.length) flush(); rows.push(row[1]); continue; }
    if (rows.length) flush();
    const bullet = /^[-*•・]\s+(.+)$/.exec(line);
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    if (!bullet && !heading && line.includes('｜')) { if (items.length) flush(); wide.push(line.replace(/^｜|｜$/g, '')); continue; }
    if (wide.length) flush();
    if (bullet) { items.push(bullet[1]); continue; }
    flush();
    if (!line || /^[-*_]{3,}$/.test(line)) continue;
    blocks.push(<p key={blocks.length}>{heading ? <strong>{inline(heading[1])}</strong> : inline(line)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

// 伺服器列出的服務：以名稱或本網站服務頁網址對應網站服務，同一服務只計一次。
// named：答案有提及的服務，按在答案中首次出現的先後排列（at：出現位置）
type Listed = Source & {to: Target | null; id?: string; key: string; at: number};
function listed(sources: Source[], answer: string): {all: Listed[]; named: Listed[]} {
  const seen = new Set<string>();
  const all: Listed[] = sources.filter(s => typeof s?.name === 'string').map(s => {
    const to = safeLink(s.url);
    const id = ID_BY_NAME.get(squash(s.name)) || ID_BY_ANY.get(squash(s.name)) || (to?.internal ? ID_BY_PAGE.get(to.href) : undefined);
    return {...s, to, id, key: id || squash(s.name), at: Infinity};
  }).filter(s => !seen.has(s.key) && seen.add(s.key));
  const found = mentions(answer, all.map(s => [squash(s.name), s.key]));
  all.forEach(s => { s.at = found.get(s.key) ?? Infinity; });
  return {all, named: all.filter(s => s.at < Infinity).sort((x, y) => x.at - y.at)};
}

// 只列答案提及的服務；全部未有提及才列出全部（伺服器出錯時可能交回未經篩選的服務）。
// 服務連到本網站服務頁。
function Sources({all, named}: {all: Listed[]; named: Listed[]}) {
  const list = named.length ? named : all;
  if (!list.length) return null;
  return <div className="ask-sources">
    <p>{named.length ? '答案提及的服務' : '答案參考的服務資料'}：</p>
    <ul>{list.map(s => {
      if (s.id) return <li key={s.key}><a href={serviceUrl(s.id)}>{s.name}</a></li>;
      return <li key={s.key}>{!s.to ? s.name : s.to.internal ? <a href={s.to.href}>{s.name}</a>
        : <a href={s.to.href} target="_blank" rel="noopener noreferrer">{s.name}（官方網頁，另開分頁）</a>}</li>;
    })}</ul>
  </div>;
}

// 「可以再問」：按答案提及的服務（按出現次序）提供跟進問題。熱線（包括危機及情緒支援熱線一類）毋須申請，不列；問過的問題不再列。
// 兩項性質相近的服務才問分別，例如兩項專上資助計劃
function followUps(named: Listed[], asked: string[]): string[] {
  const [a, b] = named.map(s => s.id && BY_ID.get(s.id)).filter(s => s && !/熱線|專線/.test(s.name) && s.cat !== 'family-crisis');
  if (!a) return [];
  const [A, B] = [SHORT.get(a.id), b && SHORT.get(b.id)];
  const list: (string | false)[] = b ? [alike(a.id, b.id) && `${A}同${B}有咩分別？`, `${A}點申請？`, `${B}點申請？`] : [`${A}點申請？`, `${A}幾多錢？`, `${A}適合邊啲人？`];
  const done = new Set(asked.map(squash));
  return list.filter((q): q is string => !!q && !done.has(squash(q)));
}

class AskError extends Error {}

type Past = {q: string; a: string};
async function ask(question: string, history: Past[]): Promise<{a: string; sources: Source[]}> {
  let response: Response;
  try {
    response = await fetch(ASK_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(history.length ? {question, history} : {question}),
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
    });
  } catch { throw new AskError('暫時未能連接問答服務，請稍後再試。'); }
  if (response.status === 429) throw new AskError('提問次數較多，請等候一分鐘後再試。');
  if (response.status >= 400 && response.status < 500) throw new AskError('未能處理這條問題，請修改內容後再試。');
  if (!response.ok) throw new AskError('暫時未能連接問答服務，請稍後再試。');
  const data = await response.json().catch(() => null);
  if (typeof data?.answer !== 'string' || !data.answer.trim()) throw new AskError('暫時未能取得答案，請稍後再試。');
  return {a: data.answer, sources: Array.isArray(data.sources) ? data.sources : []};
}

function AskPanel() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>(load);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [phone, setPhone] = useState(() => matchMedia(PHONE).matches);
  const ids = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const returnFocus = useRef(false);
  // 每段答案提及的服務：對話有變才重新計算，輸入問題時不用每按一鍵都重算
  const mentioned = useMemo(() => turns.map(t => t.a === undefined ? null : listed(t.sources || [], t.a)), [turns]);

  useEffect(() => save(turns), [turns]);
  // 按「上一頁」由瀏覽器快取還原頁面時，重新讀取其他頁加入的對話，並保留仍在等候答案的問題
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      // 紀錄沒有變就保留原來的陣列，對話不會跳到最底
      if (event.persisted) setTurns(t => {
        const next = [...load(), ...t.filter(turn => turn.a === undefined && turn.error === undefined)];
        return JSON.stringify(next) === JSON.stringify(t) ? t : next;
      });
    };
    addEventListener('pageshow', restore);
    return () => removeEventListener('pageshow', restore);
  }, []);
  useEffect(() => {
    const query = matchMedia(PHONE);
    const update = () => setPhone(query.matches);
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  // 手機：面板開啟時，頁面其餘部分（頂部選單除外）不可操作，焦點不會走到被遮住的地方
  useEffect(() => {
    const parent = panel.current?.parentElement;
    if (!open || !phone || !parent) return;
    const header = document.querySelector('.care-header');
    const paused = (Array.from(parent.children) as HTMLElement[]).filter(el => el !== panel.current && el !== header && !el.inert);
    paused.forEach(el => { el.inert = true; });
    return () => paused.forEach(el => { el.inert = false; });
  }, [open, phone]);
  useEffect(() => {
    if (open) field.current?.focus();
    else if (returnFocus.current) { returnFocus.current = false; launcher.current?.focus(); }
  }, [open]);
  // 面板開啟時，在頁面任何位置按 Esc 都可收起。對話框、頂部選單（已處理的 Esc）、頁面上的輸入欄
  // 及中文輸入法選字時的 Esc 除外
  useEffect(() => {
    if (!open) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      const target = event.target as Element;
      if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229 || event.defaultPrevented || target?.closest?.('dialog')) return;
      if (!panel.current?.contains(target) && target?.matches?.('input, textarea, select, [contenteditable]')) return;
      close();
    };
    // 按頁內連結（例如首頁的「急事求助」）時收起面板，讓用戶看到要去的位置
    const follow = (event: MouseEvent) => {
      const a = (event.target as Element)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || !a.hash || a.origin !== location.origin || a.pathname !== location.pathname || panel.current?.contains(a)) return;
      returnFocus.current = false;
      setOpen(false);
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('click', follow, true);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('click', follow, true);
    };
  }, [open]);
  // 新問題或新答案出現時，由該問題開始顯示，方便由頭閱讀答案
  useEffect(() => {
    const last = log.current?.querySelector<HTMLElement>('article:last-of-type');
    if (open && last && log.current) log.current.scrollTop = last.offsetTop - 8;
  }, [turns, open]);
  // 矮螢幕上面板整個捲動時，新問題或答案出現後捲回面板頂部，答案不會停在視線以外
  useEffect(() => {
    const box = panel.current;
    if (open && box && box.scrollHeight > box.clientHeight) box.scrollTop = 0;
  }, [turns]);

  // 焦點原本在面板內（或已失去）才送回「AI 問答」掣；用戶已在頁面其他位置則不移動焦點
  function close() {
    const active = document.activeElement;
    returnFocus.current = !active || active === document.body || !!panel.current?.contains(active);
    setOpen(false);
  }

  // 焦點先留在面板內，然後才停用按下的掣，鍵盤及讀屏用戶不會失去位置。
  // 例子問題只在對話開始前出現，按下後焦點移到紀錄；按「可以再問」後焦點在輸入框，按 Shift+Tab 即回到最新的跟進問題
  async function send(text: string, from: 'field' | 'example' | 'more' = 'field') {
    const question = text.trim().slice(0, MAX);
    if (!question || pending) return;
    (from === 'example' ? log.current : field.current)?.focus();
    // 最近兩段有答案的對話一併送出，伺服器可據此理解「咁要幾錢？」這類跟進問題（答案只送開頭部分，按字計算，不會切開 emoji）
    const history = turns.filter(t => t.a !== undefined).slice(-2).map(t => ({q: t.q, a: Array.from(t.a!).slice(0, HISTORY_CHARS).join('')}));
    const id = newId();
    // 按例子或「可以再問」發問時，輸入框內未送出的文字保留
    if (from === 'field') setDraft('');
    setPending(true);
    setTurns(t => [...t, {id, q: question}]);
    // 答案到達後才刪去最舊的對話：等候期間轉頁，已有的 10 段對話不會少一段
    const settle = (done: Partial<Turn>) => setTurns(t => t.map(turn => turn.id === id ? {...turn, ...done} : turn).slice(-KEEP));
    try {
      settle(await ask(question, history));
    } catch (error) {
      settle({error: error instanceof AskError ? error.message : '暫時未能取得答案，請稍後再試。'});
      setDraft(d => d || question);
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    send(draft);
  }

  // Enter 發問，Shift+Enter 換行；中文輸入法選字時按 Enter 不會發問
  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    send(draft);
  }

  return (
    <>
      <button ref={launcher} type="button" className="ask-ball" aria-expanded={open} aria-controls={ids + 'panel'}
        onClick={() => open ? close() : setOpen(true)}>
        <ChatBubbleLeftRightIcon aria-hidden="true" width="22" height="22" />AI 問答
      </button>
      <section ref={panel} id={ids + 'panel'} className="ask-panel" role="dialog" aria-labelledby={ids + 'title'} hidden={!open}>
        <div className="ask-head">
          <h2 id={ids + 'title'}>AI 問答</h2>
          <button type="button" onClick={close}>關閉</button>
        </div>
        <div className="ask-log" ref={log} role="log" aria-label="問答紀錄" tabIndex={0}>
          {turns.length === 0 && <div className="ask-intro">
            <p>例如可以問：</p>
            <ul className="ask-examples">{EXAMPLES.map(example =>
              <li key={example}><button type="button" disabled={pending} onClick={() => send(example, 'example')}>{example}</button></li>)}</ul>
          </div>}
          {turns.map((turn, i) => {
            const found = mentioned[i];
            const more = found && i === turns.length - 1 && !pending ? followUps(found.named, turns.map(t => t.q)) : [];
            return <article key={turn.id}>
              <p className="ask-q"><span className="ask-sr">你的問題：</span>{turn.q}</p>
              {turn.a !== undefined && found && <div className="ask-a">
                <span className="ask-sr">AI 整理的答案：</span>
                <Answer text={turn.a} />
                <Sources {...found} />
                {!turn.sources?.length && !NEED.test(turn.a) && <p>你亦可使用<a href="need.html">按需要找服務</a>，逐步選擇需要。</p>}
              </div>}
              {turn.a === undefined && turn.error === undefined && <p className="ask-wait" role="status">AI 正在回覆<span className="ask-dots" aria-hidden="true"><i /><i /><i /></span></p>}
              {turn.error && <p className="ask-error">{turn.error}</p>}
              {more.length > 0 && <div className="ask-more">
                <p id={ids + 'more'}>可以再問：</p>
                <ul aria-labelledby={ids + 'more'}>{more.map(m =>
                  <li key={m}><button type="button" onClick={() => send(m, 'more')}>{m}</button></li>)}</ul>
              </div>}
            </article>;
          })}
        </div>
        <form className="ask-form" onSubmit={submit}>
          <label htmlFor={ids + 'q'}>你的問題</label>
          <textarea ref={field} id={ids + 'q'} rows={2} maxLength={MAX} value={draft} enterKeyHint="send" aria-describedby={ids + 'note'}
            onChange={event => setDraft(event.target.value)} onKeyDown={keys} />
          <p className="ask-row">
            {draft.length > MAX - 100 && <span className="ask-count">尚餘 {MAX - draft.length} 字</span>}
            {turns.length > 0 && <button type="button" className="ask-clear" disabled={pending} onClick={() => { setTurns([]); field.current?.focus(); }}>清除對話</button>}
            <button type="submit" disabled={!draft.trim() || pending}>發問</button>
          </p>
          <p id={ids + 'note'} className="ask-note">請勿填寫姓名、電話或個案資料。</p>
        </form>
      </section>
    </>
  );
}

// 問答出錯時只收起問答，不影響頁面；同時清除可能已損壞的對話紀錄
class Contained extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  componentDidCatch() { try { sessionStorage.removeItem(HISTORY_KEY); } catch { /* 略過 */ } }
  render() { return this.state.failed ? null : this.props.children; }
}

export function AskAI() {
  return <Contained><AskPanel /></Contained>;
}
