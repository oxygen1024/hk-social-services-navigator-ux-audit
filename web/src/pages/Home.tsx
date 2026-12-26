import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {ArrowRightIcon} from '@heroicons/react/24/outline';
import {Page, Calls, VideoCard} from '../ui';
import {WhereToStart} from '../diagrams';
import {CATEGORIES, SERVICES, fieldUrl} from '../catalog.js';
import {VIDEOS, liveVideo} from '../videos.js';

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

export default function Home() {
  const video = liveVideo(VIDEOS.home);
  return (
    <Page current="index.html" title="尋找社會福利服務">
      <section className="directory-intro" aria-labelledby="home-title">
        <section className="home-welcome">
          <Heading level={1} id="home-title">想搵社福服務，<br />唔知由邊度開始？</Heading>
          <p id="start-guide">唔使記住服務名。先揀邊個需要幫手，再揀遇到嘅困難，就可以睇到可能適合嘅服務、申請條件同聯絡方法。</p>
          <nav className="start-actions" aria-label="開始尋找服務">
            <Button label="按需要找服務" aria-describedby="start-guide" variant="primary" size="lg" href="need.html" endContent={<ArrowRightIcon aria-hidden="true" />} />
          </nav>
          <form role="search" aria-labelledby="home-search-label" action="services.html" className="home-search">
            <label id="home-search-label" htmlFor="home-query">直接搜尋服務</label>
            <input id="home-query" name="q" type="search" enterKeyHint="search" placeholder="輸入服務名稱或關鍵字" />
            <button type="submit">搜尋</button>
          </form>
          <nav className="home-alternatives" aria-label="其他搜尋方法">
            <a href="services.html">瀏覽所有服務</a>
            <a href="centres.html">按地區找中心</a>
          </nav>
        </section>
        {video && <VideoCard id={video} featured heading="AI 問答示範" title="失業又冇錢交租，可以點？" />}
      </section>

      {urgent.length > 0 && <details className="urgent-entry">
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

      <details className="home-guides field-filters">
        <summary>想直接搵社工傾，可以聯絡邊個？</summary>
        <WhereToStart />
        <a href="centres.html">按地區尋找綜合家庭服務中心及其他服務中心</a>
        <Text type="supporting" color="secondary">照顧者支援專線供護老者、殘疾人士及精神復元人士的照顧者使用。</Text>
      </details>

      <Banner status="error" title={<Text id="urgent" weight="bold">緊急求助</Text>} collapsible={false}>
        <Calls items={[['有即時危險', '999', ''], ['照顧者難以支撐（24 小時社工接聽）', '182183', ''], ['懷疑長者受虐：社署 (SWD) 熱線', '23432255', '']]} />
      </Banner>
    </Page>
  );
}
