// 網站外部服務設定。填好後執行 npx vite build 重建，再 commit docs/。

// Cloudflare Web Analytics：在 Cloudflare → Analytics & Logs → Web Analytics
// 加入 socialservicelazypack.com，選「Manual installation / JS snippet」，
// 把 data-cf-beacon 內 "token" 後面那串字貼在下面。留空則不載入統計。
// 這個 token 會出現在公開網頁原始碼，不是密碼，可以放心 commit。
// Cloudflare 查看數據時（網址列、API）會見到另一串字 8eb61656cc104aaf865743cdc0cc6e5a：
// 那是同一個網站的 site tag，只用於查詢數據，不要填在這裏。填錯不會報錯，但之後會完全收不到數據。
export const CLOUDFLARE_BEACON_TOKEN = '01b7d0ab1a0a4fedb49767a055ac9b2f';

// Google Search Console：建議用「網域」方式，在網域商加 DNS TXT 紀錄驗證，不用改網站。
// 如改用「網址前置字元」+「HTML 標記」方式，把 <meta name="google-site-verification" content="…">
// 內 content 的值貼在下面。留空則不加入。
export const GOOGLE_SITE_VERIFICATION = '';
