// 分流題：只在答案會改變結果排序的範疇提問。每題的 rank(service, answer) 傳回
//   {fit: 1}  較合適，排前
//   {fit: -1, note} 可能不適用，放入摺埋部分並註明原因
//   null       與此題無關
// 年齡及評估條件取自各服務頁的門檻（社署及學資處網頁）。

const ASSESS_ROUTES = ['assess', 'invite', 'light'];
const PRE_SCHOOL = ['rehab-eetc', 'rehab-oprs', 'rehab-sccc'];
// 選「6 歲以下」時的說明：特殊幼兒中心收 2 至 6 歲以下兒童；到校學前康復只限就讀參與服務幼稚園的兒童
const PRE_SCHOOL_NOTE = {'rehab-sccc': '適合 2 至 6 歲以下兒童（2 歲以下可預早登記）', 'rehab-oprs': '適合就讀參與服務幼稚園的 6 歲以下兒童'};
const AGE_15 = ['rehab-dac', 'rehab-ivrsc', 'rehab-set'];
// 暫顧服務：六歲或以上的殘疾人士（部分單位只收 15 歲或以上）
const AGE_6 = ['rehab-rrs', 'rehab-drs'];
const AGE_65 = ['ssa', 'socsec-pcssa', 'socsec-gdfj'];
const EDU_LEVEL = {
  'edu-kcfr': ['kg'], 'edu-kgs': ['kg'],
  'edu-school-grants': ['school'], 'edu-dse': ['school'], 'edu-eslasg': ['school'], 'edu-sen': ['kg', 'school'],
  'edu-mtr-student': ['school', 'post'],
  'edu-tsfs': ['post'], 'edu-fasp': ['post'], 'edu-nls': ['post'], 'edu-nmtss': ['post'], 'edu-sssdp': ['post'],
  'edu-enls': ['post', 'adult'], 'edu-cef': ['adult'], 'edu-dae': ['adult'],
};
const LEVEL_LABEL = {kg: '幼稚園', school: '小學及中學', post: '專上', adult: '成人進修'};

export const TRIAGE = {
  elderly: {
    question: '長者是否已接受「安老服務統一評估」？',
    options: [['yes', '已接受評估'], ['no', '未接受評估'], ['unsure', '不清楚']],
    rank(s, a) {
      if (a === 'yes') {
        if (s.id === 'assessment') return {fit: -1, note: '長者已接受評估，一般毋須再申請；如身體狀況有重大轉變，可請負責工作員安排重新評估'};
        return ASSESS_ROUTES.includes(s.route) ? {fit: 1, note: '長者已接受評估，可向社工了解申請或輪候情況'} : null;
      }
      if (s.id === 'assessment' || s.id === 'centres') return {fit: 1, note: '可先由社工安排評估'};
      if (s.route === 'light') return null; // 家居支援服務可用簡易標準評估工具，毋須先接受統一評估
      return ASSESS_ROUTES.includes(s.route) ? {fit: -1, note: '須先接受安老服務統一評估'} : null;
    },
  },
  rehab: {
    question: '服務使用者的年齡',
    options: [['under6', '6 歲以下'], ['6to14', '6 至 14 歲'], ['15plus', '15 歲或以上'], ['unsure', '不清楚']],
    rank(s, a) {
      if (a === 'unsure') return null;
      if (PRE_SCHOOL.includes(s.id)) return a === 'under6' ? {fit: 1, note: PRE_SCHOOL_NOTE[s.id] || '適合 6 歲以下兒童'} : {fit: -1, note: '只適用於 6 歲以下兒童'};
      // 精神健康綜合社區中心：15 歲或以上人士及有精神健康需要的中學生。屬「轉介及社區支援」入口，選 15 歲或以上亦不加分，
      // 否則會排在所有需要之前；6 至 14 歲不摺埋（中學生可使用）
      if (s.id === 'rehab-iccmw') return a === 'under6' ? {fit: -1, note: '服務對象為 15 歲或以上人士及有精神健康需要的中學生'} : null;
      // 住宿照顧：大部分宿舍須年滿 15 歲；輕度智障兒童之家收納 6 至 18 歲的輕度智障兒童（社署住宿照顧類別）
      if (s.id === 'rehab-residential') return a === '15plus' ? {fit: 1, note: '適合 15 歲或以上人士'}
        : {fit: -1, note: a === '6to14' ? '大部分宿舍須年滿 15 歲；6 至 18 歲的輕度智障兒童如無法得到家人適當照顧，可經社工轉介申請輕度智障兒童之家' : '只適用於 6 歲或以上人士，大部分宿舍須年滿 15 歲'};
      if (AGE_15.includes(s.id)) return a === '15plus' ? {fit: 1, note: '適合 15 歲或以上人士'} : {fit: -1, note: '只適用於 15 歲或以上人士'};
      if (AGE_6.includes(s.id)) return a === 'under6' ? {fit: -1, note: '只適用於 6 歲或以上人士（部分單位只收 15 歲或以上）'} : null;
      return null;
    },
  },
  socsec: {
    question: '申請人是否年滿 65 歲？',
    options: [['yes', '65 歲或以上'], ['no', '未滿 65 歲'], ['unsure', '不清楚']],
    rank(s, a) {
      if (a === 'unsure') return null;
      if (AGE_65.includes(s.id)) return a === 'yes' ? {fit: 1, note: '申請人已年滿 65 歲'} : {fit: -1, note: '須年滿 65 歲或以上'};
      if (s.id === 'socsec-sfs' && a === 'yes') return {fit: -1, note: '只適用於 15 至 59 歲人士'};
      return null;
    },
  },
  edu: {
    question: '學生現時就讀哪個階段？',
    options: [['kg', '幼稚園'], ['school', '小學或中學'], ['post', '專上（副學士、高級文憑、學士）'], ['adult', '成人進修'], ['unsure', '不清楚']],
    rank(s, a) {
      const levels = EDU_LEVEL[s.id];
      if (a === 'unsure' || !levels) return null;
      return levels.includes(a) ? {fit: 1, note: `適用於${LEVEL_LABEL[a]}學生`} : {fit: -1, note: `只適用於${levels.map(l => LEVEL_LABEL[l]).join('或')}`};
    },
  },
};
