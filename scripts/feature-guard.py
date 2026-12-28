#!/usr/bin/env python3
"""Feature guard: stops a change that removes something from Jobjila by mistake.

It reads the site and makes its own list, so nobody has to remember anything:
every file, and on every page the headings, buttons, links, fields and functions.
Jobs change every day, so their texts are not compared. But no job may ever go away.

  python3 scripts/feature-guard.py                     check (run before every push)
  python3 scripts/feature-guard.py --accept "reason"   the OWNER agreed that these can go
"""
import datetime, html, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, "scripts", "feature-baseline.json")
LOG = os.path.join(ROOT, "scripts", "feature-removed.log")


def git(*a):
    return subprocess.run(["git", "-c", "core.quotepath=off", *a], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def read(f):
    return open(os.path.join(ROOT, f), encoding="utf-8", errors="replace").read()


def words(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()[:80]


def features(f):
    t, out = read(f), set()
    out |= {"function " + x for x in re.findall(r"(?:function|def)\s+(\w+)\s*\(", t)}
    if f.startswith(("scripts/", ".github/")):
        return out
    out |= {"field " + x for x in re.findall(r'\sid="([\w-]+)"', t)}
    if f.startswith("jobs/"):      # lists of jobs: only the tools of the page are compared
        return {x for x in out if f == "jobs/index.html"}
    for tag, name in (("h1", "heading"), ("h2", "heading"), ("h3", "heading"), ("button", "button"), ("label", "label")):
        out |= {name + " " + words(x) for x in re.findall(r"<%s\b[^>]*>(.*?)</%s>" % (tag, tag), t, re.S) if re.search(r"[A-Za-z]{3}", words(x))}
    for href, x in re.findall(r'<a\b[^>]*?href="([^"]*)"[^>]*>(.*?)</a>', t, re.S):
        if re.search(r"[A-Za-z]{3}", words(x)) and not re.match(r"(https://jobjila\.com)?/jobs?/.", href) and not (f.startswith("blog/") and href.startswith("/blog/")):   # "related articles" change with each new article
            out.add("link " + words(x))
    return out


files = [f for f in git("ls-files", "-co", "--exclude-standard").split("\n") if f and os.path.exists(os.path.join(ROOT, f))]
pages = [f for f in files if f.endswith((".html", ".js", ".py")) and not f.startswith("job/")]
now = {"files": sorted(f for f in files if not f.startswith("scripts/feature-"))}
for f in pages:
    if "http-equiv=\"refresh\"" not in read(f) or f.startswith("scripts/"):
        x = sorted(features(f))
        if x:
            now[f] = x

stop = []
# Jobs: a page that ever existed must exist, and each page must still be in the job list.
ever = set(re.findall(r"^(?:job|jobs|blog)/[a-z0-9-]+/index\.html$", git("log", "-m", "--name-only", "--format=", "HEAD", "--", "job", "jobs", "blog"), re.M))
stop += ["page " + f for f in sorted(ever) if not os.path.exists(os.path.join(ROOT, f))]
data = json.loads(read("data/jobs.json"))
data = data if isinstance(data, list) else next(v for v in data.values() if isinstance(v, list))
slugs = {j.get("slug") for j in data}
stop += ["job in data/jobs.json: " + f.split("/")[1] for f in files if re.match(r"job/[^/]+/index\.html$", f) and f.split("/")[1] not in slugs]
# The checklist must name every script and every section of the site.
checklist = read("CHECKLIST.md")
need = {f for f in files if re.match(r"scripts/[^/]+\.(js|py|sh)$", f)} | {"/" + f.split("/")[0] + "/" for f in files if re.match(r"[^/]+/index\.html$", f)}
stop += ["name in CHECKLIST.md: " + x for x in sorted(need) if x not in checklist]

old = json.load(open(BASE, encoding="utf-8")) if os.path.exists(BASE) else {}
gone = ["%s: %s" % (g, x) for g in old for x in old[g] if x not in set(now.get(g, []))]
reason = sys.argv[2].strip() if len(sys.argv) > 2 and sys.argv[1] == "--accept" else ""
if stop or (gone and not reason):
    print("STOP. These things are missing:")
    print("\n".join("  " + x for x in stop + gone))
    print("Put them back, or ask the owner first and then run with --accept \"reason\".")
    sys.exit(1)
if gone:
    with open(LOG, "a", encoding="utf-8") as f:
        f.writelines("%s\t%s\t%s\n" % (datetime.date.today(), x, reason) for x in gone)
if "--check" not in sys.argv and now != old:
    json.dump(now, open(BASE, "w", encoding="utf-8"), indent=0, ensure_ascii=False)
print("OK. Nothing is missing. %d features and %d jobs are watched." % (sum(len(x) for x in now.values()), len(slugs)))
