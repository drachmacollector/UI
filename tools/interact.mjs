// Scripted interaction smoke test: drags, wheel, clicks on each hero; reports readouts + errors.
import { chromium } from 'playwright';
import fs from 'node:fs';
const B = process.env.BASE || 'http://localhost:5173';
const b = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
const shot = async (f) => { const c = await p.context().newCDPSession(p); const r = await c.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); };
const drag = async (x, y, dx, dy) => { await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 12; i++) { await p.mouse.move(x + dx * i / 12, y + dy * i / 12); await p.waitForTimeout(16); } await p.mouse.up(); };

await p.goto(B + '/brain-swarm/?t=3', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
const cam = () => p.evaluate(() => document.querySelector('.p-foot span').textContent);
console.log('brain before', await cam());
await drag(700, 450, 260, 80); await p.waitForTimeout(300);
console.log('brain after drag', await cam());
await p.mouse.wheel(0, -600); await p.waitForTimeout(600);
console.log('brain after wheel', await cam());
{ const bb = await p.locator('.lbl-in').nth(2).boundingBox(); await p.mouse.move(bb.x + 20, bb.y + 8); } await p.waitForTimeout(700);
console.log('brain hover label → focus card:', await p.evaluate(() => document.querySelector('.f-head span').textContent));
await shot('frames/shots/i_brain.png');

await p.goto(B + '/discovery-torus/?t=3', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
await drag(800, 500, 200, -60); await p.mouse.click(820, 430); await p.waitForTimeout(350);
await shot('frames/shots/i_disc.png');

await p.goto(B + '/mirofish-trader/?t=20', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
await p.mouse.click(800, 600); await p.waitForTimeout(450);
await shot('frames/shots/i_miro.png');
console.log('errors:', errs.length ? errs.join('\n') : 'none');
process.exit(0);
