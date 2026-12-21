import {lazy, Suspense, useMemo, useState} from 'react';
import {UNITS, UNIT_LISTS} from './units.js';
import {centreChecked} from './reviews.js';

const CentreMap = lazy(() => import('./CentreMap'));
const rad = Math.PI / 180;
const NEAR_LIMIT = 25;
function distance([lat, lon]: number[], [otherLat, otherLon]: number[]) {
  const a = Math.sin((otherLat-lat)*rad/2)**2 + Math.cos(lat*rad)*Math.cos(otherLat*rad)*Math.sin((otherLon-lon)*rad/2)**2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1,a)));
}
const metaByKind = new Map(UNIT_LISTS.map(m => [m.kind, m]));
const kindOrder = (k: string) => k.startsWith('綜合家庭') ? -1 : UNIT_LISTS.findIndex(m => m.kind === k);
const inMaOnShan = (u: any, mos: boolean) => u.address.some((a: string) => a.includes('馬鞍山') === mos);
const normalize = (s: string) => s.normalize('NFKC').replace(/\s/g, '').toLowerCase();
const generalHours = '星期一至六 09:00–17:00（同類中心一般時間，個別中心或有不同）';

export function UnitList({district, onClearDistrict, kinds}: {district: string | null; onClearDistrict?: () => void; kinds?: string[]}) {
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('all');
  const [showMap, setShowMap] = useState(false);
  const [origin, setOrigin] = useState<number[] | null>(null);
  const [showAllNear, setShowAllNear] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const kindFilter = kinds?.join('|');
  const units = useMemo(() => {
    const search = normalize(query);
    if (!district && !origin && !search) return [];
    return UNITS.filter(u => (!district || u.siteDistrict === district || u.alsoDistricts?.includes(district)) &&
      (!kindFilter || kindFilter.split('|').includes(u.kind)) &&
      (district !== '沙田區' || area === 'all' || inMaOnShan(u, area === 'mos')) &&
      (!search || normalize([u.name, u.agency, ...u.address].join(' ')).includes(search)))
      .sort((a,b) => (origin ? distance(origin, a.point) - distance(origin, b.point) : 0) ||
        kindOrder(a.kind)-kindOrder(b.kind) || a.name.localeCompare(b.name, 'zh-HK'));
  }, [district, kindFilter, area, query, origin]);
  function locate() {
    if (!navigator.geolocation) { setLocationStatus('此瀏覽器未能提供位置，請按地區或屋邨搜尋。'); return; }
    setLocationStatus('正在取得位置…');
    navigator.geolocation.getCurrentPosition(({coords}) => {
      const prevDistrict = district;
      // 定位時改為搜尋全港最近中心，唔好被之前揀落嘅地區鎖死（之後再手動揀地區仍會按該區篩選）
      if (prevDistrict && onClearDistrict) onClearDistrict();
      setArea('all');
      setShowAllNear(false);
      setOrigin([coords.latitude, coords.longitude]);
      setLocationStatus(prevDistrict && onClearDistrict
        ? `已按你的位置搜尋全港最近中心，並已按直線距離排列。（已取消原本的「${prevDistrict}」篩選；實際步行路程視乎道路及中心入口。）`
        : '已按直線距離排列。實際步行路程視乎道路及中心入口。');
    }, () => setLocationStatus('未能取得位置。你仍可選地區或輸入屋邨、街道搜尋。'), {timeout:10000, maximumAge:60000});
  }
  const started = district || origin || query.trim();
  const limitNear = !!(origin && !district && !query.trim() && !showAllNear && units.length > NEAR_LIMIT);
  const shown = limitNear ? units.slice(0, NEAR_LIMIT) : units;
  const lists = UNIT_LISTS.filter(list => shown.some(u => u.kind === list.kind));
  return <section className="centre-directory" aria-label="中心搜尋結果">
    <label>搜尋中心、屋邨或街道<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="例如：馬鞍山、禾輋、恆安邨" /></label>
    {district === '沙田區' && <label>沙田區內地點<select value={area} onChange={e=>setArea(e.target.value)}>
      <option value="all">沙田全區（包括馬鞍山）</option><option value="mos">馬鞍山</option><option value="other">沙田其他地點</option>
    </select></label>}
    <section className="centre-tools" aria-label="位置及地圖">
      <button type="button" disabled={locationStatus === '正在取得位置…'} onClick={locate}>用我的位置按距離排列</button>
      {origin && <button type="button" onClick={()=>{setOrigin(null);setShowAllNear(false);setLocationStatus('已取消距離排序。');}}>取消定位</button>}
      {shown.length > 0 && <button type="button" aria-expanded={showMap} onClick={()=>setShowMap(!showMap)}>{showMap ? '收起地圖' : '顯示地圖'}</button>}
    </section>
    <p role="status">{locationStatus || (started ? '' : '選擇地區，或輸入屋邨、街道名稱，下面就會列出中心的地址、電話及開放時間。按「用我的位置」時才會使用你的位置。')}</p>
    {started && <>
      <p role="status"><strong>{district || '全港'}：{limitNear ? `先顯示最近的 ${shown.length} 間（共 ${units.length} 間中心）` : `${units.length} 間中心`}</strong></p>
      {units.length === 0 && <p>未有符合條件的中心。可清除關鍵字、改選地點或中心類型。</p>}
      {showMap && shown.length > 0 && <Suspense fallback={<p>地圖載入中…</p>}><CentreMap units={shown} /></Suspense>}
      {shown.some(u => u.districts) && <p>此處按中心地址列出。綜合家庭服務中心按住址街段分工，可<a href="https://www.swd.gov.hk/tc/pubsvc/family/cat_family/ifs/ifscbydistrict/index.html" target="_blank" rel="noopener noreferrer">查閱社署服務範圍（另開分頁）</a>。</p>}
      <ul className="centre-results">{shown.map(u => {
        const meta = metaByKind.get(u.kind)!;
        const checked = centreChecked(u);
        const phoneChecked = checked && checked > meta.phoneChecked ? checked : meta.phoneChecked;
        const route = new URL('https://www.google.com/maps/dir/');
        route.search = new URLSearchParams({api:'1', destination:u.point.join(',')}).toString();
        return <li id={'unit-'+u.kind+'-'+u.tel} key={u.kind+u.tel} tabIndex={-1}>
          <header><h3>{u.name}</h3>{origin && <strong>直線約 {distance(origin, u.point).toFixed(1)} 公里</strong>}</header>
          <p>{u.kind} · {u.siteDistrict}{u.meal ? ' · 提供膳食服務' : ''}</p>
          {u.agency && <p>{u.agency}</p>}
          {u.address.map(a=><p key={a}>{a}</p>)}
          <p><strong>開放時間　</strong>{u.hours?.length ? u.hours.join('；') : u.kind.startsWith('長者') ? generalHours : '官方名單未列個別時間，可致電中心查詢。'}</p>
          {checked && <p>中心資料核實日期　<time dateTime={checked}>{checked}</time></p>}
          <p>資料核實日期（主要電話）　<time dateTime={phoneChecked}>{phoneChecked}</time></p>
          <section className="centre-tools" aria-label={u.name+'聯絡及回報'}>
            <a href={'tel:'+u.tel}>{u.tel.slice(0,4)} {u.tel.slice(4)}</a>
            <a href={route.href} target="_blank" rel="noopener noreferrer">前往首個地址（外部地圖）</a>
            <button type="button" onClick={()=>window.dispatchEvent(new CustomEvent('report-centre',{detail:u}))}>資料有誤回報</button>
          </section>
        </li>;
      })}</ul>
      {limitNear && <section className="centre-tools" aria-label="展開全部中心">
        <button type="button" onClick={()=>setShowAllNear(true)}>顯示全港其餘 {units.length - shown.length} 間中心</button>
      </section>}
      {lists.length > 0 && <details><summary>官方名單、地圖資料及來源日期</summary><ul>{lists.map(l=><li key={l.kind}>
        <a href={l.source} target="_blank" rel="noopener noreferrer">社署{l.kind}名單</a>（{l.asOf}） · <a href={l.geoSource} target="_blank" rel="noopener noreferrer">中心位置及開放時間</a>
      </li>)}</ul><p>地圖標示首個地址。部分大廈座標來自<a href="https://data.gov.hk/tc-data/dataset/hk-dpo-als_01-als" target="_blank" rel="noopener noreferrer">政府地址搜尋服務</a>。地區按<a href="https://data.gov.hk/tc-data/dataset/hk-had-json1-hong-kong-administrative-boundaries" target="_blank" rel="noopener noreferrer">民政事務總署行政區界</a>劃分。</p></details>}
    </>}
  </section>;
}
