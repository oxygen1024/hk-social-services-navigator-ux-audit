// 主頁及各範疇介紹短片：把 YouTube 影片 ID（網址 watch?v= 或 shorts/ 後面那串字）填入引號內，網站便會顯示播放器；留空則不顯示。
// 例：https://youtube.com/shorts/AbCdEf12345 → home: "AbCdEf12345"
export const VIDEOS = {
  home: "LYAdw2kdGCY",
  relief: "",
  bereave: "",
  legal: "",
  diverse: "",
  daily: "",
  elderly: "wxprHD_ZUwo",
  rehab: "2w8hTTq4bu4", // 暫停顯示，見下面 ON_HOLD
  youth: "aZTV8aloYjA",
  socsec: "",
  family: "",
  edu: "",
  health: "",
  housing: "",
  work: "",
  support: "",
};

// 橫版（16:9）影片；其餘為直版 Shorts（9:16）
export const LANDSCAPE = new Set(["LYAdw2kdGCY"]);

// 暫停顯示的影片（2026-12-18）：內容覆核後發現與官方資料不符或漏了重要條件，待重新製作後才放回。
// 修正後把該行刪走，網站便會重新顯示播放器；YouTube 上的影片本身沒有改動。
export const ON_HOLD = new Set([
  "2w8hTTq4bu4", // 康復服務範疇介紹：把「康復服務中央轉介系統」說成市民可直接聯絡的查詢點
  "Vlseqs3KWss", // 安老服務統一評估機制及中央輪候冊：服務免費，但旁白叫人「問清楚收費」
  "0JE-OQjR0V0", // 長者地區中心／長者鄰舍中心：同上
  "9VkGutrv2n8", // 長者支援服務隊：同上
  "C7h_L6aGBMU", // 社區券：沒有講「非活躍」個案安排；轉介單位多了「長者活動中心」
  "bk3Egyp2ZfU", // 長者日間護理中心：月費是劃一的，旁白卻說各中心不同；申請條件漏了兩項
  "BWourJdHPQs", // 長者日間暫託服務：沒有講體檢等要求
  "mO1nVzKncKw", // 長者住宿暫託服務：沒有講體檢、42 天上限及承諾書
  "gAMlETxX5Sw", // 資助安老宿位：收費沒有講「每月」；轉介單位多了「長者活動中心」
  "loprEm0E7iM", // 院舍券：把院舍券每月面值說成長者要付的收費
  "iCwMkFhrey0", // 非資助安老宿位：說社署沒有列明入住條件，漏了入住前體檢
]);
// 頁面一律用這個函數取影片 ID；暫停顯示的會回傳空字串
export const liveVideo = id => (id && !ON_HOLD.has(id) ? id : "");
