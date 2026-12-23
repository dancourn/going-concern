// Build first: npx vite build -c tools/studio/vite.config.ts. Then: node tools/studio/shoot.cjs id,id,...
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
  p.on('pageerror', (e) => { console.error(e.message); process.exit(1); });
  await p.goto(`file://${path.join(__dirname, 'dist/index.html')}#${process.argv[2]}`); await p.waitForFunction(() => window.pictures, null, { timeout: 50000 });
  for (const [id, url] of Object.entries(await p.evaluate(() => window.pictures))) fs.writeFileSync(path.join(__dirname, `../../src/ui/pictures/${id}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  await b.close();
})();
