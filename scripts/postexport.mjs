// expo export後の後処理:
// 1. public/ の中身(manifest・SW・アイコン)をdist/へコピー
// 2. dist/index.htmlにPWA用タグ(manifest・iOS用メタ・SW登録)を注入
// 3. Service Workerにビルド固有のIDと先読みキャッシュ一覧を埋め込む(オフライン対応)
import { cpSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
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
  console.log('PWAタグをdist/index.htmlに注入しました');
} else {
  console.log('PWAタグは注入済みです');
}

// iOS Safariで入力欄フォーカス時に画面が自動ズームされるのを防ぐ
// (maximum-scale=1でフォーカス時ズームは抑止されるが、ユーザーのピンチ拡大は引き続き可能)
const viewport =
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"/>';
if (/<meta name="viewport"[^>]*>/.test(html)) {
  html = html.replace(/<meta name="viewport"[^>]*>/, viewport);
} else {
  html = html.replace('</head>', viewport + '</head>');
}
writeFileSync(htmlPath, html);
console.log('viewport設定(入力時ズーム防止)を適用しました');

// ── Service Workerに先読みキャッシュ一覧とビルドIDを埋め込む ──
// dist配下の全ファイルを列挙(SW自身とソースマップは除く)
function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

const assets = listFiles(distDir)
  .map((f) => relative(distDir, f).split(sep).join('/'))
  .filter((f) => f !== 'sw.js' && !f.endsWith('.map'));

// './' (トップページ) + 各アセットへの相対パス
const precache = ['./', ...assets.filter((f) => f !== 'index.html').map((f) => `./${f}`)];

const swPath = fileURLToPath(new URL('../dist/sw.js', import.meta.url));
const buildId = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
const sw = readFileSync(swPath, 'utf8')
  .replaceAll('__BUILD_ID__', buildId)
  .replaceAll('__PRECACHE_LIST__', JSON.stringify(precache));
if (sw.includes('__BUILD_ID__') || sw.includes('__PRECACHE_LIST__')) {
  throw new Error('Service Workerのプレースホルダ置換に失敗しました');
}
writeFileSync(swPath, sw);
console.log(`Service Workerに先読み一覧(${precache.length}件)とビルドID(${buildId})を埋め込みました`);
