/**
 * Record a Keith walkthrough of under 60 seconds.
 *
 * Keith must already be running at http://localhost:5175 (API on :5003).
 * Demo account: demo@codealpha.dev / password123 (the "Demo Lead" picker).
 *
 * Playwright is not a repo dependency. From the scratch folder:
 *   node C:\codealpha_tasks\scripts\keith-demo-tour.mjs
 *
 * Uses installed Google Chrome. Video lands in recordings/keith-demo-under-60.webm.
 */
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, writeFileSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

function loadPlaywright() {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    const fallback = join(
      process.env.TEMP || join(homedir(), 'AppData', 'Local', 'Temp'),
      'keith-tour',
      'node_modules',
      'playwright',
      'package.json',
    );
    if (!existsSync(fallback)) {
      throw new Error('playwright is not installed in %TEMP%\\keith-tour');
    }
    return createRequire(fallback)('playwright');
  }
}

function findFfmpeg() {
  const roots = [
    join(homedir(), 'AppData', 'Local', 'ms-playwright'),
    join(homedir(), 'Library', 'Caches', 'ms-playwright'),
    join(homedir(), '.cache', 'ms-playwright'),
  ];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const dirs = readdirSync(root).filter((name) => name.startsWith('ffmpeg-')).sort();
    for (const dir of dirs.reverse()) {
      for (const file of ['ffmpeg-win64.exe', 'ffmpeg-mac', 'ffmpeg-linux']) {
        const candidate = join(root, dir, file);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

function run(file, args) {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true }, (error, stdout, stderr) => {
      resolve({ error, stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

function readDuration(stderr) {
  const match = String(stderr).match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

const { chromium } = loadPlaywright();
const outDir = 'C:\\codealpha_tasks\\recordings';
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: outDir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
await page.addInitScript(() => {
  const cursor = document.createElement('div');
  cursor.id = 'pw-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML =
    '<svg width="22" height="22" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M5.2 3.2 19.4 11.1 12.2 12.8 10.2 20.2 5.2 3.2Z" fill="#1e1b4b" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  cursor.style.cssText = [
    'position:fixed',
    'left:0',
    'top:0',
    'z-index:2147483647',
    'pointer-events:none',
    'margin-left:-3px',
    'margin-top:-2px',
    'filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))',
  ].join(';');
  const place = (event) => {
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
  };
  const mount = () => {
    if (!document.getElementById('pw-cursor') && document.body) document.body.appendChild(cursor);
  };
  document.addEventListener('DOMContentLoaded', mount);
  document.addEventListener('mousemove', place, true);
  mount();
});

page.setDefaultTimeout(15000);
const pause = (ms) => page.waitForTimeout(ms);
const t0 = Date.now();
const beats = [];
const mark = (name) => {
  const t = (Date.now() - t0) / 1000;
  beats.push({ t: Number(t.toFixed(2)), name });
  console.log(`BEAT\t${t.toFixed(2)}\t${name}`);
};

let cardTitle = 'a task';
let dragged = false;
let homeLine = '';

async function glideDrag() {
  const source = page.locator('.column-inprogress .card', { hasText: cardTitle });
  const target = page.locator('.column-done');
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) return false;
  const startX = from.x + from.width / 2;
  const startY = from.y + Math.min(36, from.height / 2);
  const endX = to.x + to.width / 2;
  const endY = Math.min(to.y + Math.max(100, to.height * 0.28), to.y + to.height - 28);
  await page.mouse.move(startX, startY, { steps: 10 });
  await page.mouse.down();
  await pause(90);
  const frames = 24;
  for (let i = 1; i <= frames; i += 1) {
    const t = i / frames;
    const ease = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
    await page.mouse.move(startX + (endX - startX) * ease, startY + (endY - startY) * ease);
    await pause(34);
  }
  await pause(160);
  await page.mouse.up();
  const undo = page.getByRole('button', { name: 'Undo' });
  try {
    await undo.waitFor({ timeout: 2500 });
    return true;
  } catch {
    const dialog = page.getByRole('dialog');
    if (await dialog.isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Close' }).click();
      await pause(200);
    }
    return false;
  }
}

try {
  await page.goto('http://localhost:5175/login', { waitUntil: 'domcontentloaded' });
  const demo = page.getByRole('button', { name: 'Demo Lead' });
  await demo.waitFor();
  mark('login');
  const demoBox = await demo.boundingBox();
  if (demoBox) {
    await page.mouse.move(demoBox.x + demoBox.width / 2, demoBox.y + demoBox.height / 2, { steps: 18 });
  }
  await pause(1800);

  await demo.click();
  await page.locator('input[type="email"]').waitFor();
  mark('demo-filled');
  await pause(1400);

  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.locator('.home-hello').waitFor();
  await page.locator('.home-projects a').first().waitFor();
  await page.locator('.deadline-list a').first().waitFor();
  homeLine = (await page.locator('.home-attention').innerText()).trim();
  console.log('HOME', homeLine);
  mark('dashboard');
  await pause(5200);

  await page.getByRole('link', { name: 'Projects', exact: true }).click();
  await page.getByRole('heading', { level: 2, name: 'Projects' }).waitFor();
  await page.locator('.project-tile', { hasText: 'Website launch' }).waitFor();
  mark('projects');
  await pause(2600);

  await page.locator('.project-tile', { hasText: 'Website launch' }).getByRole('link').click();
  await page.getByRole('heading', { level: 2, name: 'Website launch' }).waitFor();
  const preferred = page.locator('.column-inprogress .card-open', { hasText: 'Design the board layout' });
  const card = (await preferred.count()) ? preferred : page.locator('.column-inprogress .card-open').first();
  await card.waitFor();
  mark('board');
  await pause(3200);

  cardTitle = (await card.locator('h3').innerText()).trim() || cardTitle;
  console.log('CARD', cardTitle);
  await card.click();
  await page.getByRole('dialog').waitFor();
  mark('card');
  await pause(2800);
  await page.getByRole('button', { name: 'Close' }).click();
  await pause(400);

  mark('drag');
  dragged = await glideDrag();
  if (!dragged) dragged = await glideDrag();
  console.log(dragged ? 'DRAG_OK' : 'DRAG_MISS');
  if (!dragged) throw new Error('drag did not land');
  await pause(1400);
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.locator('.column-inprogress .card-open', { hasText: cardTitle }).waitFor();
  mark('undo');
  await pause(1000);

  const layout = page.getByRole('group', { name: 'Board layout' });
  await layout.getByRole('button', { name: 'List', exact: true }).click();
  await page.locator('.task-table').waitFor();
  mark('list');
  await pause(2000);
  await layout.getByRole('button', { name: 'Board', exact: true }).click();
  await page.locator('.column-todo').waitFor();
  mark('board-again');
  await pause(900);

  await page.locator('.activity-wrap > button').click();
  await page.getByRole('region', { name: 'Recent activity' }).waitFor();
  mark('activity');
  await pause(2600);
  await page.locator('.activity-wrap > button').click();
  await pause(250);

  await page.getByRole('link', { name: 'Team', exact: true }).click();
  await page.getByRole('heading', { level: 2, name: 'Team' }).waitFor();
  await page.locator('.person-card').first().waitFor();
  mark('team');
  await pause(3200);

  await page.getByRole('link', { name: 'Roadmap', exact: true }).click();
  await page.getByRole('heading', { level: 2, name: 'Roadmap' }).waitFor();
  await page.locator('.schedule-day').first().waitFor();
  mark('roadmap');
  await pause(1600);
  await page.mouse.move(780, 420, { steps: 6 });
  for (let i = 0; i < 5; i += 1) {
    await page.mouse.wheel(0, 40);
    await pause(40);
  }
  await pause(2400);

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('heading', { level: 2, name: 'Settings' }).waitFor();
  mark('settings');
  await pause(1600);
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  mark('theme-dark');
  await pause(1500);
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  mark('theme-light');
  await pause(700);

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await page.locator('.home-hello').waitFor();
  mark('dashboard-return');
  await pause(2400);
  mark('end');
  console.log('TOUR_OK');
  console.log('ELAPSED', ((Date.now() - t0) / 1000).toFixed(2));
} catch (error) {
  console.error('TOUR_FAIL', error);
  await page.screenshot({ path: `${outDir}\\keith-tour-error.png` }).catch(() => {});
  mark('fail');
} finally {
  const video = page.video();
  await context.close();
  await browser.close();
  const summary = { cardTitle, dragged, homeLine, beats };
  writeFileSync(join(outDir, 'keith-demo-beats.json'), JSON.stringify(summary, null, 2));
  if (!video) process.exit(1);
  const raw = await video.path();
  console.log('VIDEO_RAW', raw);
  const webm = join(outDir, 'keith-demo-under-60.webm');
  if (existsSync(webm)) unlinkSync(webm);
  renameSync(raw, webm);
  console.log('VIDEO', webm);
  const ffmpeg = findFfmpeg();
  if (!ffmpeg) {
    console.log('FFMPEG_MISSING');
    process.exit(beats.some((beat) => beat.name === 'end') ? 0 : 1);
  }
  const info = await run(ffmpeg, ['-i', webm]);
  const seconds = readDuration(info.stderr);
  if (seconds != null) console.log('DURATION', seconds.toFixed(2));
  if (!beats.some((beat) => beat.name === 'end')) process.exit(1);
  if (seconds != null && seconds >= 60) process.exit(1);
}
