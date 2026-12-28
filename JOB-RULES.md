# Rules for posting a job

Read this before adding any job to jobjila.com or rolebasedtraining.in.

## Every day (updated 28 December 2026)

Pull the latest code of both repositories first. Then:

1. Add jobs to **both** sites, up to 10 each. If one site gets none, say why.
2. Look first for IT jobs with an HR email or phone. Then run `scripts/find-jobs.py` in the
   rolecraft-site repo. Jobs with only a company apply link: up to 30% a day, at most 2 per company.
   **When rolebasedtraining.in has no HR-contact IT job that day:** up to 5 company-list jobs may
   still go live there, as long as apply-link jobs stay under 30% of all jobs on that site.
   Do not take down a job that is already live because of the 30% limit: people may have its link.
3. Always fill `originalPostedDate` from the notice. For walk-ins, also set `walkIn` and
   `employerClosingDate`. If the notice shows no date, leave `originalPostedDate` out. Never guess.
4. Mix the kinds on Jobjila: not only pharma. Add sales, office, BPO and fresher jobs.
5. Before every push, run `scripts/check-jobs.js` for both sites (section 6). If it says STOP,
   fix the job first.
6. After the push, report the number of jobs on each site, and any job you skipped and why.

## 1. Which site

| Job | Site |
|---|---|
| Freshers (IT freshers too), local, non-IT, walk-in | jobjila.com |
| Experienced IT, cloud, presales, QA, service delivery, IT trainers | rolebasedtraining.in |

Never put the same job on both. If it is already on both, set `"mainOnRbt": true`
on the Jobjila copy. Never delete old jobs.

### Find jobs

Both sites use the same finder, the same rules and the same checker. From the
rolecraft-site folder, with both repositories side by side:

```bash
python3 scripts/find-jobs.py                         # 5 for rolebasedtraining.in
python3 scripts/find-jobs.py --site jobjila --days 21 # 5 for jobjila.com
python3 scripts/find-jobs.py --count 10              # a longer list
python3 scripts/find-jobs.py --show URL              # full text of one job
python3 scripts/find-jobs.py --closed --mark         # close jobs the company took down
python3 scripts/find-jobs.py --site jobjila --closed --mark
```

It reads companies' own public career lists, so the posting date is real. Such a job
needs no HR email: set `companyList` to the company name shown by the finder and put the
company's job page in `applyUrl`. Run the two `--closed --mark` commands every day.
Walk-ins and local jobs still come from the notice sites.

### How many

Post up to 10 jobs a day on each site, at most 2 from one company. Post fewer when fewer
are good. Do not post every job the finder shows: each job needs its own written
description, and many copied pages at once can hurt the whole site in Google.

### HR contact first

Both sites promise: no middleman, talk to HR directly. So of the jobs added in a day, at
least 70% must have an HR email or phone, and at most 30% may be company-list jobs with
only an apply link (3 in 10). Use company-list jobs where HR contacts are rare:
leadership, large tech companies and startups. The site shows the label by itself:
`Talk to HR` or `Company Direct`.

### Daily mix

Aim for this mix for the first 5 jobs on each site. If a type has no genuine fresh post that day,
use another type. Never lower the quality to fill a slot.

| Site | Jobs | Types |
|---|---|---|
| rolebasedtraining.in | 5 | 1 IT leadership (10+ years: manager, head, director, VP, CTO), 1 startup tech role, 2 cloud, presales or service delivery, 1 changing skill: AI and data, cyber security, SAP or Salesforce, DevOps, QA |
| jobjila.com | 5 | 2 walk-ins, 1 IT fresher or internship (startups count), 1 remote or part-time, 1 local non-IT |

Name the type in the first line of the description, for example "Leadership role at a
funded startup". Call a company a startup or funded only if the source says so.

### LinkedIn posts

- Use public posts found through a normal web search. No bots, no automatic login,
  no scraping, no auto-connect.
- Check that the poster works at the company or its hiring partner, that the post is
  recent, and that the email uses the company's own domain. Leave out posts that fail.
- Use the post's own link in `applyUrl`. If it only says "2w ago", there is no exact
  date, so leave `originalPostedDate` out.
