// Opens a page of the project in a hidden browser. Shared by check.mjs and sheet.mjs.
import { chromium } from 'playwright';
import { serve } from './static.mjs';

/** Resolves to { page, errors, shut }. Problems on the page are added to errors. */
export async function openPage({ width = 1400, height = 860, at = '', touch = false } = {}) {
  const errors = [], { url, close } = await serve(0);
  // The real graphics chip on Windows, software drawing elsewhere or with --software (very much slower).
  const software = process.argv.includes('--software') || process.platform !== 'win32';
  const browser = await chromium.launch({ args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch });
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET|fonts\.g/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(url + at);
  return { page, errors, shut: async () => { await browser.close(); close(); } };
}
