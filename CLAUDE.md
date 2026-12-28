# Jobjila

Before adding or editing any job, read `JOB-RULES.md` and follow it. Run
`node scripts/check-jobs.js` and fix every STOP line before pushing.

Pages are generated. Edit `data/` and `scripts/`, then run `KEEP_LASTMOD=1 node scripts/build.js`.
Never edit the generated HTML by hand.

## Never lose a feature
- For every new module or change follow `CHECKLIST.md`, and add the new features to it.
- First a backup: `bash scripts/backup-site.sh "why"`. A new module goes in a new file.
- Before every push run `python3 scripts/feature-guard.py` and commit `scripts/feature-baseline.json` with the change.
  If it says STOP, put the missing things back. Use `--accept` only after the owner agreed to remove those exact things.
