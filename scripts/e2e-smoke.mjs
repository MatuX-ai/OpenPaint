#!/usr/bin/env node
// Web 预览版端到端冒烟测试（Playwright）。
// 启动 vite preview → 打开首页与 /#/app → 断言基本渲染与无运行时错误。

import { spawn, spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baseUrl = 'http://127.0.0.1:4173/';

function startPreview() {
  const args = ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173'];
  const command = process.platform === 'win32' ? 'cmd.exe' : 'npx';
  const spawnArgs = process.platform === 'win32' ? ['/c', 'npx', ...args] : args;
  return spawn(command, spawnArgs, {
    cwd: join(root, 'src-web'),
    stdio: 'ignore',
    detached: process.platform !== 'win32',
  });
}

async function waitForServer(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // server not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`preview server did not become ready: ${url}`);
}

function stopPreview(server) {
  if (!server || !server.pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      server.kill('SIGTERM');
    }
  }
}

const watchdog = setTimeout(() => {
  console.error('E2E smoke timed out');
  process.exit(1);
}, 120000);

async function main() {
  const server = startPreview();
  let browser;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app', { timeout: 10000 });
    const title = await page.title();
    if (!title.includes('OpenPaint')) throw new Error(`unexpected title: ${title}`);

    await page.goto(`${baseUrl}#/app`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const state = await page.evaluate(() => ({
      hash: window.location.hash,
      buttons: document.querySelectorAll('button').length,
      hasContent: (document.querySelector('#app')?.children.length ?? 0) > 0,
    }));
    if (state.hash !== '#/app') throw new Error(`route not applied: ${state.hash}`);
    if (!state.hasContent) throw new Error('#app rendered no content');
    if (state.buttons < 1) throw new Error('no interactive elements rendered');
    if (errors.length > 0) throw new Error(`runtime errors: ${errors.join(' | ')}`);

    console.log(`E2E smoke passed: title="${title}", buttons=${state.buttons}`);
  } finally {
    clearTimeout(watchdog);
    if (browser) await browser.close();
    stopPreview(server);
  }
}

main().catch((err) => {
  console.error('E2E smoke failed:', err);
  process.exit(1);
});
