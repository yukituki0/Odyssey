const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1800, height: 1120 }, deviceScaleFactor: +(process.argv[3]||1) });
await p.goto('file://' + __dirname + '/render.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
await p.screenshot({ path: process.argv[2] }); await b.close(); })();
