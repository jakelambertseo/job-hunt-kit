// Lists open roles at watchlist companies that match data/search.json and are not in data/jobs.json.
// Uses the public ATS job-board APIs (Greenhouse, Lever, Ashby). No scraping.
//   node scripts/check-boards.mjs          print new roles as JSON
//   node scripts/check-boards.mjs --add    also add them to data/jobs.json with status "Found"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.JOBHUNT_ROOT
  ? path.resolve(process.env.JOBHUNT_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const norm = (s) => String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();

const boards = {
  greenhouse: async (slug) => {
    const r = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`);
    return r.jobs.map((j) => ({ role: j.title, url: j.absolute_url, location: j.location?.name || '' }));
  },
  lever: async (slug) => {
    const r = await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`);
    return r.map((j) => ({ role: j.text, url: j.hostedUrl, location: j.categories?.location || '' }));
  },
  ashby: async (slug) => {
    const r = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
    return r.jobs.map((j) => ({ role: j.title, url: j.jobUrl, location: j.location || '' }));
  },
};

async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const watchlist = load('data/watchlist.json');
const search = load('data/search.json');
const jobs = load('data/jobs.json');
const seenUrl = new Set(jobs.map((j) => j.url).filter(Boolean));
const seenKey = new Set(jobs.map((j) => `${norm(j.company)}|${norm(j.role)}`));
const today = new Date().toISOString().slice(0, 10);
const found = [];
const failed = [];

for (const w of watchlist) {
  const board = boards[w.platform];
  if (!board) { failed.push({ company: w.company, reason: `unknown platform "${w.platform}"` }); continue; }
  try {
    for (const j of await board(w.slug)) {
      const t = String(j.role || '').toLowerCase();
      const has = (k) => new RegExp('(?<![a-z0-9])' + k.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9])').test(t);
      if (search.include.length && !search.include.some(has)) continue;
      if (search.exclude.some(has)) continue;
      const key = `${norm(w.company)}|${norm(j.role)}`;
      if (seenUrl.has(j.url) || seenKey.has(key)) continue;
      seenUrl.add(j.url); seenKey.add(key);
      found.push({ company: w.company, ...j, source: w.platform });
    }
  } catch (e) {
    failed.push({ company: w.company, reason: e.message });
  }
}

if (process.argv.includes('--add') && found.length) {
  const slugs = new Set(jobs.map((j) => j.slug));
  for (const f of found) {
    const base = norm(`${f.company} ${f.role}`).replace(/ /g, '-').slice(0, 60) || 'job';
    let slug = base;
    for (let n = 2; slugs.has(slug); n++) slug = `${base}-${n}`;
    slugs.add(slug);
    jobs.push({ id: slug, slug, ...f, comp: '', status: 'Found', score: null, scoreNotes: '',
      dateFound: today, dateApplied: '', followUp: '', keywords: [], notes: '' });
  }
  fs.writeFileSync(path.join(ROOT, 'data/jobs.json'), JSON.stringify(jobs, null, 2) + '\n');
}

console.log(JSON.stringify({ found, failed }, null, 2));
