/*
 * "Quick guide" shown on every open job page: our own words built from the
 * job's fields, so each page offers more than the copied listing. It never adds
 * facts about the job. A hand-written `summary` / `whoShouldApply` in
 * data/jobs.json replaces the automatic text.
 */
"use strict";

const FAMILIES = [
  [/pharmacist|pharmacovigilance|clinical data/i, ["Which registration or certificate do you hold?", "How do you keep patient information private?", "Describe a busy shift and how you handled it.", "What would you do if you noticed an error?"]],
  [/microbiolog|\bqc\b|validation roles/i, ["Which instruments or tests have you handled yourself?", "How do you record results and follow SOPs and GMP?", "What do you do when a result is out of specification?", "Are you comfortable with rotating shifts?"]],
  [/data entry|back[- ]office/i, ["How fast and accurately can you type?", "Which Excel functions do you use?", "How do you check your work for mistakes?", "Are you comfortable with repetitive work and daily targets?"]],
  [/trainer|instructor|faculty/i, ["How would you explain a hard topic from your subject to a beginner?", "What hands-on lab or exercise would you run in the first session?", "How do you check that learners have understood?", "How do you handle a batch with very different skill levels?"]],
  [/pre-?sales|solution architect|bid manager/i, ["How do you run a discovery call with a new customer?", "How do you size a solution and state your assumptions?", "How do you handle a price or competitor objection?", "Walk through a proposal or demo you prepared."]],
  [/devops|cloud|aws|azure|gcp|kubernetes|infrastructure/i, ["Explain a deployment or migration you worked on, step by step.", "How do you find the cause of a production problem?", "How do you control cloud cost and access?", "What do you automate, and with which tool?"]],
  [/\bqa\b|test(er|ing)?\b|quality assurance/i, ["How do you write test cases from a requirement?", "What is the difference between severity and priority?", "What would you automate first, and why?", "Describe a defect you found that others missed."]],
  [/security|network|system admin|windows|vmware|support engineer|helpdesk|soc\b/i, ["A user cannot connect: what do you check, in order?", "How do you prioritise several incidents at once?", "What do you do when you see a suspicious alert or login?", "How do you document a fix?"]],
  [/data (analy|scien|engineer)|analytics|\bai\b|\bml\b|power bi/i, ["How do you clean and check a new dataset?", "Explain a report or model you built and who used it.", "Write or explain a query that joins two tables.", "How do you explain a result to a non-technical manager?"]],
  [/developer|programmer|full stack|backend|android|ios|software engineer/i, ["Explain a feature you built from start to finish.", "How do you debug something you did not write?", "How do you make your code easy to maintain?", "How do you test before release?"]],
  [/\bhr\b|recruit|talent/i, ["How do you find and screen candidates?", "How do you handle a candidate who drops out late?", "Which hiring numbers do you track?", "How do you handle an employee complaint?"]],
  [/customer|voice|call|bpo|process associate/i, ["Introduce yourself in one minute.", "How would you calm an angry customer?", "Are you comfortable with shifts and targets?", "What would you do if you did not know an answer?"]],
  [/sales|business development|relationship officer/i, ["Sell me a product you use every day.", "How do you find new customers?", "How do you handle a no?", "Are you comfortable with field work and targets?"]],
  [/account|finance|audit|tax|billing/i, ["What is the difference between accounts payable and receivable?", "How do you reconcile a bank statement?", "Which accounting software and Excel functions do you use?", "What do you check before closing a month?"]],
  [/production|quality control|\bqc\b|manufactur|pharma|r&d|chemist|packing|warehouse|logistics|purchase|design engineer/i, ["Which machines, processes or instruments have you worked on?", "How do you follow safety and quality rules on the floor?", "What do you do when a result or count does not match?", "Are you comfortable with rotating shifts?"]],
  [/nurse|medical|clinical|health|clinic|pharmacist|doctor|coder/i, ["Which registration or certificate do you hold?", "How do you keep patient information private?", "Describe a busy shift and how you handled it.", "What would you do if you noticed an error?"]],
];
const GENERAL = ["Introduce yourself and say why this role suits you.", "What work or project are you most proud of?", "Which of the listed skills have you used, and where?", "When can you join, and what salary do you expect?"];

function level(experience) {
  const m = /^\s*(\d+)/.exec(experience || "");
  const years = m ? Number(m[1]) : (/fresher/i.test(experience || "") ? 0 : null);
  if (years === null) return "The listing does not state the experience needed, so compare the skills with your own work before you apply.";
  if (years <= 1) return "Freshers and early-career candidates can consider this opening. Show projects, training or internships that use the listed skills.";
  if (years <= 6) return `This suits people with about ${years} or more years of relevant work who can handle tasks on their own.`;
  return `This is a senior opening (${years}+ years). Be ready to show projects you led and decisions you made.`;
}

module.exports = function jobGuide(j, esc) {
  const has = (v) => v && !/not (specified|stated)/i.test(v);
  const skills = (j.skills || "").split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const family = FAMILIES.find(([re]) => re.test(j.title)) || FAMILIES.find(([re]) => re.test(j.skills || ""));
  const where = String(j.location || "").replace("(source hashtag)", "").trim();
  const summary = j.summary || `${j.company} has an opening for ${j.title}${where ? ` in ${where}` : ""}.`
    + (has(j.experience) ? ` Experience asked: ${j.experience}.` : "")
    + (skills.length ? ` The listing names ${skills.slice(0, 6).join(", ")}.` : "");
  return `<h2>Quick guide to this opening</h2>
<p>${esc(summary)}</p>
<h3>Who should apply</h3>
<p>${esc(j.whoShouldApply || level(j.experience))}</p>
<h3>Practise these before the interview</h3>
<ul>${(family ? family[1] : GENERAL).map((q) => `<li>${esc(q)}</li>`).join("")}</ul>
<h3>Before you apply</h3>
<ul><li>Put your matching skills${skills.length ? ` (${esc(skills.slice(0, 3).join(", "))})` : ""} near the top of your resume.</li><li>Write the job title in your email subject.</li><li>Check on the original listing that the vacancy is still open.</li><li>Never pay anyone for a job or an interview.</li></ul>
<p>Helpful guides: ${j.email ? `<a href="/blog/how-to-email-hr-for-a-job/">how to email HR for a job</a>` : ""}${j.email && j.walkIn ? " and " : ""}${j.walkIn ? `<a href="/blog/walk-in-interview-checklist/">what to carry to a walk-in</a>` : ""}${!j.email && !j.walkIn ? `<a href="/blog/how-to-email-hr-for-a-job/">how to write to HR about a job</a>` : ""}.</p>`;
};
