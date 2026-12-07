// 流程圖（按 diagram-design 規則繪製：直角連線、每圖最多 9 個節點、只有 1 個重點節點）
// 所有內容取自社署網頁及單張；圖中每句亦以 <desc> 提供文字版本，方便讀屏軟件。
import type {ReactNode} from 'react';

const W = 320;
type Tone = 'step' | 'focal' | 'com' | 'res' | 'none';
type BoxSpec = {y: number, title: string, lines?: string[], notes?: string[], tone?: Tone, x?: number, w?: number};

// 盒高：標題一行，其後每行 19px，再加上下留白；取 4 的倍數
const height = (b: BoxSpec) => { const n = (b.lines?.length || 0) + (b.notes?.length || 0); return Math.ceil((39 + 19 * n) / 4) * 4; };

function Box(b: BoxSpec) {
  const {x = 8, w = W - 16, tone = 'step'} = b;
  const h = height(b);
  return (
    <g className={`dg-box dg-${tone}`}>
      <rect x={x} y={b.y} width={w} height={h} rx={6} />
      <text x={x + 12} y={b.y + 27} className="dg-title">{b.title}</text>
      {(b.lines || []).map((l, i) => <text key={l} x={x + 12} y={b.y + 46 + 19 * i} className="dg-line">{l}</text>)}
      {(b.notes || []).map((l, i) => <text key={l} x={x + 12} y={b.y + 46 + 19 * ((b.lines?.length || 0) + i)} className="dg-note">{l}</text>)}
    </g>
  );
}

// 由上而下的直線箭咀（兩端 x 相同）
const Down = ({id, x = 40, y1, y2}: {id: string, x?: number, y1: number, y2: number}) =>
  <line x1={x} y1={y1} x2={x} y2={y2 - 2} className="dg-arrow" markerEnd={`url(#${id}-arrow)`} />;
// 由左邊直線分出，指向右方的盒
const Branch = ({id, y, x1 = 20, x2 = 40}: {id: string, y: number, x1?: number, x2?: number}) =>
  <line x1={x1} y1={y} x2={x2 - 2} y2={y} className="dg-arrow" markerEnd={`url(#${id}-arrow)`} />;

