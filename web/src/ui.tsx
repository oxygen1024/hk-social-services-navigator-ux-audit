// 共用：頁面框架（頂部導航、頁尾）、重點文字、電話列表、表格。
import {useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Layout, LayoutContent, VStack, HStack, Card} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {Table} from '@astryxdesign/core/Table';
import {ROUTES, TERMS, FIELDS, fieldUrl} from './catalog.js';
import {latestReview} from './reviews.js';
import {LANDSCAPE} from './videos.js';
import {ListCount, SuggestionButton} from './features';
import {AskAI} from './AskAI';

const GROUPS = [
  {label: '搜尋及配對', links: [['need.html','按需要找服務'], ['services.html','所有服務']]},
  {label: '服務範疇', links: FIELDS.map(field => [fieldUrl(field.id), field.label])},
  {label: '地區中心', links: [['centres.html','按地區找中心']]},
];

// 每頁首次出現的名詞於中文後加上英文；**文字** 為重點，以粗體顯示。
// 2026-12-21 用家批准（參考 GOV.UK 只在關鍵處用粗體）：重點太多等於沒有重點，
// 只有含數字、金額、百分比、中文數目字或「免費／全免」的重點才顯示粗體，其餘照常顯示；資料內的 ** 標記保留不刪。
const KEY_SHOWN = /[0-9０-９$＄%％一二兩三四五六七八九十百千萬半]|免費|全免/;
export function useTerms(initial: string[] = []) {
  const seen = new Set<string>(initial);
  const map = Object.fromEntries(TERMS);
  // 名稱可能含括號等符號（例如「保護兒童支援服務 (ChildPRO)」），要先轉義才可放入正則表達式
  const re = new RegExp(TERMS.map(([zh]: string[]) => zh.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  // 英文放在重點粗體之外
  function annotate(text: string, key: string, isKey: boolean): ReactNode[] {
    const out: ReactNode[] = [];
    const push = (t: string, k: string) => t && out.push(isKey ? <Text key={k} weight="bold" className="key">{t}</Text> : t);
    let last = 0;
    for (const m of text.matchAll(re)) {
      const en = map[m[0]];
      if (seen.has(en)) continue;
      seen.add(en);
      const end = m.index! + m[0].length;
      push(text.slice(last, end), `${key}-${end}k`);
      out.push(<Text key={`${key}-${end}`} color="secondary" lang="en" className="term-en"> ({en})</Text>);
      last = end;
    }
    push(text.slice(last), `${key}-end`);
    return out;
  }
  return function rich(text = ''): ReactNode {
    return text.split(/\*\*(.+?)\*\*/g).flatMap((part, i) => annotate(part, `p${i}`, i % 2 === 1 && KEY_SHOWN.test(part)));
  };
}
// 名稱內已有的名詞視作已出現
export const termsIn = (name: string) => TERMS.filter(([zh]: string[]) => name.includes(zh)).map(([, en]: string[]) => en);

// 七位數熱線按官方寫法分組：綜合戒煙熱線 1833 183、平和基金戒賭熱線 183 4633
const TEL_DISPLAY: Record<string, string> = {'1833183': '1833 183', '1834633': '183 4633'};
export const telText = (n: string) => TEL_DISPLAY[n] ?? (n.length === 6 ? `${n.slice(0, 3)} ${n.slice(3)}` : n.length === 8 ? `${n.slice(0, 4)} ${n.slice(4)}` : n);
// 機構沒有公開電話、只有網上表格：號碼一欄放網址，連結開啟該表格。WhatsApp 文字支援號碼以 WhatsApp 開啟，其餘撥號
export const isWebContact = (n: string) => /^https?:/.test(n);
export const contactLink = (who: string, n: string) => isWebContact(n) ? {href: n, text: '網上聯絡表格'} : /WhatsApp/.test(who) ? {href: `https://wa.me/852${n}`, text: `WhatsApp ${telText(n)}`} : {href: `tel:${n}`, text: telText(n)};

export function Calls({items}: {items: string[][]}) {
  return (
    <List hasDividers edge="flush">
      {items.map(([who, n, hours]) => (
        <ListItem
          key={who + n}
          label={<Text>{who}</Text>}
          description={hours ? <Text color="secondary">{hours}</Text> : undefined}
          endContent={<Link href={contactLink(who, n).href} hasUnderline type="large"><Text weight="bold" hasTabularNumbers>{contactLink(who, n).text}</Text></Link>}
        />
      ))}
    </List>
  );
}

export function Tags({s}: {s: any}) {
  return (
    <HStack gap={3} wrap="wrap" className="service-facts">
      <dl><dt>{s.aid ? '援助' : '費用'}</dt><dd>{s.aid || s.fund}</dd></dl>
      <dl><dt>申請</dt><dd>{s.routeLabel || ROUTES[s.route]}</dd></dl>
    </HStack>
  );
}

export function DataTable({rows, rich}: {rows: string[][]; rich: (t: string) => ReactNode}) {
  const [head, ...body] = rows;
  const columns = head.map((h, i) => ({key: String(i), header: h || ' ', renderCell: (r: any) => rich(r[i])}));
  return <Table data={body.map((r, id) => ({...r, id}))} columns={columns} idKey="id" density="compact" />;
}

const sizes = [['標準', '100%'], ['大', '115%'], ['特大', '130%']] as const;
const sizeKey = 'hkcare-text-size';
function SiteNav() {
  const [size, setSize] = useState(() => {
    try { return sizes.findIndex(([, value]) => value === localStorage.getItem(sizeKey)); }
    catch { return 0; }
  });
  const index = Math.max(0, size);
  const header = useRef<HTMLElement>(null);
  const settings = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    const bar = header.current!;
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--care-header-height', bar.offsetHeight + 'px');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    let last = Math.max(window.scrollY, 0);
    const scroll = () => {
      const y = Math.max(window.scrollY, 0);
      if (y > bar.offsetHeight && Math.abs(y - last) < 8) return;
      bar.toggleAttribute('data-away', y > bar.offsetHeight && y > last);
      last = y;
    };
    window.addEventListener('scroll', scroll, {passive: true});
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', scroll);
      root.style.removeProperty('--care-header-height');
    };
  }, []);
  useLayoutEffect(() => {
    document.documentElement.style.fontSize = sizes[index][1];
  }, [index]);
  useEffect(() => {
    const dismiss = (e: PointerEvent) => {
      header.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(panel => {
        if (!panel.contains(e.target as Node)) panel.open = false;
      });
    };
    document.addEventListener('pointerdown', dismiss);
    return () => {document.removeEventListener('pointerdown', dismiss);};
  }, []);
  function choose(i: number) {
    setSize(i);
    try { localStorage.setItem(sizeKey, sizes[i][1]); } catch { /* available for this page */ }
    settings.current!.open = false;
    settings.current!.querySelector('summary')!.focus();
  }
  const here = location.pathname.split('/').pop() || 'index.html';
  const active = here === 'service.html' ? 'service.html?id=' + new URLSearchParams(location.search).get('id') : here;
  const currentField = here === 'services.html' && FIELDS.find(f => f.id === new URLSearchParams(location.search).get('field'));
  function destinations(links: string[][]) {
    return <ul>{links.map(([href,label]) => <li key={href}><a href={href}
      aria-current={href === (currentField ? fieldUrl(currentField.id) : active) ? 'page' : undefined}>{label}</a></li>)}</ul>;
  }
  return <header id="page-top" tabIndex={-1} ref={header} className="care-header" onKeyDown={e => {
    const open = (e.target as HTMLElement).closest<HTMLDetailsElement>('details[open]');
    // preventDefault：已用 Esc 收起選單，其他元件（例如 AI 問答面板）不再處理這次 Esc
    if (open && e.key === 'Escape') {e.preventDefault(); open.open = false; open.querySelector('summary')?.focus();}
  }} onBlur={e => {
    // 只在鍵盤把焦點移到選單外時收起。Safari 按連結時不會轉移焦點（relatedTarget 為 null），
    // 如在此收起選單，連結便會在按下前消失；按選單外的地方由 pointerdown 處理。
    const open = e.target.closest('details[open]');
    if (open && e.relatedTarget && !open.contains(e.relatedTarget as Node)) open.removeAttribute('open');
  }}>
    <section className="care-tools" aria-label="網站工具">
      <a href="index.html" className="care-name"><img src="favicon.png" width="32" height="32" alt="" />社福懶人包</a>
      <nav className="wide-nav" aria-label="主選單">
        {GROUPS.map(group => group.links.length === 1 ? <a className="care-group" key={group.label}
          href={group.links[0][0]} aria-current={active === group.links[0][0] ? 'page' : undefined}>{group.label}</a> : <details key={group.label} name="header-options" className="care-group">
          <summary data-current={group.links.some(([href]) => href === active) || undefined}>{group.label}</summary>
          <section className="drop-list">{destinations(group.links)}</section>
        </details>)}
      </nav>
      <details className="care-menu" name="header-options">
        <summary>選單</summary>
        <nav className="care-links" aria-label="主選單">
          {GROUPS.map(group => <section key={group.label}><strong>{group.label}</strong>{destinations(group.links)}</section>)}
        </nav>
      </details>
      <details name="header-options" ref={settings} className="care-size" onKeyDown={e => {
        if (e.key === 'Escape' && e.currentTarget.open) { e.preventDefault(); e.currentTarget.open = false; e.currentTarget.querySelector('summary')!.focus(); }
      }}>
        <summary aria-label={'更改字級，目前' + sizes[index][0]}>字級 ▾</summary>
        <section aria-label="選擇字級">{sizes.map(([label], i) =>
          <button key={label} type="button" aria-pressed={i === index} onClick={() => choose(i)}>{label}</button>
        )}</section>
      </details>
      <a className="care-list" href="list.html" aria-current={active === 'list.html' ? 'page' : undefined}><ListCount /></a>
      <a className="care-help" href="index.html#urgent">急事求助</a>
    </section>

  </header>;
}

