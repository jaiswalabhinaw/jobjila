/**
 * Checks new jobs against JOB-RULES.md before they are pushed.
 *
 *   node scripts/check-jobs.js                      today's jobs in data/jobs.json
 *   node scripts/check-jobs.js --since 2026-12-28   jobs added on or after a date
 *   node scripts/check-jobs.js --file ../rolecraft-site/jobs.json --other data/jobs.json
 *
 * --other is the second site's list, so the same job is not put on both.
 * STOP lines must be fixed (exit code 1). NOTE lines are worth a second look.
 */
const fs = require("fs");
const path = require("path");
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : ""; };
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); /* India date */
const since = arg("--since") || today;
const list = read(arg("--file") || path.join(__dirname, "..", "data", "jobs.json"));
const other = arg("--other") ? read(arg("--other")) : [];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const key = (j) => [j.company, j.title, j.location].map((x) => String(x || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "")).join("|");
const firstMatch = (l, j) => l.find((x) => x !== j && key(x) === key(j));

const fresh = list.filter((j) => String(j.publishedDate || "") >= since);
let stops = 0;
for (const j of fresh) {
  const stop = [], note = [];
  const d = String(j.description || "");
  const words = d.split(/\s+/).filter(Boolean).length;
  for (const f of ["title", "company", "location", "experience", "description", "employmentType", "applyUrl"]) if (!j[f]) stop.push(`${f} is missing`);
  if (!j.email && !j.phone && !j.companyList) stop.push("no HR email or phone (only a job from a company's own career list may have just the apply link)");
  if (j.companyList && !j.originalPostedDate) stop.push("a job from a company career list always has a posting date; fill originalPostedDate");
  if (j.applyUrl && !/^https:\/\//.test(j.applyUrl)) stop.push("applyUrl must start with https://");
  for (const f of ["publishedDate", "originalPostedDate", "employerClosingDate"]) if (j[f] && !DATE.test(j[f])) stop.push(`${f} must be YYYY-MM-DD`);
  if (j.originalPostedDate && j.originalPostedDate > j.publishedDate) stop.push("originalPostedDate is later than the day it was added here");
  if (j.employerClosingDate && j.employerClosingDate < today) stop.push("the closing date has already passed");
  if ((j.walkIn || /walk[\s-]?in/i.test(`${j.title} ${d}`)) && !j.employerClosingDate) stop.push("walk-in without employerClosingDate (the last walk-in day)");
  if (words < 80 && !j.shortSource) stop.push(`description is ${words} words; write 80 or more, or set "shortSource": true if the notice says no more`);
  if (words > 350) note.push(`description is ${words} words; keep it under about 250`);
  if (j.salary && !j.salaryMin) note.push("salary is written but salaryMin, salaryMax and salaryUnit are not filled");
  if (j.salaryMin && !["YEAR", "MONTH", "WEEK", "DAY", "HOUR"].includes(j.salaryUnit)) stop.push("salaryUnit must be YEAR, MONTH, WEEK, DAY or HOUR");
  if (!j.originalPostedDate) note.push("no originalPostedDate, so it will not go to Google Jobs");
  if (firstMatch(list, j)) stop.push("same company, title and place is already in this list");
  if (firstMatch(other, j) && !j.mainOnRbt) stop.push("the same job is on the other site");
  if (stop.length || note.length) console.log(`\n${j.title} | ${j.company}`);
  stop.forEach((m) => console.log(`  STOP ${m}`));
  note.forEach((m) => console.log(`  NOTE ${m}`));
  if (stop.length) stops++;
}
const linkOnly = fresh.filter((j) => !j.email && !j.phone).length;
if (fresh.length >= 4 && linkOnly / fresh.length > 0.3) console.log(`\nNOTE ${linkOnly} of ${fresh.length} new jobs have no HR contact. Keep these to 30% a day.`);
console.log(`\nChecked ${fresh.length} jobs added since ${since}: ${stops ? `${stops} must be fixed before pushing.` : "all can be pushed."}`);
process.exit(stops ? 1 : 0);
