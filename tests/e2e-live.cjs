const { chromium } = require('/tmp/sandhi-e2e/node_modules/playwright');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1'], { stdio: 'inherit' });
  const base = 'http://127.0.0.1:4173/sandhidrop/';
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

  const verse = 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।';
  const waitForSense = async () => {
    await page.waitForFunction(() => {
      const tag = document.querySelector('.preview-tag')?.textContent || '';
      return tag.includes('ALPA-SENSE v0.3') || tag.includes('LOCAL FALLBACK');
    }, null, { timeout: 300000 });
    const tag = await page.locator('.preview-tag').innerText();
    if (!tag.includes('ALPA-SENSE v0.3')) throw new Error('Alpa-Sense fell back: ' + await page.locator('body').innerText());
    await page.waitForFunction(() => (document.querySelector('.meaning-panel p')?.textContent || '').trim().length > 8, null, { timeout: 300000 });
    const words = await page.locator('.word-breakdown .word-analysis-card').count();
    if (!words) throw new Error('Alpa-Sense returned no word breakdown: ' + await page.locator('.result-card').innerText());
  };

  try {
    console.log('Starting production preview:', base);
    const deadline = Date.now() + 60000;
    let started = false;
    while (Date.now() < deadline) {
      try { const response = await fetch(base); if (response.ok) { started = true; break; } } catch {}
      await delay(500);
    }
    if (!started) throw new Error('Vite preview server did not start');
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('textarea').fill(verse);
    await page.locator('.decode-btn').click();
    console.log('Waiting for first Alpa-Sense inference…');
    await waitForSense();
    console.log('First Alpa-Sense inference completed.');
    assert.match(await page.locator('.meaning-panel').innerText(), /./);
    assert.match(await page.locator('.model-list').innerText(), /Alpa-Sense v0.3/);
    assert.match(await page.locator('.model-list').innerText(), /Cached/);

    await page.getByRole('button', { name: /Speak verse/ }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('.secondary-btn')].some(button => button.textContent.includes('Speak verse')));
    assert.match(await page.locator('.model-list').innerText(), /Alpa TTS v0.2/);
    assert.match(await page.locator('.model-list').innerText(), /Cached/);

    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 30000 });

    console.log('Switching browser context offline after both models were cached.');
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('textarea').fill(verse);
    await page.locator('.decode-btn').click();
    await waitForSense();
    await page.getByRole('button', { name: /Speak verse/ }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('.secondary-btn')].some(button => button.textContent.includes('Speak verse')));

    assert.deepEqual(errors, [], 'Browser console/runtime errors');
    console.log('PASS: Alpa-Sense inference, word breakdown, Alpa TTS, service-worker shell and offline model reload.');
  } finally {
    await context.close();
    await browser.close();
    server.kill('SIGTERM');
  }
})().catch(error => { console.error(error); process.exit(1); });