export function Page({current, title, children}: {current: string; title?: string; children: ReactNode}) {
  useEffect(() => {
    if (title && document.body.dataset.page !== 'home') document.title = `${title}｜社福懶人包`;
  }, [title]);
  const backToTop = () => {
    window.scrollTo({top: 0, behavior: 'instant'});
    document.querySelector<HTMLAnchorElement>('.care-name')?.focus({preventScroll: true});
  };
  const skipToMain = (e: {preventDefault(): void}) => {
    const main = document.getElementById('astryx-app-shell-main');
    if (!main) return;
    e.preventDefault();
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus();
    main.scrollIntoView();
  };
  return (
    <>
    <a className="skip-link" href="#astryx-app-shell-main" onClick={skipToMain}>跳至內容</a>
    <SiteNav />
    <AppShell height="auto">
      <Layout height="auto" contentWidth={1180}>
        <LayoutContent padding={4} className="page-content">
          <VStack gap={6}>
            {children}

          </VStack>
        </LayoutContent>
      </Layout>
    </AppShell>
    <footer className="site-footer" aria-label="網站頁尾"><section>
      <nav aria-label="頁底導航">
        <a href="index.html">首頁</a><a href="need.html">按需要找服務</a>
        <a href="services.html">所有服務</a><a href="centres.html">中心目錄</a><a href="list.html">我的清單</a>
        <button type="button" onClick={backToTop}>↑ 返回頂部</button>
      </nav>
      <p>資料來自政府部門及服務機構。社福懶人包為獨立網站，申請資格及服務安排以負責單位為準。</p>
      <p>資料最新更新日期　<time dateTime={latestReview}>{latestReview}</time>　·　各服務及中心另列核實日期。</p>
    </section></footer>
    <AskAI />
    <SuggestionButton />
    </>
  );
}

