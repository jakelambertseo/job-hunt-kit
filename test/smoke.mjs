// End-to-end smoke test. Copies the example files to a temp folder, starts the server there, exercises it.
//   node test/smoke.mjs        (PORT env var changes the port; default 4831)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4831;
const BASE = `http://127.0.0.1:${PORT}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jobhunt-'));
for (const d of ['data', 'profile', 'applications']) fs.cpSync(path.join(REPO, d), path.join(tmp, d), { recursive: true });
const env = { ...process.env, JOBHUNT_ROOT: tmp, PORT: String(PORT) };

const server = spawn(process.execPath, [path.join(REPO, 'dashboard/server.mjs')], { env, stdio: 'ignore' });
const hdr = { 'x-jobhunt': '1' };
let failed = false;
try {
  for (let i = 0; i < 50; i++) {
    try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  const page = await fetch(BASE);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Job Hunt Command Center/);

  const state = await (await fetch(`${BASE}/api/state`)).json();
  assert.equal(state.jobs.length, 3);
  assert.match(state.resume, /Alex Example/);

  // Writes need the custom header.
  assert.equal((await fetch(`${BASE}/api/data/jobs/x`, { method: 'PUT', body: '{}' })).status, 403);
  // Row round trip.
  const put = await fetch(`${BASE}/api/data/jobs/test-row`, { method: 'PUT', headers: hdr, body: JSON.stringify({ company: 'T', role: 'R' }) });
  assert.equal((await put.json()).length, 4);
  const del = await fetch(`${BASE}/api/data/jobs/test-row`, { method: 'DELETE', headers: hdr });
  assert.equal((await del.json()).length, 3);
  // Application files and print page.
  const app = await (await fetch(`${BASE}/api/app/example-co-software-engineer`)).json();
  assert.match(app['jd.md'], /Example Co/);
  assert.match(await (await fetch(`${BASE}/print/master`)).text(), /<h1>Alex Example<\/h1>/);
  // Bad host header is refused.
  const bad = await new Promise((resolve) => {
    import('node:http').then(({ default: http }) => http.get({ host: '127.0.0.1', port: PORT, headers: { host: 'evil.test' } }, (r) => resolve(r.statusCode)));
  });
  assert.equal(bad, 403);

  // Board script: an unknown platform is reported, not thrown. Offline-safe.
  fs.writeFileSync(path.join(tmp, 'data/watchlist.json'), JSON.stringify([{ company: 'Nowhere', platform: 'nope', slug: 'x' }]));
  const run = spawnSync(process.execPath, [path.join(REPO, 'scripts/check-boards.mjs')], { env, encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.equal(JSON.parse(run.stdout).failed[0].company, 'Nowhere');
  console.log('ok: all smoke checks passed');
} catch (e) {
  failed = true;
  console.error('FAIL:', e.message);
} finally {
  server.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
