import {useState} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {ArrowRightIcon, MapPinIcon} from '@heroicons/react/24/outline';
import {Page, Calls, VideoCard} from '../ui';
import {WhereToStart} from '../diagrams';
import {FIELDS, CATEGORIES, SERVICES, fieldUrl} from '../catalog.js';
import {VIDEOS} from '../videos.js';

// Short index entries; the full introductions stay on each field's own page.
const topics: Record<string, string> = {
  relief: '火災意外、拖糧、殮葬費及即時食物',
  bereave: '死亡登記、火葬撒灰及遺產',
  elderly: '送飯、日間照顧、暫託及院舍',
  rehab: '幼兒訓練、社區康復及照顧者支援',
  youth: '成長、情緒、課餘託管及外展',
  socsec: '綜援、傷殘津貼及緊急援助',
  family: '幼兒照顧、寄養、家庭危機及保護',
  edu: '學費、書簿、上學交通及學習支援',
  health: '醫療費減免、身體檢查、情緒輔導及戒毒',
  housing: '公屋、租金援助及過渡性房屋',
  work: '搵工、再培訓及在職家庭津貼',
  daily: '電費煤氣優惠、樂悠咭、復康巴士及平安鐘',
  diverse: '傳譯、外傭求助、新來港及跨境家庭',
  legal: '拖糧工傷、欠債租務及法律諮詢',
  support: '食物援助、露宿者支援及交通優惠',
};
// 急難入口：按「遇到甚麼事」直達緊急現金援助的類別；只顯示已有服務的類別
const URGENT: Record<string, [string, string]> = {
  'relief-disaster': ['火災、水浸或意外之後', '屋企燒咗、家人受傷或離世'],
  'relief-cash': ['突然無錢開飯交租', '失業、家人入院、等緊綜援'],
  'relief-work': ['被拖糧或公司倒閉', '老闆走佬、工傷後無糧出'],
  'relief-death': ['家人離世，無錢辦身後事', '殮葬費、屋企唯一搵錢嘅人走咗'],
  'relief-medical': ['畀唔起醫藥費', '突然重病、要食好貴嘅藥'],
  'relief-basic': ['今日無嘢食或無地方住', '無錢買餸、被迫搬走、露宿'],
};
const urgent = CATEGORIES.filter(([id, , field]: string[]) => field === 'relief' && URGENT[id]
  && SERVICES.some((s: any) => s.cat === id || (s.extraCats || []).includes(id)));
const searchUrl = (term: string) => 'services.html?' + new URLSearchParams({q: term});

export default function Home() {
  // 急難入口：手機預設收起成一行（保持首屏見到服務範疇），平板及電腦預設展開
  const [urgentOpen] = useState(() => window.matchMedia('(min-width: 40rem)').matches);
  return (
    <Page current="index.html" title="尋找社會福利服務">
      <section className="directory-intro" aria-labelledby="home-title">
        <VStack gap={4} hAlign="start" className="home-welcome">
          <Heading level={1} id="home-title">你想搵邊種支援？</Heading>
          <Text>唔使識服務名。揀你或屋企人嘅情況，就可以搵香港社福服務、比較收費，睇下可以聯絡邊個。</Text>
          <nav className="start-actions" aria-label="開始尋找服務">
            <Button label="按需要找服務" variant="primary" size="lg" href="need.html" endContent={<ArrowRightIcon aria-hidden="true" />} />
            <Button label="按地區找中心" variant="secondary" size="lg" href="centres.html" icon={<MapPinIcon aria-hidden="true" />} />
          </nav>
        </VStack>
        <form role="search" aria-labelledby="home-search-label" action="services.html" className="home-search">
          <label id="home-search-label" htmlFor="home-query">直接搜尋服務</label>
          <input id="home-query" name="q" type="search" enterKeyHint="search" placeholder="服務名稱或關鍵字" />
          <button type="submit">搜尋</button>
          <nav aria-label="搜尋例子" className="search-examples">例如
            {['送飯','書簿津貼','交租'].map(term => <a key={term} href={searchUrl(term)}>{term}</a>)}
          </nav>
        </form>
      </section>

      {VIDEOS.home && <section className="home-video-strip" aria-label="認識社福懶人包短片">
        <VideoCard id={VIDEOS.home} heading="跟住短片用網站" title="社福懶人包介紹短片" compact note="1 分鐘認識社福懶人包：點樣搵服務、比較收費同搵社工。" />
      </section>}

      {urgent.length > 0 && <details className="urgent-entry" open={urgentOpen}>
        <summary><Heading level={2} id="urgent-entry-title">而家急需現金、食物或地方住？</Heading></summary>
        <nav aria-labelledby="urgent-entry-title" className="urgent-body">
          <Text>揀你遇到嘅情況：</Text>
          <ul className="urgent-grid">
            {urgent.map(([id]: string[]) => <li key={id}><a href={`${fieldUrl('relief')}#cat-${id}`}>
              <strong>{URGENT[id][0]}</strong><p>{URGENT[id][1]}</p>
              <ArrowRightIcon aria-hidden="true" className="field-arrow" />
            </a></li>)}
          </ul>
          <Text type="supporting" color="secondary">有即時危險請打 999。</Text>
        </nav>
      </details>}

      <section aria-labelledby="browse-fields" className="home-directory">
        <header className="directory-heading">
          <Heading level={2} id="browse-fields">按服務範疇瀏覽</Heading>
          <a href="services.html">查看所有服務<ArrowRightIcon aria-hidden="true" /></a>
        </header>
        <ul className="field-grid">
          {FIELDS.map(field => <li key={field.id}><a href={fieldUrl(field.id)}>
            <strong>{field.label}</strong><p>{topics[field.id] || field.intro}</p>
            <ArrowRightIcon aria-hidden="true" className="field-arrow" />
          </a></li>)}
        </ul>
      </section>

      <section className="home-guides" aria-label="更多搵服務嘅方法">
        <VStack gap={3}>
          <Heading level={2}>想搵人傾下先？</Heading>
          <WhereToStart />
          <Link href="centres.html" hasUnderline>按地區尋找綜合家庭服務中心及其他服務中心</Link>
          <Text type="supporting" color="secondary">照顧者支援專線供護老者、殘疾人士及精神復元人士的照顧者使用。</Text>
        </VStack>
      </section>

      <Banner status="error" title={<Text id="urgent" weight="bold">緊急求助</Text>} collapsible={false}>
        <Calls items={[['有即時危險', '999', ''], ['照顧者難以支撐（24 小時社工接聽）', '182183', ''], ['懷疑長者受虐：社署 (SWD) 熱線', '23432255', '']]} />
      </Banner>
    </Page>
  );
}
