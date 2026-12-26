/* One short lesson on job pages whose title matches a course we teach. */
const SHORTS = [
  [/pre-?sales|solution architect|bid/i, "presales-consulting", [["G0BdHU5F7X0", "The secret to winning a bid"], ["4lkbwPNSQ4E", "Compliance is never negotiable"], ["qZeGw7dqXK8", "RFP: read the summary before you size"]]],
  [/cloud|devops|aws|azure/i, "aws-cloud", [["UYO1gP5bRZc", "DC DR: what most trainings skip"], ["m3TGAcrmRr8", "DR is not a full copy of your DC"]]],
  [/infrastructure|network|system|desktop|it support/i, "it-infrastructure", [["_tXmrzUruJQ", "Sizing: keep some headroom"], ["YafZwT1ANVw", "Licensing: it is about support"]]],
  [/service delivery|service desk|itsm|incident/i, "itsm-service-management", [["hvUjbkZz12M", "Licensing: per VM and per host"], ["eq62VUwMHzM", "RPO and retention decide DR sizing"]]],
];

module.exports = function jobShort(j) {
  const hit = SHORTS.find(([re]) => re.test(j.title));
  if (!hit) return "";
  const [, course, videos] = hit;
  const [id, title] = videos[[...String(j.title + j.company)].reduce((n, c) => n + c.charCodeAt(0), 0) % videos.length];
  return `<p style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
      <a href="https://www.youtube.com/shorts/${id}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="${title}" width="96" height="170" loading="lazy" style="width:96px;height:170px;object-fit:cover;border-radius:10px;display:block"></a>
      <span style="flex:1;min-width:180px"><strong>&#9654; Short lesson: ${title}</strong><br><a href="/training/${course}/">See the training behind it</a></span>
    </p>`;
};
