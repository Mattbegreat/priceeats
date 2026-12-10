// 由 src/data/area-stats.json 算出每區有發布的預算，寫入 src/data/area-published.json (要提交)。
// 首頁「各區入口」(AreaDirectory，在客戶端元件內) 只讀這個小檔；直接 import area-stats.json 會把整包統計 (含店家清單) 打包進首頁 JS。
// npm run gen:area-stats 會在統計跑完後接著執行；也可單獨跑：node --import tsx scripts/gen-area-published.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const { AREAS } = await import('../src/data/areas.ts');
const { publishedBudgets } = await import('../src/lib/area-pages.ts');
const stats = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/data/area-stats.json'), 'utf8'));
const published = Object.fromEntries(AREAS.map((a) => [a.slug, publishedBudgets(stats, a.slug)]));
writeFileSync(resolve(import.meta.dirname, '../src/data/area-published.json'), JSON.stringify(published, null, 2) + '\n');
console.log(`首頁入口：${Object.values(published).reduce((n, b) => n + b.length, 0)} 組`);