function Figure({id, title, desc, h, caption, children}: {id: string, title: string, desc: string, h: number, caption?: ReactNode, children: ReactNode}) {
  return (
    <figure className="dg-figure">
      <div className="dg-scroll">
        <svg viewBox={`0 0 ${W} ${h}`} width={W} height={h} role="img" aria-labelledby={`${id}-title ${id}-desc`} className="dg">
          <title id={`${id}-title`}>{title}</title>
          <desc id={`${id}-desc`}>{desc}</desc>
          <defs>
            <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" className="dg-head" />
            </marker>
          </defs>
          {children}
        </svg>
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

// 1. 資助長期護理服務：統一評估及兩條輪候隊（社署「安老服務統一評估機制」單張，2026 年 4 月）
function LongTermCare() {
  const id = 'dg-ltc';
  const a: BoxSpec = {y: 8, title: '① 向負責工作員提出申請', lines: ['醫務社會服務部、綜合家庭服務中心，', '或長者服務單位（例如長者地區中心）']};
  const b: BoxSpec = {y: 108, title: '② 安老服務統一評估', lines: ['評估員家訪及會面，評估不收費'], tone: 'focal'};
  const c: BoxSpec = {y: 188, title: '③ 解釋評估結果及已配對的服務', lines: ['評估結果有效 12 個月']};
  const d: BoxSpec = {y: 268, x: 40, w: 272, tone: 'none', title: '評估未確定有長期護理需要', lines: ['不能申請資助長期護理服務']};
  const e: BoxSpec = {y: 344, x: 40, w: 272, tone: 'com', title: '配對社區照顧：輪候社區照顧服務', lines: ['體弱長者家居照顧服務', '長者日間護理中心／單位'],
    notes: ['只可申請評估已配對的服務', '身體轉差可再評估；如改配院舍，', '沿用首次輪候社區照顧的申請日期']};
  const f: BoxSpec = {y: 496, x: 40, w: 272, tone: 'res', title: '配對院舍照顧：輪候院舍', lines: ['護理安老院、護養院'],
    notes: ['可同時申請社區照顧服務；開始使用後，', '院舍申請列作「非活躍」，亦可自願轉為', '非活躍；恢復活躍後按原本申請日期輪候']};
  const mid = (s: BoxSpec) => s.y + height(s) / 2;
  const bottom = f.y + height(f) + 8;
  return (
    <Figure id={id} h={bottom} title="資助長期護理服務：申請及輪候流程"
      desc="第一步，長者或家人向醫務社會服務部、綜合家庭服務中心或長者服務單位（例如長者地區中心）的負責工作員提出申請。第二步，接受安老服務統一評估，評估員家訪及會面，評估不收費。第三步，負責工作員解釋評估結果及已配對的服務，結果有效 12 個月。評估未確定有長期護理需要的，不能申請資助長期護理服務；配對社區照顧，可輪候體弱長者家居照顧服務或長者日間護理中心／單位，只可申請評估已配對的服務；身體轉差可再評估，如改配院舍，沿用首次輪候社區照顧的申請日期；配對院舍照顧，可輪候護理安老院或護養院，並可同時申請社區照顧服務；開始使用社區照顧服務後，院舍申請會列作非活躍，亦可自願轉為非活躍；恢復為活躍後，按原本的申請日期輪候。"
      caption={<>評估後如情況或健康出現重大轉變，需要另一類長期護理服務，負責工作員會安排重新評估，或跟進更改輪候服務的類別。資料來源：社署「安老服務統一評估機制」單張（2026 年 4 月）及中央輪候冊統計附註（2026 年 10 月）。各類服務的輪候人數及時間每月更新，見<a href="https://www.swd.gov.hk/tc/pubsvc/elderly/elderly_info/assess/scnam_cwl/">社署統評機制及中央輪候冊網頁</a>。</>}>
      <Down id={id} y1={88} y2={108} />
      <Down id={id} y1={168} y2={188} />
      <line x1={20} y1={248} x2={20} y2={mid(f)} className="dg-spine" />
      <Branch id={id} y={mid(d)} />
      <Branch id={id} y={mid(e)} />
      <Branch id={id} y={mid(f)} />
      <Box {...a} /><Box {...b} /><Box {...c} /><Box {...d} /><Box {...e} /><Box {...f} />
    </Figure>
  );
}

// 2. 不知從何開始（首頁文字的圖像版本）
function WhereToStart() {
  const id = 'dg-start';
  const rows: [string, BoxSpec][] = [
    ['任何人或家庭', {y: 36, title: '綜合家庭服務中心', lines: ['提供輔導、轉介等服務'], tone: 'focal'}],
    ['長者', {y: 108, title: '長者地區中心', lines: ['或長者鄰舍中心']}],
    ['兒童及青少年', {y: 180, title: '綜合青少年服務中心'}],
    ['殘疾人士', {y: 232, title: '殘疾人士地區支援中心'}],
    ['照顧者', {y: 284, title: '照顧者支援專線', lines: ['182 183（24 小時）']}],
    ['其他查詢', {y: 356, title: '社署熱線', lines: ['2343 2255']}],
  ];
  const place = (b: BoxSpec): BoxSpec => ({...b, x: 128, w: 184});
  const last = rows[rows.length - 1][1];
  return (
    <Figure id={id} h={last.y + height(last) + 8} title="不知從何開始：先找這裏"
      desc="任何個人或家庭：綜合家庭服務中心，提供輔導、轉介等服務。長者：長者地區中心或長者鄰舍中心。兒童及青少年：綜合青少年服務中心。殘疾人士：殘疾人士地區支援中心。照顧者：照顧者支援專線 182 183，24 小時。其他查詢：社署熱線 2343 2255。">
      <text x={8} y={22} className="dg-head-label">需要協助的是</text>
      <text x={128} y={22} className="dg-head-label">可以先找</text>
      {rows.map(([who, b]) => { const y = b.y + height(b) / 2; return (
        <g key={who}>
          <text x={8} y={y + 5} className="dg-who">{who}</text>
          <line x1={104} y1={y} x2={126} y2={y} className="dg-arrow" markerEnd={`url(#${id}-arrow)`} />
        </g>); })}
      {rows.map(([who, b]) => <Box key={who} {...place(b)} />)}
    </Figure>
  );
}

// 3. 康復服務中央轉介系統（社署網頁）
function RehabReferral() {
  const id = 'dg-crs';
  const a: BoxSpec = {y: 8, title: '① 聯絡社工', lines: ['醫務社會服務部、綜合家庭服務中心、', '特殊學校或康復服務的社工']};
  const b: BoxSpec = {y: 108, title: '② 社工轉介至中央轉介系統', lines: ['統一登記及輪候，申請免費'], tone: 'focal'};
  const c: BoxSpec = {y: 188, x: 40, w: 272, tone: 'com', title: '日間服務', lines: ['由社工轉介登記；詳情可向轉介社工查詢']};
  const d: BoxSpec = {y: 264, x: 40, w: 272, tone: 'res', title: '住宿服務', lines: ['智障或肢體傷殘人士須先接受', '殘疾人士住宿服務評估'],
    notes: ['有住宿需要：按配對類別輪候', '沒有住宿需要：轉介日間或社區支援', '成人住宿可列「非活躍」，保留申請日期']};
  const mid = (s: BoxSpec) => s.y + height(s) / 2;
  return (
    <Figure id={id} h={d.y + height(d) + 8} title="康復服務中央轉介系統：申請流程"
      desc="第一步，聯絡醫務社會服務部、綜合家庭服務中心、特殊學校或康復服務的社工。第二步，社工轉介至康復服務中央轉介系統，統一登記及輪候，申請免費。日間服務：由社工轉介登記，編配詳情可向轉介社工查詢。住宿服務：智障或肢體傷殘人士須先接受殘疾人士住宿服務評估；有住宿需要的按配對類別輪候；沒有住宿需要的，社工會轉介日間訓練或社區支援服務；輪候成人住宿服務的人士可申請把個案列為非活躍，保留原來的申請日期。"
      caption="社區支援服務可直接向服務單位申請，毋須經中央轉介系統。資料來源：社署康復服務中央轉介系統網頁。">
      <Down id={id} y1={88} y2={108} />
      <line x1={20} y1={168} x2={20} y2={mid(d)} className="dg-spine" />
      <Branch id={id} y={mid(c)} />
      <Branch id={id} y={mid(d)} />
      <Box {...a} /><Box {...b} /><Box {...c} /><Box {...d} />
    </Figure>
  );
}

// 4. 綜援申請（社署綜援網頁）
function Cssa() {
  const id = 'dg-cssa';
  const a: BoxSpec = {y: 8, title: '① 先看三項條件', tone: 'focal',
    lines: ['居港：成為居民不少於 1 年並在港住滿 1 年', '入息：低於綜援認可的每月需要總額', '資產：不超過社署所定限額']};
  const b: BoxSpec = {y: 124, title: '② 準備證明文件', lines: ['身份、住屋開支、資產證明等']};
  const c: BoxSpec = {y: 204, title: '③ 向社會保障辦事處申請', lines: ['親身、電話、傳真、電郵、郵遞或網上；', '亦可由政府部門或非政府機構轉介']};
  const d: BoxSpec = {y: 304, title: '④ 約見及家訪', lines: ['社署職員查核實際情況及資料']};
  return (
    <Figure id={id} h={d.y + height(d) + 8} title="綜援：申請流程"
      desc="第一步，先看三項條件：居港，取得香港居民身份不少於 1 年，並在取得身份後在港總共居住滿 1 年；入息，家庭每月可評估總入息低於綜援認可的每月需要總額；資產，不超過社署所定限額。第二步，準備身份、住屋開支、資產等證明文件。第三步，向住址所屬的社會保障辦事處申請，可親身、電話、傳真、電郵、郵遞或網上申請，亦可由政府部門或非政府機構轉介。第四步，社署職員約見及家訪，查核實際情況及資料。"
      caption="18 歲以下的香港居民可獲豁免居港 1 年的規定。15 至 59 歲身體健全的申請人，如失業或工作入息／時數少於社署標準，須參加自力更生支援計劃。申請不收費。資料來源：社署綜援網頁及「申請時須提供的證明文件」。">
      <Down id={id} y1={104} y2={124} />
      <Down id={id} y1={184} y2={204} />
      <Down id={id} y1={284} y2={304} />
      <Box {...a} /><Box {...b} /><Box {...c} /><Box {...d} />
    </Figure>
  );
}

const BY_SERVICE: Record<string, () => ReactNode> = {
  assessment: LongTermCare, 'frail-home': LongTermCare, daycare: LongTermCare, 'subsidised-rc': LongTermCare,
  'rehab-crs': RehabReferral, 'socsec-cssa': Cssa,
};
export const hasDiagram = (id: string) => !!BY_SERVICE[id];
export const ServiceDiagram = ({id}: {id: string}) => { const D = BY_SERVICE[id]; return D ? <D /> : null; };
export {WhereToStart};
