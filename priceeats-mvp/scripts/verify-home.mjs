// 一個指令驗證首頁開盒流程與 GA4 事件：node scripts/verify-home.mjs [--skip-build]
// 只在本機跑，Google 與 Supabase 的請求全部攔截，不會送出真的資料。證據留在 verify-out/，不會被清掉。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const evidence = resolve(root, 'verify-out');
const out = resolve(root, 'out');
const outReal = resolve(root, 'out-real');
mkdirSync(evidence, { recursive: true });

function run(label, args, env = {}) {
  const t = Date.now();
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 28 });
  writeFileSync(resolve(evidence, `${label}.log`), (r.stdout ?? '') + (r.stderr ?? ''));
  return { label, ok: r.status === 0, seconds: Math.round((Date.now() - t) / 1000), stdout: r.stdout ?? '' };
}
/** build:demo 沒有公開菜單設定時，/budget 那一段會讓結束碼變 1；首頁是否建好要看 index.html 是不是這次產生的 */
function build(label, env) {
  const started = Date.now();
  const r = run(label, ['scripts/build-demo.mjs'], env);
  const page = resolve(out, 'index.html');
  return { ...r, ok: existsSync(page) && statSync(page).mtimeMs >= started, budgetPageMissing: !r.ok };
}

const results = [];
let budgetPageMissing = false;
if (!process.argv.includes('--skip-build')) {
  const real = build('build-real', { NEXT_PUBLIC_SUPABASE_URL: 'https://pe-fixture.supabase.test', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture' });
  results.push(real);
  if (real.ok) {
    rmSync(outReal, { recursive: true, force: true });
    renameSync(out, outReal);
  }
  const demo = build('build-demo', { NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '' });
  results.push(demo);
  budgetPageMissing = real.budgetPageMissing || demo.budgetPageMissing;
}
if (results.every((r) => r.ok)) {
  results.push(run('bento', ['e2e/bento.mjs'], { SHOTS: resolve(evidence, 'shots') }));
  results.push(run('ga4', ['--test', '--test-reporter=spec', 'e2e/ga.e2e.mjs']));
}
for (const r of results) console.log(`${r.ok ? '通過' : '失敗'}  ${r.label}  ${r.seconds} 秒`);
const events = results.at(-1).stdout.split('\n').filter((l) => /^ {2}bento_\w+ \{/.test(l));
if (events.length) console.log(`\n實際攔到的開盒事件：\n${events.join('\n')}`);
if (budgetPageMissing) console.log('\n未驗證：/budget 頁（這台沒有公開菜單設定，沒有建出來）');
console.log(`\n證據：${evidence}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
