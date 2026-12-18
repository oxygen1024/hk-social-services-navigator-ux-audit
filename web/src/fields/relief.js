// 緊急現金援助：遇上突發急難，短時間內需要現金、食物或住宿的援助。
// 每項資料均取自營辦機構或政府部門的官方網頁；官方沒有列明的金額、審批時間，一律不寫。
const CHECKED = "2026-12-18";
const HAD = "https://www.had.gov.hk/tc/public_services";
const SWD = "https://www.swd.gov.hk/tc";

export const FIELD = {
  id: "relief",
  label: "緊急現金援助",
  intro: "火災、意外、家人離世、被拖欠薪金、突然沒有收入，短時間內需要現金、食物或住宿，可由這裏開始。這裏列出的援助不用長時間輪候。",
};

// 按「遇到甚麼事」分類，而不是按部門分類
export const CATEGORIES = [
  ["relief-disaster", "火災、天災及意外之後"],
  ["relief-cash", "突然沒有錢應付生活"],
  ["relief-work", "被拖欠薪金、工傷或公司倒閉"],
  ["relief-death", "家人離世，需要殮葬費"],
  ["relief-medical", "重病及醫療開支"],
  ["relief-basic", "即時食物及住宿"],
];

export const NEEDS = {
  "relief-fire": { label: "火災、水浸、颱風或意外之後", eg: "住所燒毀、家人在意外中受傷或離世" },
  "relief-money": { label: "突然沒有錢應付生活", eg: "失業、家人入院、等候綜援批核期間" },
  "relief-wage": { label: "被拖欠薪金或公司倒閉", eg: "僱主失蹤、公司突然結業、工傷後沒有收入" },
  "relief-death": { label: "家人離世，沒有錢辦理身後事", eg: "殮葬費、家中唯一賺錢的人離世" },
  "relief-medical": { label: "付不起醫療費或藥費", eg: "突然患重病、長期服用昂貴藥物" },
  "relief-food": { label: "今天沒有食物或沒有地方住", eg: "沒有錢買食物、被迫遷出、露宿" },
  "relief-unsure": { label: "不清楚", eg: "不知道自己的情況可以申請哪一項" },
};

// 其他範疇已有的服務，同樣屬於急難時可用的援助：一併列在本範疇的類別及需要之下。
// [服務 id, 額外類別, 額外需要]
export const ALSO = [
  ["socsec-er", ["relief-disaster", "relief-basic"], ["relief-fire", "relief-food", "relief-unsure"]],
  ["socsec-tava", ["relief-disaster"], ["relief-fire"]],
  ["socsec-cleic", ["relief-disaster"], ["relief-fire"]],
  ["socsec-cssa", ["relief-cash"], ["relief-money", "relief-unsure"]],
  ["support-food", ["relief-basic"], ["relief-food", "relief-money"]],
  ["support-sleeper", ["relief-basic"], ["relief-food"]],
  ["health-waiver", ["relief-medical"], ["relief-medical"]],
  ["health-sf", ["relief-medical"], ["relief-medical"]],
  ["health-mss", ["relief-medical"], ["relief-medical", "relief-unsure"]],
];

// 其他範疇的服務頁「急需現金或即時援助？」一段顯示哪些類別的援助
export const URGENT_FOR_FIELD = {
  elderly: ["relief-cash", "relief-medical"],
  rehab: ["relief-cash", "relief-medical"],
  youth: ["relief-cash"],
  socsec: ["relief-cash", "relief-basic"],
  family: ["relief-cash", "relief-basic"],
  edu: ["relief-cash"],
  health: ["relief-medical", "relief-cash"],
  housing: ["relief-basic", "relief-cash"],
  work: ["relief-work", "relief-cash"],
  support: ["relief-basic", "relief-cash"],
};

