#!/usr/bin/env node
/**
 * Deterministic Marketing Screenshot Capture for BizApps Issues (`README.md` & `docs/SHOWCASE_GUIDE.md`)
 *
 * Drives `playwright-cli` at 1440x900 HiDPI against a live seeded More Cheese (ICF)
 * MJExplorer instance, asserts 0 console errors on every shot, optimizes PNGs (< 500 KB),
 * and writes curated screenshots to `docs/images/readme/`.
 *
 * Usage:
 *   pnpm run screenshots:refresh
 *   node scripts/capture-readme-screenshots.mjs --url http://localhost:4209 --out docs/images/readme
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const argVal = (flag, fallback = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
};

const BASE_URL = argVal('--url', 'http://localhost:4209').replace(/\/$/, '');
const OUT_DIR = resolve(argVal('--out', 'docs/images/readme'));
const MIRROR_DIR = argVal('--mirror') ? resolve(argVal('--mirror')) : null;
const SESSION = argVal('--session', 'pod4-pw');
const SKIP_CHAT_LLM = args.includes('--skip-chat') || args.includes('--skip-chat-llm');
const ONLY_SHOTS = argVal('--only')
    ? new Set(argVal('--only').split(',').map((s) => Number(s.trim())).filter(Boolean))
    : null;
const shouldRun = (n) => !ONLY_SHOTS || ONLY_SHOTS.has(n);
const WORK_DIR = join(tmpdir(), `pw-issues-work-${process.pid}`);

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(WORK_DIR, { recursive: true });
if (MIRROR_DIR) mkdirSync(MIRROR_DIR, { recursive: true });

function resolvePlaywrightCli() {
    const which = spawnSync('which', ['playwright-cli'], { encoding: 'utf8' });
    if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
    const nvmDir = join(homedir(), '.nvm', 'versions', 'node');
    if (existsSync(nvmDir)) {
        for (const ver of readdirSync(nvmDir).sort().reverse()) {
            const candidate = join(nvmDir, ver, 'bin', 'playwright-cli');
            if (existsSync(candidate)) return candidate;
        }
    }
    throw new Error('playwright-cli not found in PATH or ~/.nvm. Install via: npm i -g @playwright/cli');
}

const PW = resolvePlaywrightCli();

function pw(...cmdArgs) {
    return execFileSync(PW, [`-s=${SESSION}`, ...cmdArgs], {
        cwd: WORK_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 120_000,
    });
}

function assertZeroConsoleErrors(label) {
    const out = pw('console', 'error');
    const m = out.match(/Returning (\d+) messages for level "error"/);
    const count = m ? Number(m[1]) : 0;
    if (count > 0) {
        throw new Error(`[${label}] Expected 0 console errors, found ${count}:\n${out}`);
    }
}

async function optimizePng(filePath) {
    const maxBytes = 490 * 1024;
    let size = statSync(filePath).size;
    if (size <= maxBytes) return size;

    try {
        const req = createRequire(import.meta.url);
        let sharp;
        try {
            sharp = req('sharp');
        } catch {
            sharp = req(resolve(process.cwd(), '../node_modules/sharp'));
        }
        const buf = await sharp(filePath)
            .resize({ width: 2160, withoutEnlargement: true })
            .png({ compressionLevel: 9, palette: true, quality: 90, effort: 8 })
            .toBuffer();
        if (buf.length < size) {
            writeFileSync(filePath, buf);
            size = buf.length;
        }
        if (size > maxBytes) {
            const buf2 = await sharp(filePath)
                .resize({ width: 1440, withoutEnlargement: true })
                .png({ compressionLevel: 9, palette: true, quality: 88, effort: 8 })
                .toBuffer();
            writeFileSync(filePath, buf2);
            size = buf2.length;
        }
    } catch {
        if (process.platform === 'darwin') {
            spawnSync('sips', ['--resampleWidth', '1440', filePath], { stdio: 'ignore' });
            size = statSync(filePath).size;
        }
    }
    return size;
}

const configPath = join(WORK_DIR, 'pw-config.json');
writeFileSync(
    configPath,
    JSON.stringify({
        browser: {
            contextOptions: {
                viewport: { width: 1440, height: 900 },
                deviceScaleFactor: 2,
            },
        },
    }),
);

const shots = [];

async function recordShot(filename, description) {
    const outPath = join(OUT_DIR, filename);
    const bytes = await optimizePng(outPath);
    if (MIRROR_DIR) copyFileSync(outPath, join(MIRROR_DIR, filename));
    const kb = Math.round(bytes / 1024);
    shots.push({ filename, description, kb });
    console.log(`  ✔ ${filename} (${kb} KB) — ${description}`);
}

async function main() {
    console.log(`\n=== BizApps Issues README Screenshot Capture (${BASE_URL}) ===`);
    console.log(`Output: ${OUT_DIR}\n`);

    try {
        try { pw('close'); } catch { /* ignore */ }

        // 1. Issues Kanban Board (/app/issues)
        pw('open', `${BASE_URL}/app/issues`, `--config=${configPath}`);
        pw('run-code', `async page => {
            await page.waitForSelector('.mji-dashboard, bizapps-issues-dashboard-page', { timeout: 35000 }).catch(() => {});
            await page.waitForTimeout(4500);
            ${shouldRun(1) ? `await page.screenshot({ path: '${join(OUT_DIR, '01-issues-kanban-board.png')}', scale: 'device', type: 'png' });` : ''}
        }`);
        if (shouldRun(1)) {
            assertZeroConsoleErrors('01-issues-kanban-board');
            await recordShot('01-issues-kanban-board.png', 'Issues Kanban Board — Lifecycle Columns, KPIs & ICF Cases');
        }

        // 2. Issues List & Severity Matrix
        if (shouldRun(2)) {
            pw('run-code', `async page => {
                const listBtn = page.getByRole('button', { name: /List/i }).first();
                if (await listBtn.isVisible().catch(() => false)) {
                    await listBtn.click();
                    await page.waitForTimeout(2000);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '02-issues-list-matrix.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('02-issues-list-matrix');
            await recordShot('02-issues-list-matrix.png', 'Issues List Matrix — Filterable Severity, Priority & Scope Queue');
        }

        // 3. Issue Detail Slideover & Threaded Discussion
        if (shouldRun(3)) {
            pw('run-code', `async page => {
                const row = page.getByText(/PDO Comt/i).first();
                if (await row.isVisible().catch(() => false)) {
                    await row.click();
                    await page.waitForTimeout(2500);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '03-issue-detail-and-comments.png')}', scale: 'device', type: 'png' });
                // Close drawer cleanly
                await page.keyboard.press('Escape').catch(() => {});
                const closeBtn = page.locator('.mji-drawer button[title*="Close"], .mji-drawer-header button').last();
                if (await closeBtn.isVisible().catch(() => false)) {
                    await closeBtn.click().catch(() => {});
                    await page.waitForTimeout(500);
                }
            }`);
            assertZeroConsoleErrors('03-issue-detail-and-comments');
            await recordShot('03-issue-detail-and-comments.png', 'Issue Detail Drawer — Metadata, Status Transitions & Threaded Comments');
        }

        // 4. My Issues Hub
        if (shouldRun(4)) {
            pw('run-code', `async page => {
                const nav = page.getByText('My Issues', { exact: true }).first();
                await nav.click();
                await page.waitForTimeout(3000);
                await page.screenshot({ path: '${join(OUT_DIR, '04-my-issues-hub.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('04-my-issues-hub');
            await recordShot('04-my-issues-hub.png', 'My Issues Hub — Personal Reported & Active Unresolved Queue');
        }

        // 5. Triage & SLAs Command
        if (shouldRun(5)) {
            pw('run-code', `async page => {
                const nav = page.getByText('Triage & SLAs', { exact: false }).first();
                await nav.click();
                await page.waitForTimeout(3000);
                await page.screenshot({ path: '${join(OUT_DIR, '05-triage-and-sla-command.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('05-triage-and-sla-command');
            await recordShot('05-triage-and-sla-command.png', 'Triage & SLA Command — Critical Escalations & Response Compliance');
        }

        // 6. Types & Workflows
        if (shouldRun(6)) {
            pw('run-code', `async page => {
                const nav = page.getByText('Types & Workflows', { exact: false }).first();
                await nav.click();
                await page.waitForTimeout(2500);
                await page.screenshot({ path: '${join(OUT_DIR, '06-types-and-workflows.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('06-types-and-workflows');
            await recordShot('06-types-and-workflows.png', 'Types & Workflows — Configurable Issue Types & Lifecycle Sequence');
        }

        // 7. Chief of Staff AI Triage Briefing (/app/chat)
        if (!SKIP_CHAT_LLM && shouldRun(7)) {
            pw('goto', `${BASE_URL}/app/chat`);
            pw('run-code', `async page => {
                await page.waitForSelector('textarea, [contenteditable="true"]', { timeout: 35000 }).catch(() => {});
                await page.waitForTimeout(4000);
                const existing = await page.evaluate(() => document.body.innerText || '');
                const alreadyReady = /APPELLATION-1|COLD-CHAIN-1/i.test(existing) && !existing.includes('The agent is working');
                if (!alreadyReady) {
                    // Open sidebar if collapsed to check for an existing completed ICF Issues conversation
                    let sidebarItem = page.getByText(/Critical and High ICF Issues/i).first();
                    if (!(await sidebarItem.isVisible().catch(() => false))) {
                        const toggleBtn = page.locator('button:has(i.fa-sidebar), button:has(i.fa-bars), button[title*="sidebar" i], button[aria-label*="sidebar" i]').first();
                        if (await toggleBtn.isVisible().catch(() => false)) {
                            await toggleBtn.click().catch(() => {});
                            await page.waitForTimeout(1000);
                        }
                    }
                    if (await sidebarItem.isVisible().catch(() => false)) {
                        await sidebarItem.click();
                        await page.waitForTimeout(2500);
                    } else {
                        const textarea = page.locator('textarea, [contenteditable="true"]').first();
                        if (await textarea.isVisible().catch(() => false)) {
                            await textarea.click();
                            await textarea.fill('Using the Issues skill, summarize the Critical and High severity ICF issues right now (appellation labeling disputes, cold-chain excursions, and sensory lab tickets) with their escalation risks and next actions.');
                            await page.waitForTimeout(400);
                            await textarea.press('Enter');
                            await page.waitForTimeout(4000);
                            await page.waitForFunction(() => {
                                const txt = document.body.innerText || '';
                                const working = txt.includes('The agent is working') || txt.includes('thinking through');
                                const grounded = /APPELLATION-1|COLD-CHAIN-1|Comt|Pavilion B/i.test(txt);
                                return !working && grounded && txt.length > 500;
                            }, undefined, { timeout: 110000 }).catch(() => {});
                            await page.waitForTimeout(2500);
                        }
                    }
                }
                await page.evaluate(() => {
                    document.querySelectorAll('.messages-container, .chat-messages, [class*="message-list"], [class*="scroll"], main').forEach((el) => {
                        if (el.scrollHeight > el.clientHeight) el.scrollTop = 0;
                    });
                });
                await page.waitForTimeout(800);
                await page.screenshot({ path: '${join(OUT_DIR, '07-chief-of-staff-ai-triage.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('07-chief-of-staff-ai-triage');
            await recordShot('07-chief-of-staff-ai-triage.png', 'Chief of Staff AI Triage Copilot — Grounded ICF Escalation Briefing');
        }

        console.log(`\nPASS — Captured ${shots.length} marketing screenshots (0 console errors).\n`);
    } finally {
        try { pw('close'); } catch { /* ignore */ }
    }
}

main().catch((err) => {
    console.error('\n[screenshots:refresh] FAILED:', err);
    process.exit(1);
});
