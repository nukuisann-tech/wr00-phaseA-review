// 代表画面のスクリーンショット（PC 1440 / タブレット 768 / スマホ 390）と横はみ出し検査
// 使い方: node shots.mjs [baseURL] [outDir] [--demo] [--full]
import { chromium } from 'playwright';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8791/dist/';
const out = process.argv[3] || 'screens';
const demo = process.argv.includes('--demo');
const full = process.argv.includes('--full');
fs.mkdirSync(out, { recursive: true });
const pages = [
  ['01-home', 'index.html'],
  ['02-chapter7', 'learn/WR-00-07.html'],
  ['03-lab', 'lab/WR-00-copy-lab.html'],
  ['04-station', 'station/index.html'],
  ['05-plan', 'plan/index.html'],
  ['06-system', 'system.html'],
];
const widths = [[1440, 900, 'pc'], [768, 1024, 'tablet'], [390, 844, 'sp']];
const browser = await chromium.launch();
const report = [];
for (const [w, h, tag] of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: tag === 'sp' ? 2 : 1, locale: 'ja-JP' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (demo) { await page.goto(base + 'index.html'); await page.evaluate(() => sessionStorage.setItem('WR-00:platform:demo', '1')); }
  for (const [name, route] of pages) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    await page.screenshot({ path: `${out}/${name}-${tag}${demo ? '-demo' : ''}.png`, fullPage: full });
    report.push({ page: name, width: w, overflowX: ov.sw > ov.cw, scrollWidth: ov.sw, errors: [...errors] });
    errors.length = 0;
  }
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(report.filter((r) => r.overflowX || r.errors.length), null, 1) || '[]');
console.log('pages checked:', report.length);
