// Run after npm run build. Install Chromium with npx playwright-core install chromium
// or set CHROMIUM_PATH. Pass two directories to interleave runs, e.g. npm run bench -- old-dist dist.
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const dirs = process.argv.length > 2 ? process.argv.slice(2) : ['dist'];
const runs = Number(process.env.RUNS || 5);
if (!Number.isInteger(runs) || runs < 1) throw new Error('RUNS must be a positive integer');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const builds = [];

async function measure(url, hash) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  const pending = new Set();
  let lastActivity = Date.now();
  page.on('request', request => pending.add(request));
  function settled(request) {
    pending.delete(request);
    lastActivity = Date.now();
  }
  page.on('requestfinished', settled);
  page.on('requestfailed', settled);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (!response.ok() && response.status() >= 400) errors.push(response.url());
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', {
    offline: false, latency: 40, downloadThroughput: 625000, uploadThroughput: 125000,
  });
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.querySelector(location.hash ? '#progression' : '.entity-card')) {
        performance.mark('ready');
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(url + hash);
  await page.waitForSelector(hash ? '#progression' : '.entity-card');
  // A slow React mount can occur after the initial networkidle event.
  // Wait for a new quiet window after the measured content appears.
  const mounted = Date.now();
  while (pending.size || Date.now() - Math.max(mounted, lastActivity) < 500) {
    if (Date.now() - mounted > 30000) throw new Error('Resources did not settle');
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  const sample = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource');
    const bytes = (pattern) => resources.filter(r => pattern.test(r.name))
      .reduce((sum, r) => sum + r.encodedBodySize, 0);
    return {
      readyMs: Math.round(performance.getEntriesByName('ready')[0].startTime),
      lastResourceMs: Math.round(Math.max(...resources.map(r => r.responseEnd))),
      jsBytes: bytes(/\.js$/),
      imageBytes: bytes(/\.webp$/),
      resourceBytes: bytes(/./),
    };
  });
  if (!hash) {
    // Measure the first detail request after the catalog has settled.
    // Programmatic clicks intentionally skip any pointer-down head start.
    sample.firstDetailMs = await page.evaluate(() => new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Detail load timed out')), 10000);
      const start = performance.now();
      new MutationObserver((_, observer) => {
        if (!document.querySelector('#progression')) return;
        observer.disconnect();
        clearTimeout(timeout);
        resolve(Math.round(performance.now() - start));
      }).observe(document.body, { subtree: true, childList: true });
      document.getElementById('catalog-card-hero:adora').click();
    }));
  }
  if (errors.length) throw new Error(errors.join('\n'));
  await page.close();
  return sample;
}

try {
  for (const outDir of dirs) {
    const server = await preview({
      configFile: false,
      build: { outDir },
      preview: { host: '127.0.0.1', port: 0 },
    });
    builds.push({ outDir, server, url: server.resolvedUrls.local[0] });
  }
  for (const hash of ['', '#/entity/hero%3Aadora', '#/entity/tower%3Amonkey-sub']) {
    const results = builds.map(build => ({ ...build, samples: [] }));
    for (let i = 0; i < runs; i++) {
      for (const build of i % 2 ? [...results].reverse() : results) {
        build.samples.push(await measure(build.url, hash));
      }
    }
    for (const { outDir, samples } of results) {
      const medians = {};
      for (const key of Object.keys(samples[0])) {
        const values = samples.map(sample => sample[key]).sort((a, b) => a - b);
        medians[key] = (values[Math.floor((runs - 1) / 2)] + values[Math.floor(runs / 2)]) / 2;
      }
      console.log(outDir, hash || 'catalog', medians);
    }
  }
} finally {
  await browser.close();
  await Promise.all(builds.map(({ server }) => server.close()));
}
