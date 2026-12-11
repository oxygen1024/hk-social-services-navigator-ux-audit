import {defineConfig} from 'vite';
import {buildPreviews} from './scripts/static-previews.mjs';
import {buildServicesJson} from './scripts/rag-export.mjs';
import react from '@vitejs/plugin-react';
import {resolve} from 'node:path';
import {CLOUDFLARE_BEACON_TOKEN, GOOGLE_SITE_VERIFICATION} from './site-config.js';

const pages = ['index', 'need', 'results', 'services', 'service', 'list', 'compare'];
// 輸出到 ../docs，GitHub Pages 由 main 分支 /docs 發布；保留舊網址
export default defineConfig({
  base: './',
  plugins: [react(), {
    // 有設定才加入 Search Console 驗證及 Cloudflare 統計（見 site-config.js）
    name: 'site-services',
    transformIndexHtml() {
      const tags = [];
      if (GOOGLE_SITE_VERIFICATION) tags.push({tag: 'meta', attrs: {name: 'google-site-verification', content: GOOGLE_SITE_VERIFICATION}, injectTo: 'head'});
      // 只在正式網址載入統計，本機預覽、自動測試及截圖不會計入瀏覽數字
      if (CLOUDFLARE_BEACON_TOKEN) tags.push({tag: 'script', injectTo: 'body', children:
        `if(/(^|\\.)socialservicelazypack\\.com$/.test(location.hostname)){const s=document.createElement('script');s.defer=true;` +
        `s.src='https://static.cloudflareinsights.com/beacon.min.js';s.setAttribute('data-cf-beacon',${JSON.stringify(JSON.stringify({token: CLOUDFLARE_BEACON_TOKEN}))});document.body.appendChild(s)}`});
      return tags;
    },
  }, {
    name: 'static-service-previews',
    configureServer(server) {
      const previews = new Map();
      buildPreviews(__dirname, (file, html) => previews.set('/' + file, html));
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0];
        if (!previews.has(path)) return next();
        try {
          const xml = path.endsWith('.xml');
          res.setHeader('Content-Type', xml ? 'application/xml' : 'text/html; charset=utf-8');
          res.end(xml ? previews.get(path) : await server.transformIndexHtml(path, previews.get(path)));
        } catch (error) { next(error); }
      });
    },
    writeBundle() { buildPreviews(resolve(__dirname, '../docs')); buildServicesJson(resolve(__dirname, '../docs')); },
  }],
  build: {
    outDir: '../docs',
    emptyOutDir: true,
    rollupOptions: {input: Object.fromEntries(pages.map(p => [p, resolve(__dirname, `${p}.html`)]))},
  },
});
