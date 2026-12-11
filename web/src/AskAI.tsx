// AI 問答：問題送到本網站的問答伺服器。伺服器先在服務資料中找出相關服務，再交 DeepSeek 按這些資料整理答案。
// 答案是 AI 文字：一律當純文字顯示，只把 **粗體**、列點及 https 連結轉成元素，不插入任何 HTML。
import {useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode} from 'react';
import {ChatBubbleLeftRightIcon} from '@heroicons/react/24/outline';
import {SERVICES} from './catalog.js';
import {serviceUrl} from './paths.js';

const ASK_URL = 'https://api.socialservicelazypack.com/chat';
const MAX = 500;
const KEEP = 10;
// 對話只存在這個分頁（sessionStorage），關閉分頁便會清除
const HISTORY_KEY = 'hkcare-ask';
const EXAMPLES = [
  '阿嫲一個人住，想搵人送飯同幫手清潔，有咩服務？',
  '屋企人中風出院，返屋企之後點照顧？有咩支援？',
  '我失咗業又冇錢交租，可以點？',
];

type Source = {name: string; url: string};
type Turn = {q: string; a?: string; sources?: Source[]; error?: string};

const ID_BY_NAME = new Map<string, string>(SERVICES.map((s: any) => [s.name, s.id]));

function load(): Turn[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((t: Turn) => typeof t?.q === 'string' && (typeof t.a === 'string' || typeof t.error === 'string')).slice(-KEEP) : [];
  } catch { return []; }
}

function save(turns: Turn[]) {
  try {
    const done = turns.filter(t => t.a !== undefined || t.error !== undefined);
    if (done.length) sessionStorage.setItem(HISTORY_KEY, JSON.stringify(done.slice(-KEEP)));
    else sessionStorage.removeItem(HISTORY_KEY);
  } catch { /* 只在本頁有效 */ }
}

// 句內格式：**粗體**、[文字](https://…)；其餘照字顯示
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https:\/\/[^)\s]+\))/g).filter(Boolean).map((part, i) => {
    const bold = /^\*\*([^*\n]+)\*\*$/.exec(part);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    const link = /^\[([^\]\n]+)\]\((https:\/\/[^)\s]+)\)$/.exec(part);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}（另開分頁）</a>;
    return part.replace(/\*\*/g, '');
  });
}

function Answer({text}: {text: string}) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length) blocks.push(<ul key={blocks.length}>{items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>);
    items = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = /^[-*•・]\s+(.+)$/.exec(line);
    if (bullet) { items.push(bullet[1]); continue; }
    flush();
    if (!line || /^[-*_]{3,}$/.test(line)) continue;
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    blocks.push(<p key={blocks.length}>{heading ? <strong>{inline(heading[1])}</strong> : inline(line)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

function Sources({sources}: {sources: Source[]}) {
  const seen = new Set<string>();
  const list = sources.filter(s => typeof s?.name === 'string' && !seen.has(s.name) && seen.add(s.name));
  if (!list.length) return null;
  return <section className="ask-sources" aria-label="答案參考的服務資料">
    <p>答案參考的服務資料：</p>
    <ul>{list.map(s => {
      const id = ID_BY_NAME.get(s.name);
      if (id) return <li key={s.name}><a href={serviceUrl(id)}>{s.name}</a></li>;
      return <li key={s.name}>{typeof s.url === 'string' && /^https:\/\//.test(s.url)
        ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}（官方網頁，另開分頁）</a> : s.name}</li>;
    })}</ul>
  </section>;
}

class AskError extends Error {}

async function ask(question: string): Promise<{a: string; sources: Source[]}> {
  let response: Response;
  try {
    response = await fetch(ASK_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({question}),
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

export function AskAI() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>(load);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const ids = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => save(turns), [turns]);
  useEffect(() => { if (open) field.current?.focus(); }, [open]);
  // 新問題或新答案出現時，由該問題開始顯示，方便由頭閱讀答案
  useEffect(() => {
    const last = log.current?.querySelector<HTMLElement>('article:last-of-type');
    if (open && last && log.current) log.current.scrollTop = last.offsetTop - 8;
  }, [turns, open]);

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  async function send(text: string) {
    const question = text.trim().slice(0, MAX);
    if (!question || pending) return;
    setDraft('');
    setPending(true);
    setTurns(t => [...t, {q: question}].slice(-KEEP));
    const settle = (done: Partial<Turn>) => setTurns(t => t.map((turn, i) => i === t.length - 1 ? {...turn, ...done} : turn));
    try {
      settle(await ask(question));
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
      <section id={ids + 'panel'} className="ask-panel" role="dialog" aria-labelledby={ids + 'title'} hidden={!open}
        onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } }}>
        <header>
          <h2 id={ids + 'title'}>AI 問答</h2>
          <button type="button" onClick={close}>關閉</button>
        </header>
        <div className="ask-log" ref={log} role="log" aria-label="問答紀錄">
          <section className="ask-intro" aria-label="使用說明">
            <p>用日常說話描述情況。系統會先在本網站的服務資料中找出相關服務，再由 AI（DeepSeek）整理答案。答案或有錯漏，申請資格及服務安排以負責單位為準。</p>
            <p>每條問題獨立回答，請每次寫清楚想問的情況。</p>
            {turns.length === 0 && <>
              <p>例如：</p>
              <ul className="ask-examples">{EXAMPLES.map(example =>
                <li key={example}><button type="button" disabled={pending} onClick={() => send(example)}>{example}</button></li>)}</ul>
            </>}
          </section>
          {turns.map((turn, i) => <article key={i}>
            <p className="ask-q"><span className="ask-sr">你的問題：</span>{turn.q}</p>
            {turn.a !== undefined && <div className="ask-a">
              <span className="ask-sr">AI 整理的答案：</span>
              <Answer text={turn.a} />
              <Sources sources={turn.sources || []} />
              {!turn.sources?.length && <p>你亦可使用<a href="need.html">按需要找服務</a>，逐步選擇需要。</p>}
            </div>}
            {turn.error && <p className="ask-error">{turn.error}</p>}
          </article>)}
          {pending && <p className="ask-wait" role="status">正在搜尋相關服務及整理答案……</p>}
        </div>
        <form className="ask-form" onSubmit={submit}>
          <label htmlFor={ids + 'q'}>你的問題</label>
          <textarea ref={field} id={ids + 'q'} rows={2} maxLength={MAX} value={draft} aria-describedby={ids + 'note'}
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
