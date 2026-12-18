// 主頁及各範疇介紹短片：把 YouTube 影片 ID（網址 watch?v= 或 shorts/ 後面那串字）填入引號內，網站便會顯示播放器；留空則不顯示。
// 例：https://youtube.com/shorts/AbCdEf12345 → home: "AbCdEf12345"
export const VIDEOS = {
  home: "LYAdw2kdGCY",
  relief: "",
  bereave: "",
  legal: "",
  elderly: "wxprHD_ZUwo",
  rehab: "2w8hTTq4bu4",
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
