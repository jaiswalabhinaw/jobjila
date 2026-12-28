# Checklist for every new module or change on Jobjila

**This list is the second safety. The first is automatic:** `scripts/feature-guard.py` reads the site and
makes its own list of every file, page, heading, button, link, field, function and job. It also stops when
a script or a section is not named in this list.

## 1. Before the work
- [ ] Full backup with its reason: `bash scripts/backup-site.sh "why"` (the note goes in `BACKUPS.md`)
- [ ] Write in one line what changes, and what must stay the same

## 2. How to write the change
- [ ] A new module goes in a new file
- [ ] In an old file change only the lines that are needed. Read them before and after: `git diff`
- [ ] Never edit a built page by hand. Change `data/` or `scripts/`, then run `KEEP_LASTMOD=1 node scripts/build.js`
- [ ] Something must be removed? Tell the owner the name of each thing, and wait for a clear yes

## 3. Checks
- [ ] `python3 scripts/feature-guard.py` says "Nothing is missing"
- [ ] The build ends without an error, and `git status` shows only the pages that should change
- [ ] No broken link. At phone width nothing goes out of the screen
- [ ] For jobs: `JOB-RULES.md`, and `node scripts/check-jobs.js` without a STOP line

## 4. What must still work
- [ ] Home: banner, course cards, videos, "Start teaching", menu, search, WhatsApp button
- [ ] Jobs: filters for role, city, experience, sort and date; HR contact; apply button; no job is ever deleted
- [ ] Job lists by city and kind. A list without an open job keeps its page
- [ ] Marketplace: recorded courses, live courses, "Teach with us"
- [ ] Training pages, articles, resume form, contact and WhatsApp links
- [ ] Google Analytics, sitemap, Google Jobs data, daily rebuild, Google notice for new jobs
- [ ] No fee of the recorded courses, and no private video link

## 5. Sections of the site
`/about/`, `/become-a-trainer/`, `/blog/`, `/contact/`, `/courses/`, `/for-candidates/`, `/for-freelancers/`, `/hire/`, `/it-advisory/`, `/it-support/`, `/jobs/`, `/locations/`, `/marketplace/`, `/network/`, `/partners/`, `/portfolio/`, `/privacy/`, `/recruitment/`, `/refund-policy/`, `/solutions/`, `/submit-resume/`, `/terms/`, `/thanks/`, `/training/`

## 6. Scripts
| File | What it does |
|---|---|
| `scripts/build.js` | Builds the whole site, the sitemap and the search list |
| `scripts/lib.js` | Shared parts: head, menu, footer, cards |
| `scripts/pages.js` | Home, marketplace, network, contact and the other pages |
| `scripts/training.js` | Training pages |
| `scripts/blog.js` | Articles |
| `scripts/jobs.js` | Job lists and job pages |
| `scripts/closed-lists.js` | Page of a job list without an open job |
| `scripts/job-guide.js`, `scripts/job-short.js` | Texts on the job pages |
| `scripts/check-jobs.js` | Checks new jobs |
| `scripts/redirects.js` | Old links open the right new page |
| `scripts/og-images.js` | Pictures for shared links |
| `scripts/notify-google-jobs.py`, `scripts/google-owner-setup.py` | Tell Google about new jobs |
| `scripts/feature-guard.py` | The guard |
| `scripts/backup-site.sh` | Full dated backup |

## 7. Going live
- [ ] Show the owner: what is new, what changed in old files, what is gone (should be nothing)
- [ ] The owner says yes. After the push, compare the live files with the tested files
- [ ] Add the new features to this list, and save `scripts/feature-baseline.json`
