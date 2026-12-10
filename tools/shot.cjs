const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1800, height: 1160 }, deviceScaleFactor: +(process.argv[3]||1) });
await p.goto('file://' + __dirname + '/' + (process.argv[4] || 'render.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
await p.screenshot({ path: process.argv[2], ...(process.argv[2].endsWith('.jpg') ? { type: 'jpeg', quality: 88 } : {}) }); await b.close(); })();
