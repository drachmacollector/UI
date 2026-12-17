// Usage: node tools/shot.mjs <url-path> <out.png> <width> <height> [waitMs]
// BASE env var overrides the dev-server origin (default http://localhost:5173).
import { chromium } from 'playwright';
const [, , path, out, w, h, wait = '2500'] = process.argv;
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto((process.env.BASE || 'http://localhost:5173') + path, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(+wait);
if (process.env.CLICK) { const [cx, cy] = process.env.CLICK.split(',').map(Number); await page.mouse.click(cx, cy); await page.waitForTimeout(500); }
if (process.env.MOUSE) { const [mx, my] = process.env.MOUSE.split(',').map(Number); await page.mouse.move(mx, my, { steps: 8 }); await page.waitForTimeout(900); }
const cdp = await page.context().newCDPSession(page);
const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
(await import('node:fs')).writeFileSync(out, Buffer.from(shot.data, 'base64'));
if (errs.length) console.log('ERRORS:\n' + errs.slice(0, 8).join('\n'));
process.exit(0);
