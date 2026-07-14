// expo export後の後処理:
// 1. public/ の中身(manifest・SW・アイコン)をdist/へコピー
// 2. dist/index.htmlにPWA用タグ(manifest・iOS用メタ・SW登録)を注入
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));
const distDir = fileURLToPath(new URL('../dist', import.meta.url));
cpSync(publicDir, distDir, { recursive: true });
console.log('public/ の中身をdist/へコピーしました');

const htmlPath = fileURLToPath(new URL('../dist/index.html', import.meta.url));
let html = readFileSync(htmlPath, 'utf8');

const inject = [
  '<link rel="manifest" href="manifest.json"/>',
  '<meta name="theme-color" content="#E8590C"/>',
  '<meta name="mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default"/>',
  '<meta name="apple-mobile-web-app-title" content="ごはん記録"/>',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png"/>',
  '<script>if("serviceWorker" in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})})}</script>',
].join('');

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', inject + '</head>');
  writeFileSync(htmlPath, html);
  console.log('PWAタグをdist/index.htmlに注入しました');
} else {
  console.log('PWAタグは注入済みです');
}
