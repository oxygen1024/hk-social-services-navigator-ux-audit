// 檢查 web/src 內所有外部連結是否仍然有效。
// 用法：cd web && npm run check:links [-- --report 報告.md]
// 結果分兩類：
//   失效（404、410、網域不存在）→ 程式以錯誤結束，GitHub Actions 會開 issue
//   要人手睇（403、429、5xx、逾時）→ 只列出，政府網站有時會擋自動檢查或暫時唔穩定
import {readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {join, relative} from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const srcDir = join(root, 'src');
const reportArg = process.argv.indexOf('--report');
const reportPath = reportArg > -1 ? process.argv[reportArg + 1] : null;

// 不是真正網頁的網址（API、地圖圖塊、範本）
const SKIP = [
  /\{|\$/,                         // 範本，例如 {z}/{x}/{y}
  /supabase\.co\//,                // 意見回報 API
  /tile\.openstreetmap\.org/,
  /google\.com\/maps\/dir\/?$/,    // 程式會在後面加地址
  /youtube(-nocookie)?\.com\/?$/,
];

function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(js|jsx|ts|tsx|json)$/.test(name) ? [path] : [];
  });
}

function trimUrl(url) {
  url = url.replace(/[.,;:，。、]+$/, '');
  // 去掉句子結尾多出的「)」，但保留網址本身成對的括號
  while (url.endsWith(')') && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length) url = url.slice(0, -1);
  return url;
}

const where = new Map();
const DEF = /^\s*const ([A-Za-z_]\w*) = "(https?:\/\/[^"]+)";/;
for (const file of files(srcDir)) {
  const text = readFileSync(file, 'utf8');
  // 檔案頂部的網址常數，例如 const ST = "https://…"，之後以 ST + "/246/…" 組成完整網址
  const consts = new Map();
  const expand = line => {
    for (const [name, base] of consts) {
      line = line
        .replace(new RegExp(`\\b${name} \\+ (["'\`])`, 'g'), (_, q) => q + base)
        .replaceAll('${' + name + '}', base);
    }
    return line;
  };
  // 常數本身只作前綴（每次都接 + "…"）就不用檢查，只檢查組合後的網址
  const prefixOnly = name => !new RegExp(`\\b${name}\\b(?!\\s*\\+)`).test(text.replace(new RegExp(`const ${name} =`, 'g'), ''));
  text.split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return; // 註解
    line = expand(line);
    const def = line.match(DEF);
    if (def) {
      consts.set(def[1], def[2]);
      if (prefixOnly(def[1])) return;
    }
    for (const [raw] of line.matchAll(/https?:\/\/[^\s"'`<>\\]+/g)) {
      const url = trimUrl(raw);
      if (SKIP.some(re => re.test(url))) continue;
      if (!where.has(url)) where.set(url, []);
      where.get(url).push(`${relative(root, file)}:${i + 1}`);
    }
  });
}

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; SocialServiceLazyPack-LinkCheck/1.0)',
  'Accept': 'text/html,application/xhtml+xml,application/pdf,*/*;q=0.8',
  'Accept-Language': 'zh-HK,zh;q=0.9,en;q=0.8',
};

async function request(url, method) {
  const res = await fetch(url, {method, headers: HEADERS, redirect: 'follow', signal: AbortSignal.timeout(25000)});
  res.body?.cancel().catch(() => {});
  return res.status;
}

async function check(url) {
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      // 部分網站不接受 HEAD，失敗時改用 GET
      let status = await request(url, 'HEAD').catch(() => 0);
      if (!(status >= 200 && status < 400)) status = await request(url, 'GET');
      if (status >= 200 && status < 400) return {status: 'ok', code: status};
      if (status === 404 || status === 410) return {status: 'broken', code: status};
      last = {status: 'warn', code: status};
    } catch (error) {
      const code = error.cause?.code || error.name;
      if (code === 'ENOTFOUND') return {status: 'broken', code: '網域不存在'};
      last = {status: 'warn', code: code === 'TimeoutError' ? '逾時' : code};
    }
    await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
  }
  return last;
}

// 每個網域同時只開一條連線，避免被政府網站當成攻擊
const byHost = new Map();
for (const url of where.keys()) {
  const host = new URL(url).host;
  if (!byHost.has(host)) byHost.set(host, []);
  byHost.get(host).push(url);
}
const results = new Map();
const hosts = [...byHost.values()];
async function worker() {
  for (let urls; (urls = hosts.shift());) {
    for (const url of urls) {
      results.set(url, await check(url));
      await new Promise(r => setTimeout(r, 300));
    }
  }
}
console.log(`檢查 ${where.size} 條連結（${byHost.size} 個網站）…`);
await Promise.all(Array.from({length: 6}, worker));

const pick = s => [...results].filter(([, r]) => r.status === s).sort(([a], [b]) => a.localeCompare(b));
const broken = pick('broken');
const warn = pick('warn');
const row = ([url, r]) => `| ${r.code} | ${url} | ${where.get(url).map(p => '`' + p + '`').join('<br>')} |`;
const table = list => ['| 狀態 | 連結 | 位置 |', '|---|---|---|', ...list.map(row)].join('\n');

const report = [
  `# 連結檢查報告`,
  ``,
  `共檢查 ${results.size} 條，**${broken.length} 條失效**，${warn.length} 條要人手確認。`,
  ``,
  ...(broken.length ? [`## 失效連結`, ``, `請到官方網站搵返新網址，修改 \`web/src\` 內對應檔案後重新建置。`, ``, table(broken), ``] : []),
  ...(warn.length ? [`## 要人手確認`, ``, `網站可能擋咗自動檢查、暫時故障或者太慢。請用瀏覽器打開確認。`, ``, table(warn), ``] : []),
].join('\n');

console.log('\n' + report);
if (reportPath) writeFileSync(reportPath, report);
process.exitCode = broken.length ? 1 : 0;