export const SERVICES = [
  {
    id: "relief-gccf",
    cat: "relief-disaster",
    name: "華人慈善基金及特別援助基金",
    en: "General Chinese Charities Fund and Special Aid Fund",
    org: "民政事務總署",
    fund: "毋須供款",
    aid: "現金援助金",
    route: "direct",
    routeLabel: "向當區民政事務處申請",
    needs: ["relief-fire", "relief-unsure"],
    what: "遇上自然災害或意外事故而有急需的香港居民，可向當區民政事務處申請緊急援助金。華裔人士由華人慈善基金發放，非華裔人士由特別援助基金發放。",
    rule: "適用於下列人士：",
    who: [
      "遭逢**自然災害或意外事故**而有急需的**香港居民**",
      "華人慈善基金：有需要的華裔家庭或人士",
      "特別援助基金：有需要的非華裔家庭或人士",
    ],
    free: [
      "所有申請須經有關民政事務處審批，以評定申請人所面對的**財政困難情況**",
      "民政事務總署網頁沒有列明援助金額及審批所需時間，申請時請向民政事務處查詢",
      "香港居民在**香港境外**因災難事故嚴重受傷或死亡的申請，須經由**入境事務處**向民政事務總署提交",
    ],
    helps: ["向遭逢自然災害或意外事故而有急需的人士發放緊急援助金"],
    steps: [
      ["找出當區民政事務處", "在民政事務總署網頁查看各區民政諮詢中心的地址及電話。"],
      ["遞交申請", "受本地事故影響的人士向當區民政事務處遞交申請。"],
      ["民政事務處審批", "民政事務處評定申請人所面對的財政困難情況後決定是否發放。"],
    ],
    how: "向當區民政事務處遞交申請。可先致電當區民政諮詢中心，查詢所需文件及援助金額。",
    contacts: [["民政事務總署電話諮詢中心（一般查詢）", "28352500", "辦公時間內"]],
    links: [
      ["各區民政諮詢中心地址及電話", HAD + "/public_enquiry_services/ctec.php"],
      ["民政事務總署：緊急事故支援服務", HAD + "/emergency_services/emergency.htm"],
    ],
    ask: ["我的情況可否申請？", "援助金額多少，多久有結果？", "需要帶甚麼文件？"],
    source: HAD + "/general_chinese_charities_fund_and_special_aid_fund/",
    sourceLabel: "民政事務總署網頁",
    checked: CHECKED,
    forWhom: ["住所發生火災，急需現金應付生活", "家人在意外中受傷或離世，家庭即時有經濟困難", "非華裔居民遇上災害或意外，需要緊急援助"],
    userLabel: "對受影響人士",
    elder: "遇上災害或意外後，可獲發緊急援助金應付急需。",
    carer: "家人或朋友可協助聯絡當區民政事務處，查詢申請方法及所需文件。",
    note: "網頁另提供印尼語、印度語、尼泊爾語、旁遮普語、他加祿語、泰語、烏爾都語及越南語單張。",
  },
  {
    id: "relief-trust",
    cat: "relief-cash",
    name: "慈善信託基金（社署）",
    en: "Charitable Trust Funds",
    alias: ["李寶椿慈善信託基金", "鄧肇堅何添慈善基金", "蒲魯賢慈善信託基金", "群芳救援信託基金"],
    org: "社署",
    fund: "毋須供款",
    aid: "指定用途的臨時經濟援助",
    route: "referral",
    routeLabel: "經綜合家庭服務中心或醫務社工申請",
    needs: ["relief-money", "relief-medical", "relief-unsure"],
    what: "有緊急經濟困難而缺乏其他支援的個人或家庭，可經社工申請慈善信託基金的臨時經濟援助。4 個主要基金是李寶椿慈善信託基金、鄧肇堅何添慈善基金、蒲魯賢慈善信託基金及群芳救援信託基金。",
    rule: "適用於下列人士：",
    who: ["有**緊急經濟困難**而**缺乏其他支援**的個人或家庭"],
    free: [
      "各慈善信託基金有不同的申請資格及援助類別",
      "申請人須由有關服務單位**審核家庭及經濟狀況**",
      "批核後，申請人須**提交單據**，以確保援助用於指定用途",
      "社署網頁沒有列明援助金額及審批所需時間",
    ],
    helps: ["為有緊急經濟困難的個人或家庭提供臨時經濟援助"],
    steps: [
      ["聯絡社工", "向社署或非政府機構的綜合家庭服務中心／綜合服務中心，或醫院的醫務社會服務部查詢。"],
      ["社工審核", "服務單位審核申請人的家庭及經濟狀況，並按情況選擇合適的基金。"],
      ["批核及提交單據", "申請獲批後，申請人提交有關單據，確保援助用於指定用途。"],
    ],
    how: "不能自行直接向基金申請。請聯絡就近的綜合家庭服務中心，或住院時向醫務社工查詢。",
    contacts: [["社署熱線", "23432255", ""]],
    links: [
      ["按地區尋找綜合家庭服務中心", "centres.html"],
      ["社署：醫務社會服務", SWD + "/pubsvc/medical/cat_medical/index.html"],
    ],
    ask: ["我的情況可以申請哪一個基金？", "援助金額多少，可以用於甚麼開支？"],
    source: SWD + "/svcdesk/funds/charitable/",
    checked: CHECKED,
    forWhom: ["突然失去收入，未能應付即時開支", "家中有突發事故，暫時沒有其他援助"],
    userLabel: "對求助者",
    elder: "經社工評估後，可獲臨時經濟援助應付指定開支。",
    carer: "家人可陪同求助者到綜合家庭服務中心，向社工說明家庭及經濟狀況。",
  },
];