// YouTube 短片：未按播放前只顯示縮圖（一張圖片，來自 i.ytimg.com），不載入 YouTube 播放器，
// 因此不會執行 YouTube 的程式或設 cookie；按播放後才載入私隱加強模式（youtube-nocookie.com）播放器。
// compact=true 時在手機未播放前顯示橫向精簡播放卡，令短片穩放上半頁而不擠走首屏重要內容；按下即展開完整比例播放器。
export function VideoCard({id, heading, title, compact, note, featured}: {id?: string; heading: string; title: string; compact?: boolean; featured?: boolean; note?: string}) {
  const [playing, setPlaying] = useState(false);
  if (!id) return null;
  const wide = LANDSCAPE.has(id);
  const box = {width: '100%', aspectRatio: wide ? '16 / 9' : '9 / 16', border: 0};
  const cls = ['video-card', wide ? 'video-card-wide' : 'video-card-portrait', compact && !playing ? 'video-card-compact' : ''].filter(Boolean).join(' ');
  const media = playing ? (
    <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`} title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
      style={box} />
  ) : (
    <button type="button" className="video-poster" style={compact ? undefined : box} onClick={event => {
        if (featured) event.currentTarget.scrollIntoView({block: 'center', behavior: 'instant'});
        setPlaying(true);
      }} aria-label={`播放：${featured ? heading + '，' : ''}${title}`}>
      <img src={`https://i.ytimg.com/vi/${id}/${featured ? 'maxresdefault' : 'hqdefault'}.jpg`}
        onError={event => { const img = event.currentTarget; if (img.src.endsWith('/maxresdefault.jpg')) img.src = img.src.replace('maxresdefault', 'hqdefault'); }} alt="" loading={featured ? "eager" : "lazy"} decoding="async" />
      <i className="video-play" aria-hidden="true" />
    </button>
  );
  if (featured) return (
    <figure className={`home-film ${cls}`}>
      {media}
      <figcaption>
        <strong>{heading}</strong>
        {playing ? <a href={`https://youtube.com/shorts/${id}`} target="_blank" rel="noopener noreferrer">在 YouTube 觀看（另開分頁）</a> : title}
      </figcaption>
    </figure>
  );
  return (
    <div className={cls} style={playing || !compact ? {maxWidth: wide ? 515 : 261} : undefined}>
      <Card padding={3}>
        {playing ? (
          <VStack gap={2}>
            <Text weight="bold">{heading}</Text>
            {media}
          </VStack>
        ) : (
          <div className="video-card-inner">
            <div className="video-card-meta">
              <Text weight="bold">{heading}</Text>
              {note && <Text type="supporting" color="secondary" className="video-card-note">{note}</Text>}
              {compact && <Text type="supporting" color="secondary" className="video-tap-hint">按此播放短片</Text>}
            </div>
            {media}
          </div>
        )}
      </Card>
    </div>
  );
}
