// Local dashboard server. No dependencies. Listens on 127.0.0.1 only.
//   node dashboard/server.mjs      then open http://127.0.0.1:4831
// Environment: PORT (default 4831), JOBHUNT_ROOT (folder holding data/, profile/, applications/; default: this repo).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.JOBHUNT_ROOT ? path.resolve(process.env.JOBHUNT_ROOT) : path.resolve(APP, '..');
const PORT = Number(process.env.PORT) || 4831;
const DATA = { jobs: 'data/jobs.json', outreach: 'data/outreach.json' };
const APP_FILES = ['jd.md', 'resume.md', 'cover-letter.md', 'notes.md'];
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.pdf': 'application/pdf' };

const read = (rel, fallback = '') => {
  try { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); } catch { return fallback; }
};
const write = (rel, text) => {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
};
const readBody = (req) => new Promise((resolve, reject) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 5e6) req.destroy(); });
  req.on('end', () => resolve(s));
  req.on('error', reject);
});
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\*(.+?)\*/g, '<i>$1</i>')
  .replace(/\[(.+?)\]\((https?:[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2">$1</a>');
function markdown(text) {
  let out = '', list = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*<!--.*-->\s*$/.test(line)) continue;
    const h = line.match(/^(#{1,3})\s+(.*)/);
    const b = line.match(/^\s*[-*]\s+(.*)/);
    if (b) { if (!list) { out += '<ul>'; list = true; } out += `<li>${inline(b[1])}</li>`; continue; }
    if (list) { out += '</ul>'; list = false; }
    if (h) out += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
    else if (line.trim() === '---') out += '<hr>';
    else if (line.trim()) out += `<p>${inline(line)}</p>`;
  }
  return out + (list ? '</ul>' : '');
}
const printPage = (title, text) => `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  body{font:10.5pt/1.4 Georgia,serif;color:#111;max-width:7.3in;margin:.5in auto;padding:0 .3in}
  h1{font-size:20pt;margin:0 0 2pt} h2{font-size:11.5pt;text-transform:uppercase;letter-spacing:.06em;
  border-bottom:1px solid #999;margin:12pt 0 4pt;padding-bottom:2pt} h3{font-size:10.5pt;margin:8pt 0 1pt}
  p{margin:2pt 0 5pt} ul{margin:2pt 0 5pt;padding-left:16pt} a{color:inherit}
  @page{margin:.5in} @media print{body{margin:0;padding:0;max-width:none}}
</style>${markdown(text)}`;

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);

    // Only answer to our own address (stops DNS rebinding).
    if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(req.headers.host)) return send(res, 403, { error: 'forbidden' });
    // Writes need a custom header: a page on another site cannot send it without a CORS preflight.
    if (req.method !== 'GET' && req.headers['x-jobhunt'] !== '1') return send(res, 403, { error: 'forbidden' });

    if (req.method === 'GET' && parts.length === 0) return send(res, 200, fs.readFileSync(path.join(APP, 'index.html')), 'text/html');

    if (req.method === 'GET' && url.pathname === '/api/state') {
      return send(res, 200, {
        jobs: JSON.parse(read(DATA.jobs, '[]')),
        outreach: JSON.parse(read(DATA.outreach, '[]')),
        resume: read('profile/master-resume.md'),
        hasSite: fs.existsSync(path.join(ROOT, 'site/index.html')),
      });
    }

    // One row at a time, against the file as it is now: Claude and the scripts edit these files too.
    if (['PUT', 'DELETE'].includes(req.method) && parts[0] === 'api' && parts[1] === 'data' && DATA[parts[2]] && parts[3]) {
      const rows = JSON.parse(read(DATA[parts[2]], '[]'));
      const at = rows.findIndex((r) => r.id === parts[3]);
      if (req.method === 'DELETE') { if (at >= 0) rows.splice(at, 1); }
      else rows.splice(at >= 0 ? at : rows.length, at >= 0 ? 1 : 0, { ...JSON.parse(await readBody(req)), id: parts[3] });
      write(DATA[parts[2]], JSON.stringify(rows, null, 2) + '\n');
      return send(res, 200, rows);
    }

    if (parts[0] === 'api' && parts[1] === 'app' && SLUG.test(parts[2] || '')) {
      const dir = `applications/${parts[2]}`;
      if (req.method === 'GET' && parts.length === 3) {
        return send(res, 200, Object.fromEntries(APP_FILES.map((f) => [f, read(`${dir}/${f}`)])));
      }
      if (req.method === 'PUT' && APP_FILES.includes(parts[3])) {
        write(`${dir}/${parts[3]}`, await readBody(req));
        return send(res, 200, { ok: true });
      }
    }

    if (req.method === 'GET' && parts[0] === 'print') {
      if (parts[1] === 'master') return send(res, 200, printPage('Resume', read('profile/master-resume.md')), 'text/html');
      if (SLUG.test(parts[1] || '') && APP_FILES.includes(parts[2])) {
        return send(res, 200, printPage(parts[2], read(`applications/${parts[1]}/${parts[2]}`)), 'text/html');
      }
    }

    if (req.method === 'GET' && parts[0] === 'site') {
      if (!url.pathname.endsWith('/') && parts.length === 1) { res.writeHead(302, { location: '/site/' }); return res.end(); }
      const base = path.join(ROOT, 'site');
      const file = path.join(base, ...parts.slice(1), url.pathname.endsWith('/') ? 'index.html' : '');
      if (file.startsWith(base + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
      }
    }

    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Job hunt dashboard: http://127.0.0.1:${PORT}`));
