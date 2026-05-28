#!/usr/bin/env node
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, rm, readdir, rename, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ARTIFACT_DIR = resolve(__dirname, '..');
const EXPORT_DIR = join(ARTIFACT_DIR, 'exports');
const TMP_DIR = join(ARTIFACT_DIR, '.export-tmp');
const OUTPUT_PATH = join(EXPORT_DIR, 'portfolio-demo.mp4');

const VIDEO_WIDTH = 1080;
const VIDEO_HEIGHT = 1920;
const BASE_PATH = '/portfolio-demo-video/';
const STOP_TIMEOUT_MS = 90_000;
const POST_STOP_GRACE_MS = 500;

function log(msg) {
  console.log(`[export] ${msg}`);
}

async function findFreePort() {
  return new Promise((resolvePort, rejectPort) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', rejectPort);
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => resolvePort(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Server did not respond at ${url} within ${timeoutMs}ms`);
}

function runCommand(cmd, args, opts = {}) {
  return new Promise((resolveCmd, rejectCmd) => {
    const proc = spawn(cmd, args, { stdio: 'inherit', ...opts });
    proc.on('error', rejectCmd);
    proc.on('exit', (code) => {
      if (code === 0) resolveCmd();
      else rejectCmd(new Error(`${cmd} exited with code ${code}`));
    });
  });
}

async function buildArtifact() {
  log('Building artifact...');
  await runCommand('pnpm', ['run', 'build'], {
    cwd: ARTIFACT_DIR,
    env: { ...process.env, PORT: '5173', BASE_PATH },
  });
}

async function startPreviewServer(port) {
  log(`Starting vite preview on port ${port}...`);
  const proc = spawn(
    'pnpm',
    ['exec', 'vite', 'preview', '--config', 'vite.config.ts', '--host', '127.0.0.1', '--port', String(port)],
    {
      cwd: ARTIFACT_DIR,
      env: { ...process.env, PORT: String(port), BASE_PATH },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  proc.stdout.on('data', (d) => process.stdout.write(`[vite] ${d}`));
  proc.stderr.on('data', (d) => process.stderr.write(`[vite] ${d}`));
  const url = `http://127.0.0.1:${port}${BASE_PATH}`;
  await waitForServer(url);
  return { proc, url };
}

async function captureWebm(url) {
  if (existsSync(TMP_DIR)) await rm(TMP_DIR, { recursive: true, force: true });
  await mkdir(TMP_DIR, { recursive: true });

  log('Launching browser...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
    deviceScaleFactor: 1,
    recordVideo: {
      dir: TMP_DIR,
      size: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
    },
  });

  await context.addInitScript(() => {
    window.__exportRec = { started: false, stopped: false };
    window.startRecording = async () => {
      window.__exportRec.started = true;
    };
    window.stopRecording = () => {
      window.__exportRec.stopped = true;
    };
  });

  const page = await context.newPage();
  log(`Loading ${url}`);
  await page.goto(url, { waitUntil: 'load' });

  log('Waiting for recording to start...');
  await page.waitForFunction(() => window.__exportRec?.started === true, null, {
    timeout: 15_000,
  });

  log('Recording... waiting for video to complete one loop.');
  await page.waitForFunction(() => window.__exportRec?.stopped === true, null, {
    timeout: STOP_TIMEOUT_MS,
  });

  await page.waitForTimeout(POST_STOP_GRACE_MS);

  log('Closing browser to flush video.');
  await context.close();
  await browser.close();

  const files = await readdir(TMP_DIR);
  const webm = files.find((f) => f.endsWith('.webm'));
  if (!webm) throw new Error('No .webm produced by Playwright.');
  return join(TMP_DIR, webm);
}

async function convertToMp4(webmPath, mp4Path) {
  log('Converting webm → mp4 (H.264 + AAC-silent)...');
  await mkdir(dirname(mp4Path), { recursive: true });
  if (existsSync(mp4Path)) await rm(mp4Path);
  await runCommand('ffmpeg', [
    '-y',
    '-loglevel', 'error',
    '-i', webmPath,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', '20',
    '-movflags', '+faststart',
    '-an',
    mp4Path,
  ]);
}

async function main() {
  let preview;
  try {
    if (!process.env.SKIP_BUILD) await buildArtifact();
    else log('SKIP_BUILD set, reusing existing dist/');
    const port = await findFreePort();
    preview = await startPreviewServer(port);
    const webmPath = await captureWebm(preview.url);
    await convertToMp4(webmPath, OUTPUT_PATH);
    const s = await stat(OUTPUT_PATH);
    log(`✓ Exported ${OUTPUT_PATH} (${(s.size / 1024 / 1024).toFixed(2)} MB)`);
  } finally {
    if (preview?.proc && !preview.proc.killed) {
      preview.proc.kill('SIGTERM');
    }
    if (existsSync(TMP_DIR)) {
      await rm(TMP_DIR, { recursive: true, force: true }).catch(() => {});
    }
  }
}

main().catch((err) => {
  console.error('[export] FAILED:', err);
  process.exit(1);
});
