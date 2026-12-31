// build:demo 之後核對實際輸出與 sitemap 完整網址集合，預算頁使用目錄網址。
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(import.meta.dirname, '../out');
const stats = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/data/area-stats.json'), 'utf8'));
/** 與 src/lib/area-listing.ts 的 LIST_STORES 一致 */
const LIST_STORES = 40;
const areaFiles = Object.entries(stats.areas).flatMap(([s, byBudget]) => Object.keys(byBudget ?? {}).map((b) => `area/${s}/${b}`));
const files = ['about/source', 'about/privacy', 'about/report', ...areaFiles];
const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://priceeats.pages.dev').replace(/\/+$/, '');
const budgetUrl = site + '/budget/';
const validationPath = '/budget/validation';
const errors = [];
const titles = new Map();
let area = 0;
let about = 0;
for (const f of files) {
  const p = resolve(out, `${f}.html`);
  if (!existsSync(p)) {
    errors.push(`缺 ${f}.html`);
    continue;
  }
  f.startsWith('area/') ? area++ : about++;
  const html = readFileSync(p, 'utf8');
  const t = html.match(/<title>([^<]*)<\/title>/)?.[1];
  if (!t) errors.push(`${f} 沒有 <title>`);
  else titles.set(t, [...(titles.get(t) ?? []), f]);
  if (!/<h1[ >]/.test(html)) errors.push(`${f} 沒有 h1`);
  if (!/<meta name="description" content="[^"]+"/.test(html)) errors.push(`${f} 沒有 description`);
  if (/src="\.\/_next|href="\.\/_next/.test(html)) errors.push(`${f} 資產路徑是相對路徑`);
  if (f.startsWith('area/')) {
    // 原始 HTML (不執行 JS) 就要有清單、說明段落與 JSON-LD
    const stores = (html.match(/data-testid="area-store"/g) ?? []).length;
    if (stores < 1 || stores > LIST_STORES) errors.push(`${f} 清單店數 ${stores}，應為 1–${LIST_STORES}`);
    if (!/data-testid="area-summary"/.test(html)) errors.push(`${f} 沒有說明段落`);
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    try {
      const j = JSON.parse(ld ?? '');
      if (j['@type'] !== 'ItemList' || j.itemListElement?.length !== stores) errors.push(`${f} JSON-LD 與清單不符`);
    } catch {
      errors.push(`${f} JSON-LD 無法解析`);
    }
  }
}
for (const [t, fs] of titles) if (fs.length > 1) errors.push(`title 重複「${t}」：${fs.join(', ')}`);
for (const [file, canonical] of [['budget/index.html', budgetUrl], ['budget/validation.html', site + validationPath]]) {
  const page = resolve(out, file);
  if (!existsSync(page)) {
    errors.push('缺 ' + file);
    continue;
  }
  const html = readFileSync(page, 'utf8');
  const links = html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi) ?? [];
  if (links.length !== 1 || links[0].match(/\bhref=["']([^"']+)["']/i)?.[1] !== canonical) {
    errors.push(file + ' 的 canonical 必須唯一且指向 ' + canonical);
  }
  if (!/<h1[ >]/.test(html)) errors.push(file + ' 沒有 h1');
  if (!/<meta name="description" content="[^"]+"/.test(html)) errors.push(file + ' 沒有 description');
  if (file === 'budget/index.html' && !html.includes('<a href="' + validationPath + '"')) {
    errors.push('預算頁缺少直達估算誤差頁的連結');
  }
}
for (const asset of ['budget/app.js', 'budget/ui.css']) {
  if (!existsSync(resolve(out, asset))) errors.push('缺 ' + asset);
}
const sm = existsSync(resolve(out, 'sitemap.xml')) ? readFileSync(resolve(out, 'sitemap.xml'), 'utf8') : '';
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const expected = new Set([site + '/', budgetUrl, site + validationPath, ...files.map((f) => site + '/' + f)]);
const actual = new Set(locs);
for (const url of expected) if (!actual.has(url)) errors.push('sitemap.xml 缺少 ' + url);
for (const url of actual) if (!expected.has(url)) errors.push('sitemap.xml 多出 ' + url);
if (actual.size !== locs.length) errors.push('sitemap.xml 有重複網址');
const home = existsSync(resolve(out, 'index.html')) ? readFileSync(resolve(out, 'index.html'), 'utf8') : '';
const homeLinks = (home.match(/data-testid="area-directory-link"/g) ?? []).length;
if (homeLinks !== areaFiles.length) errors.push(`首頁原始 HTML 的入口連結 ${homeLinks} 個，應為 ${areaFiles.length}`);
const noLastmod = [...sm.matchAll(/<url>([\s\S]*?)<\/url>/g)].filter((m) => !/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(m[1])).length;
if (noLastmod) errors.push(`sitemap.xml 有 ${noLastmod} 個網址沒有 YYYY-MM-DD 的 lastmod`);
const robots = existsSync(resolve(out, 'robots.txt')) ? readFileSync(resolve(out, 'robots.txt'), 'utf8') : '';
if (!/Sitemap: \S+\/sitemap\.xml/.test(robots)) errors.push('robots.txt 沒有 Sitemap');
console.log(`入口頁 ${area}/${areaFiles.length}、首頁入口連結 ${homeLinks}、說明頁 ${about}/3、不重複 title ${titles.size}/${files.length}、sitemap 網址 ${locs.length}`);
console.log(`sitemap 首尾：${locs[0]} … ${locs[locs.length - 1]}`);
console.log(robots.trim().replace(/\n/g, ' | '));
if (errors.length) {
  console.error('失敗：\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log('OK');
