# Job Hunt Command Center

This repo is a job search run as a codebase. Plain files hold the truth; git is the audit log.
The dashboard (`node dashboard/server.mjs`, http://127.0.0.1:4831) reads and writes the same files.
This file is the instruction set for an AI coding agent (such as Claude Code) working in the repo.

## Files
- `profile/master-resume.md`: the single source of truth. Never edit it while tailoring. Only the owner changes it.
- `profile/linkedin-profile.md`: profile copy; extra context for cover letters and outreach.
- `profile/projects.md`: side projects. Use only when a job wants a builder.
- `profile/target.md`: target roles, location, pay band, and the scoring rubric.
- `data/jobs.json`: every job seen (scored, applied or not). Check it before scoring anything.
- `data/outreach.json`: every networking touch and its follow-up date.
- `data/watchlist.json`: target companies with ATS platform and slug.
- `data/search.json`: title keywords to include and exclude.
- `applications/<slug>/`: `jd.md`, `resume.md` (tailored copy), `cover-letter.md`, `notes.md` (interview prep).
- `digests/YYYY-MM-DD.md`: one file per "find jobs" run.
- `site/`: an optional personal website (not included in this kit). It must agree with the master resume.

## Rules (always)
- Never invent experience, numbers, titles, dates or skills. Tailoring means reorder, reframe and trim only.
- Never mark a job Applied, never send a message, never submit a form. The owner does those.
- "Nothing found" is a valid result. Do not pad lists. Report failures and skipped items with the reason.
- A job link must be a live, direct posting on the company's own careers page or ATS. Aggregator links do not count.
- Check `data/jobs.json` for a duplicate (same URL, same ATS job id, or same company + role) before scoring.
- Commit after each workflow with a short message. Never push unless the owner says so.
- Keep personal data in this repo only. Do not put it in URLs or send it to outside services.

## Writing voice (resume, cover letters, outreach)
- No em dashes. No three-item rhythm by habit. Vary sentence length. Lead with a specific fact or result.
- Cover letter: under 250 words, 3 short paragraphs: why this company, the 2 strongest proofs for this role, close.
- Sound like the owner's profile copy, not like a template.

## Workflows

### "Score this" (the owner pastes a job description or a link)
1. Check for a duplicate. If found, say so and stop.
2. Score it with the rubric in `profile/target.md` against the master resume.
3. Add it to `data/jobs.json` with status `Found`, the score, and one line of score notes. Stop.

### "Find jobs"
1. Run `node scripts/check-boards.mjs` (new watchlist roles that match `data/search.json`).
2. Web-search for up to 5 more roles; verify each link with one fetch.
3. Score all new roles, add them to `data/jobs.json` in one write.
4. Write `digests/<today>.md`: ranked new roles with fit notes, roles below 60, skipped items with reasons,
   and watchlist suggestions. Commit.

### "Apply to <job>"
1. Save the job description to `applications/<slug>/jd.md`.
2. List the job's top keywords; mark which the master resume already proves. Store them in the job's `keywords`.
3. Copy `profile/master-resume.md` to `applications/<slug>/resume.md` and tailor the copy: order bullets by
   relevance, use the job's wording where the resume already proves the skill, cut weak lines. One page.
4. Write `applications/<slug>/cover-letter.md`.
5. Tell the owner which keywords have no proof in the resume. Do not add them.
6. Set status `Shortlist`. The owner reviews, prints PDFs from the dashboard, applies, and sets `Applied`.

### "Follow-ups"
List jobs and outreach rows with a follow-up date of today or earlier. Draft a short message for each.
The owner sends them.

### "Prep me for <job>"
Write `applications/<slug>/notes.md`: company summary, likely questions from the job description, a STAR story
from the master resume for each, and 5 questions to ask.

### "Update the site" (optional)
Rebuild `site/index.html` from the master resume and `profile/projects.md`. One static file, no build step.
The dashboard serves `site/` at `/site/` when it exists.

### "Review the funnel" (weekly)
Count jobs by status and source. Report the applied-to-interview rate by source and by score band.
Suggest one change to the rubric or the search.

## Data shapes
Job: `{ id, slug, company, role, url, location, comp, source, status, score, scoreNotes, dateFound,
dateApplied, followUp, keywords: [], notes }`.
Status is one of: Found, Shortlist, Applied, Interview, Offer, Rejected, Withdrawn.
Outreach: `{ id, date, person, company, channel, status, followUp, message }`. Dates are `YYYY-MM-DD`.
