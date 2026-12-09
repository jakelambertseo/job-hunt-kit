# Job Hunt Kit

A small, local "command center" for a job search. Plain files hold the data, a dependency-free Node dashboard edits
them, a script checks company job boards, and a `CLAUDE.md` file tells an AI coding agent how to score jobs, tailor
resumes and draft follow-ups.

It was built with an AI coding agent (Claude Code). It makes no claims about job-search results.

All data in this repo is invented ("Alex Example", example.com addresses, made-up companies). Replace the files in
`profile/`, `data/` and `applications/` with your own. Keep your own data in a private repo or out of git.

## Requirements

Node.js 20 or newer. No packages to install.

## Run it

```
npm start                 # or: node dashboard/server.mjs
```

Open http://127.0.0.1:4831. The server listens on 127.0.0.1 only. Set `PORT` to change the port, and `JOBHUNT_ROOT`
to point it at another folder that holds `data/`, `profile/` and `applications/`.

Dashboard views: Today (follow-ups due, best open roles), Pipeline (board by status), Outreach (contact table) and
Resume (the master resume, printable). Each job opens a dialog with the job description, a tailored resume, a cover
letter and interview notes, plus a keyword check of the job description against the resume.

Check watchlist companies for new roles that match `data/search.json`:

```
npm run check-boards              # print new roles as JSON
node scripts/check-boards.mjs --add   # also add them to data/jobs.json as "Found"
```

It reads the public Greenhouse, Lever and Ashby job-board APIs. The example watchlist uses invented company slugs, so
expect "failed" entries until you put in real ones.

Run the tests (they use a temporary copy of the example data and port 4831 by default; set `PORT` to change it):

```
npm test
```

## Using it with an AI coding agent

Open this folder in an agent such as Claude Code and say things like "Score this" (with a pasted job description),
"Find jobs", "Apply to Example Co", "Follow-ups", "Prep me for Example Co" or "Review the funnel".
`CLAUDE.md` holds the workflows and rules (for example: never invent experience, never mark a job Applied).
`profile/target.md` holds the scoring rubric. Edit both to fit your search.

## Layout

```
CLAUDE.md                  agent instructions: workflows, rules, data shapes
dashboard/server.mjs       local server (static page, JSON rows, print pages)
dashboard/index.html       the dashboard (one file, no build step)
scripts/check-boards.mjs   watchlist checker for Greenhouse, Lever and Ashby
data/jobs.json             tracked jobs (example rows)
data/outreach.json         networking touches (example row)
data/watchlist.json        companies to check: { company, platform, slug }
data/search.json           title keywords to include and exclude
profile/                   example resume, profile copy, projects, target and rubric
applications/<slug>/       per-job files: jd.md, resume.md, cover-letter.md, notes.md
digests/                   one file per "find jobs" run
test/smoke.mjs             end-to-end test of the server and the board script
```

An optional `site/` folder, if you create one, is served at `/site/`. A personal-site generator is not part of this kit.

## Licence

MIT. See `LICENSE`.