- Use a phone number only if the poster shared it publicly for this job.

## 2. Before writing: open the source page

- Open the company or notice page itself. A search result snippet is not enough.
- Take only what the source says. Never guess pay, dates, eligibility or duties.
- Skip the job if there is no HR email or phone (unless it is from a company's own career
  list), if the last date has passed, or if
  anyone asks the candidate for money.

## 3. Fields

| Field | Rule |
|---|---|
| `title` | The real job title. Add `(Walk-in)` for a walk-in. No "urgent" or "hiring now" |
| `company`, `location`, `experience`, `skills` | From the source |
| `email` / `phone` | The HR contact the employer published. At least one, unless `companyList` is set |
| `companyList` | Company name from the finder, only for jobs from its own career list |
| `applyUrl` | The source page, `https://` |
| `employmentType` | `FULL_TIME`, `PART_TIME`, `CONTRACTOR`, `INTERN` or `TEMPORARY` |
| `publishedDate` | The day it is added to our site |
| `originalPostedDate` | The posting date shown on the source. **Leave it out if none is shown. Never use our own date.** Without it the job is on our site but not in Google Jobs |
| `employerClosingDate` | The last date in the source. For a walk-in, the last walk-in day (required) |
| `salary` | Pay in words, only if the source gives it |
| `salaryMin`, `salaryMax`, `salaryUnit` | The same pay as numbers. ₹2.5–3 LPA is `250000`, `300000`, `"YEAR"`. ₹15,000–17,000 a month is `15000`, `17000`, `"MONTH"` |
| `streetAddress`, `postalCode` | Only when the source gives one exact workplace |

## 4. Description

Write 100 to 200 words in simple English, in your own words. One point per line, in
this order. Leave out any line the source does not cover.

1. What the job is, and the number of openings.
2. `The work:` the daily duties.
3. `What they ask for:` education, experience, languages, skills.
4. `Hours:` shift, working days, days off. Then benefits.
5. `Walk-in:` dates and time. `Venue:` full address.
6. `Interview:` rounds. `Bring:` documents.
7. `Details are from a public notice; please confirm with HR before you travel.`

If the source really says very little, keep the text short and set `"shortSource": true`.
Do not fill space with general advice.

## 5. Example

```json
{
  "title": "AR Calling – Freshers (Walk-in)",
  "company": "Example Services",
  "location": "Perungalathur, Chennai",
  "experience": "Freshers",
  "skills": "US healthcare AR calling, English communication",
  "employmentType": "FULL_TIME",
  "walkIn": true,
  "email": "hr@example.com",
  "applyUrl": "https://example.com/walk-in",
  "publishedDate": "2026-12-28",
  "originalPostedDate": "2026-12-27",
  "employerClosingDate": "2027-01-08",
  "salary": "₹2.5–3 LPA",
  "salaryMin": 250000,
  "salaryMax": 300000,
  "salaryUnit": "YEAR",
  "streetAddress": "Ground Floor, Example Tower, Perungalathur",
  "postalCode": "600063",
  "description": "Accounts receivable calling for US healthcare. 20 openings; freshers can apply.\nThe work: call insurance companies to check claims and follow up on unpaid balances.\nWhat they ask for: any degree, good spoken English and typing at 30 words a minute.\nHours: night shift at the office, 5 days a week, with Saturday and Sunday off. Cab within 25 km.\nWalk-in: until 8 January 2027, 11:00 AM to 2:00 PM.\nVenue: Ground Floor, Example Tower, Perungalathur, Chennai 600063.\nBring: resume and photo ID.\nDetails are from a public notice; please confirm with HR before you travel."
}
```

## 6. Check before pushing

From the jobjila folder, with both repositories side by side:

```bash
node scripts/check-jobs.js --other ../rolecraft-site/jobs.json
node scripts/check-jobs.js --file ../rolecraft-site/jobs.json --other data/jobs.json
```

Fix every `STOP` line. Read every `NOTE` line. Then run `KEEP_LASTMOD=1 node scripts/build.js`
for Jobjila, push, and open one new job on the live site to see that it loads.
