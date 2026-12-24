const fs = require('fs');
const path = require('path');

const USERNAME = process.env.GH_USERNAME || process.env.GITHUB_REPOSITORY_OWNER || 'With-ALIF';
const TOKEN = process.env.GITHUB_TOKEN || '';
const TARGET_YEAR = 2026;
const SVG_PATH = path.join(__dirname, '..', 'assets', 'live-source-heartbeat.svg');
const ARCHIVE_SVG_PATH = path.join(__dirname, '..', 'assets', 'archive-summary.svg');
const LANG_SVG_PATH = path.join(__dirname, '..', 'assets', 'language-footprint.svg');
const ALL_TIME_LANG_SVG_PATH = path.join(__dirname, '..', 'assets', 'all-time-languages.svg');

const LANG_COLORS = {
  TypeScript: { bar: '#3178c6', text: '#58a6ff' },
  JavaScript: { bar: '#f1e05a', text: '#f1e05a' },
  Java: { bar: '#b07219', text: '#e3a857' },
  PLpgSQL: { bar: '#336790', text: '#79b8ff' },
  CSS: { bar: '#a371f7', text: '#d2a8ff' },
  Python: { bar: '#3572A5', text: '#79c0ff' },
  HTML: { bar: '#e34c26', text: '#ffa198' },
  C: { bar: '#8b949e', text: '#c9d1d9' },
  'C++': { bar: '#f34b7d', text: '#ff7b72' },
  Shell: { bar: '#89e051', text: '#89e051' },
  Go: { bar: '#00ADD8', text: '#56d4dd' },
  Rust: { bar: '#dea584', text: '#dea584' },
  Makefile: { bar: '#427819', text: '#89e051' },
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatNumber(num, decimals = 0) {
  return Number(num).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function getDhakaDateParts() {
  const now = new Date();
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [year, month, day] = ymd.split('-').map(Number);

  const snapshotDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);

  return { year, month, day, snapshotDate };
}

async function fetchGitHubRest(endpoint) {
  const headers = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'With-ALIF-Heartbeat-Updater',
  };
  if (TOKEN) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  const res = await fetch(`https://api.github.com/${endpoint}`, { headers });
  if (!res.ok) {
    throw new Error(`GitHub REST Error: ${res.status} ${res.statusText} on /${endpoint}`);
  }
  return res.json();
}

async function fetch2026ContributionsGraphQL() {
  if (!TOKEN) {
    throw new Error('GITHUB_TOKEN is required for GraphQL contributions query.');
  }
  const query = `
    query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) {
          contributionCalendar {
            totalContributions
          }
        }
      }
    }
  `;
  const variables = {
    login: USERNAME,
    from: `${TARGET_YEAR}-01-01T00:00:00Z`,
    to: `${TARGET_YEAR}-12-31T23:59:59Z`,
  };
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'With-ALIF-Heartbeat-Updater',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    throw new Error(`GitHub GraphQL Error: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  if (data.errors) {
    throw new Error(`GitHub GraphQL Errors: ${JSON.stringify(data.errors)}`);
  }
  return data.data.user.contributionsCollection.contributionCalendar.totalContributions;
}

async function fetchAllOwnedSourceRepos() {
  const allRepos = [];
  let page = 1;
  while (true) {
    const batch = await fetchGitHubRest(
      `users/${USERNAME}/repos?per_page=100&page=${page}&type=owner&sort=pushed&direction=desc`
    );
    if (!Array.isArray(batch) || batch.length === 0) break;
    allRepos.push(...batch);
    if (batch.length < 100) break;
    page += 1;
  }
  return allRepos.filter((repo) => !repo.fork && !repo.private);
}

function buildSvg({ reposCount, starsCount, forksCount, contributionsCount, snapshotDate }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 302" width="900" height="302" role="img" aria-label="${USERNAME} Live Source Heartbeat ${TARGET_YEAR}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1117" />
      <stop offset="100%" stop-color="#111827" />
    </linearGradient>
    <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#7F00FF" stop-opacity="0.7" />
      <stop offset="50%" stop-color="#00ff41" stop-opacity="0.7" />
      <stop offset="100%" stop-color="#58a6ff" stop-opacity="0.7" />
    </linearGradient>
    <linearGradient id="cardGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#161b22" />
      <stop offset="100%" stop-color="#131820" />
    </linearGradient>
  </defs>

  <!-- Outer Card -->
  <rect x="1" y="1" width="898" height="300" rx="14" fill="url(#bgGrad)" stroke="url(#borderGrad)" stroke-width="1.5" />

  <!-- Subtle Grid Accent Line -->
  <line x1="30" y1="68" x2="870" y2="68" stroke="#21262d" stroke-width="1" />

  <!-- Header -->
  <!-- Traffic Light / Window Control Buttons -->
  <g transform="translate(32, 36)">
    <circle cx="6" cy="0" r="6" fill="#ff5f56" />
    <circle cx="26" cy="0" r="6" fill="#ffbd2e" />
    <circle cx="46" cy="0" r="6" fill="#27c93f" />
  </g>

  <g transform="translate(98, 40)">
    <text x="0" y="1" fill="#f0f6fc" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="0.8">
      LIVE SOURCE HEARTBEAT
    </text>
    <text x="0" y="18" fill="#8b949e" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif" font-size="12.5" font-weight="500">
      ${TARGET_YEAR} Activity &amp; Repository Telemetry (${TARGET_YEAR} Only)
    </text>
  </g>

  <!-- Right Header Badge -->
  <g transform="translate(722, 24)">
    <rect x="0" y="0" width="146" height="28" rx="14" fill="#161b22" stroke="#30363d" stroke-width="1" />
    <circle cx="16" cy="14" r="3.5" fill="#58a6ff" />
    <text x="28" y="18" fill="#c9d1d9" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" font-weight="600">
      @${USERNAME}
    </text>
  </g>

  <!-- 2x2 Stat Grid -->
  <!-- Row 1, Col 1: ${TARGET_YEAR} Repositories -->
  <g transform="translate(30, 86)">
    <rect x="0" y="0" width="412" height="80" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#58a6ff" />
    <text x="20" y="28" fill="#8b949e" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="13" font-weight="700" letter-spacing="0.9">
      ${TARGET_YEAR} REPOSITORIES
    </text>
    <text x="20" y="65" fill="#f0f6fc" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="34" font-weight="800">
      ${reposCount}
    </text>
  </g>

  <!-- Row 1, Col 2: Source Stars -->
  <g transform="translate(458, 86)">
    <rect x="0" y="0" width="412" height="80" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#f1e05a" />
    <text x="20" y="28" fill="#8b949e" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="13" font-weight="700" letter-spacing="0.9">
      SOURCE STARS
    </text>
    <text x="20" y="65" fill="#f1e05a" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="34" font-weight="800">
      ${starsCount}
    </text>
  </g>

  <!-- Row 2, Col 1: Source Forks -->
  <g transform="translate(30, 182)">
    <rect x="0" y="0" width="412" height="80" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#a371f7" />
    <text x="20" y="28" fill="#8b949e" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="13" font-weight="700" letter-spacing="0.9">
      SOURCE FORKS
    </text>
    <text x="20" y="65" fill="#f0f6fc" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="34" font-weight="800">
      ${forksCount}
    </text>
  </g>

  <!-- Row 2, Col 2: Contributions in ${TARGET_YEAR} -->
  <g transform="translate(458, 182)">
    <rect x="0" y="0" width="412" height="80" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#00ff41" />
    <text x="20" y="28" fill="#8b949e" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="13" font-weight="700" letter-spacing="0.9">
      CONTRIBUTIONS (${TARGET_YEAR})
    </text>
    <text x="20" y="65" fill="#00ff41" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="34" font-weight="800">
      ${contributionsCount}
    </text>
  </g>

  <!-- Footer -->
  <text x="30" y="286" fill="#484f58" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="11.5">
    Generated for github.com/${USERNAME} • Snapshot: ${snapshotDate}
  </text>
  <text x="870" y="286" text-anchor="end" fill="#484f58" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5">
    STATUS: ONLINE
  </text>
</svg>
`;
}

function buildArchiveSummarySvg({
  totalRepos,
  totalContributions,
  totalStars,
  totalForks,
  repos2026Count,
  contributions2026Count,
  snapshotDate,
}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 344" width="900" height="344" role="img" aria-label="${USERNAME} Profile Archive Summary">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1117" />
      <stop offset="100%" stop-color="#111827" />
    </linearGradient>
    <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#7F00FF" stop-opacity="0.8" />
      <stop offset="50%" stop-color="#58a6ff" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#00ff41" stop-opacity="0.75" />
    </linearGradient>
    <linearGradient id="cardGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#161b22" />
      <stop offset="100%" stop-color="#12171f" />
    </linearGradient>
  </defs>

  <!-- Outer Card -->
  <rect x="1" y="1" width="898" height="342" rx="14" fill="url(#bgGrad)" stroke="url(#borderGrad)" stroke-width="1.5" />

  <!-- Header Divider -->
  <line x1="30" y1="64" x2="870" y2="64" stroke="#21262d" stroke-width="1" />

  <!-- Header -->
  <g transform="translate(32, 34)">
    <circle cx="6" cy="0" r="6" fill="#ff5f56" />
    <circle cx="26" cy="0" r="6" fill="#ffbd2e" />
    <circle cx="46" cy="0" r="6" fill="#27c93f" />
  </g>

  <text x="98" y="40" fill="#f0f6fc" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="18" font-weight="700" letter-spacing="0.9">
    ARCHIVE &amp; FOOTPRINT SUMMARY
  </text>

  <g transform="translate(722, 20)">
    <rect x="0" y="0" width="146" height="28" rx="14" fill="#161b22" stroke="#30363d" stroke-width="1" />
    <circle cx="16" cy="14" r="3.5" fill="#58a6ff" />
    <text x="28" y="18" fill="#c9d1d9" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" font-weight="600">
      @${USERNAME}
    </text>
  </g>

  <!-- Row 1: 4 Cards (Total Repos, Total Contributions, Total Stars, Total Forks) -->
  <g transform="translate(30, 82)">
    <rect x="0" y="0" width="198" height="84" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#58a6ff" />
    <text x="16" y="29" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11.5" font-weight="700" letter-spacing="0.7">
      TOTAL REPOS
    </text>
    <text x="16" y="66" fill="#f0f6fc" font-family="Segoe UI, -apple-system, sans-serif" font-size="32" font-weight="800">
      ${totalRepos}
    </text>
  </g>

  <g transform="translate(244, 82)">
    <rect x="0" y="0" width="198" height="84" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#00ff41" />
    <text x="16" y="29" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11.5" font-weight="700" letter-spacing="0.7">
      TOTAL CONTRIBUTIONS
    </text>
    <text x="16" y="66" fill="#00ff41" font-family="Segoe UI, -apple-system, sans-serif" font-size="32" font-weight="800">
      ${totalContributions}
    </text>
  </g>

  <g transform="translate(458, 82)">
    <rect x="0" y="0" width="198" height="84" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#f1e05a" />
    <text x="16" y="29" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11.5" font-weight="700" letter-spacing="0.7">
      TOTAL STARS
    </text>
    <text x="16" y="66" fill="#f1e05a" font-family="Segoe UI, -apple-system, sans-serif" font-size="32" font-weight="800">
      ${totalStars}
    </text>
  </g>

  <g transform="translate(672, 82)">
    <rect x="0" y="0" width="198" height="84" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="#a371f7" />
    <text x="16" y="29" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11.5" font-weight="700" letter-spacing="0.7">
      TOTAL FORKS
    </text>
    <text x="16" y="66" fill="#f0f6fc" font-family="Segoe UI, -apple-system, sans-serif" font-size="32" font-weight="800">
      ${totalForks}
    </text>
  </g>

  <!-- Row 2: 2025 vs 2026 Split Metric Cards -->
  <!-- 2025 Card -->
  <g transform="translate(30, 182)">
    <rect x="0" y="0" width="412" height="116" rx="12" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="16" width="3" height="24" rx="1.5" fill="#d2a8ff" />
    <text x="20" y="32" fill="#f0f6fc" font-family="Segoe UI, -apple-system, sans-serif" font-size="13.5" font-weight="700" letter-spacing="0.8">
      2025 ACTIVITY
    </text>
    <rect x="314" y="16" width="80" height="22" rx="11" fill="#211d30" stroke="#483b6b" stroke-width="1" />
    <text x="354" y="30.5" text-anchor="middle" fill="#d2a8ff" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" font-weight="700">
      ARCHIVED
    </text>
    <line x1="20" y1="46" x2="392" y2="46" stroke="#21262d" stroke-width="1" />

    <!-- Left Metric: Repos -->
    <text x="20" y="84" fill="#f0f6fc" font-family="Segoe UI, -apple-system, sans-serif" font-size="30" font-weight="800">8</text>
    <text x="20" y="102" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="0.7">REPOSITORIES</text>

    <!-- Vertical Divider -->
    <line x1="206" y1="56" x2="206" y2="104" stroke="#262c36" stroke-width="1" />

    <!-- Right Metric: Contributions -->
    <text x="226" y="84" fill="#d2a8ff" font-family="Segoe UI, -apple-system, sans-serif" font-size="30" font-weight="800">46</text>
    <text x="226" y="102" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="0.7">CONTRIBUTIONS</text>
  </g>

  <!-- ${TARGET_YEAR} Card -->
  <g transform="translate(458, 182)">
    <rect x="0" y="0" width="412" height="116" rx="12" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="16" width="3" height="24" rx="1.5" fill="#00ff41" />
    <text x="20" y="32" fill="#f0f6fc" font-family="Segoe UI, -apple-system, sans-serif" font-size="13.5" font-weight="700" letter-spacing="0.8">
      ${TARGET_YEAR} ACTIVITY
    </text>
    <rect x="304" y="16" width="90" height="22" rx="11" fill="#13261b" stroke="#235c36" stroke-width="1" />
    <text x="349" y="30.5" text-anchor="middle" fill="#00ff41" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" font-weight="700">
      LIVE SYNCED
    </text>
    <line x1="20" y1="46" x2="392" y2="46" stroke="#21262d" stroke-width="1" />

    <!-- Left Metric: Repos -->
    <text x="20" y="84" fill="#f0f6fc" font-family="Segoe UI, -apple-system, sans-serif" font-size="30" font-weight="800">${repos2026Count}</text>
    <text x="20" y="102" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="0.7">REPOSITORIES</text>

    <!-- Vertical Divider -->
    <line x1="206" y1="56" x2="206" y2="104" stroke="#262c36" stroke-width="1" />

    <!-- Right Metric: Contributions -->
    <text x="226" y="84" fill="#00ff41" font-family="Segoe UI, -apple-system, sans-serif" font-size="30" font-weight="800">${contributions2026Count}</text>
    <text x="226" y="102" fill="#8b949e" font-family="Segoe UI, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="0.7">CONTRIBUTIONS</text>
  </g>

  <!-- Footer -->
  <text x="30" y="324" fill="#484f58" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="11.5">
    Synced with Live Source Heartbeat • Snapshot: ${snapshotDate}
  </text>
  <text x="870" y="324" text-anchor="end" fill="#484f58" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5">
    ARCHIVE + LIVE
  </text>
</svg>
`;
}

function aggregateLanguageTotals(repoLangEntries) {
  const totals = {};
  for (const langs of repoLangEntries) {
    for (const [lang, bytes] of Object.entries(langs)) {
      totals[lang] = (totals[lang] || 0) + bytes;
    }
  }
  const totalBytes = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
  const sorted = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([lang, bytes]) => ({
      lang,
      bytes,
      kb: bytes / 1024,
      pct: (bytes / totalBytes) * 100,
    }));

  return { totalBytes, sorted };
}

async function fetchRepoLanguagesMap(repos) {
  const langMap = new Map();
  for (const repo of repos) {
    const langs = await fetchGitHubRest(`repos/${USERNAME}/${repo.name}/languages`);
    langMap.set(repo.name, langs);
  }
  return langMap;
}

function buildLanguageFootprintSvg({
  totalBytes,
  sorted,
  reposCount,
  title,
  subtitle,
  kpiTotalLabel,
  kpiReposLabel,
  footerRight,
}) {
  const top9 = sorted.slice(0, 9);
  const others = sorted.slice(9);
  const otherKb = others.reduce((acc, item) => acc + item.kb, 0);
  const otherNames = others.map((item) => escapeXml(item.lang)).join(', ');

  const totalKbStr = `${formatNumber(totalBytes / 1024, 2)} KB`;
  const totalMbStr = `~${(totalBytes / (1024 * 1024)).toFixed(2)} MB`;
  const topLang = top9[0]
    ? `${escapeXml(top9[0].lang)} (${top9[0].pct.toFixed(1)}%)`
    : 'N/A';

  let barX = 30;
  const barSegments = top9
    .map((item, idx) => {
      const color = (LANG_COLORS[item.lang] || { bar: '#58a6ff' }).bar;
      const w = idx === top9.length - 1 ? Math.max(0, 870 - barX) : Number(((840 * item.pct) / 100).toFixed(1));
      const rect = `<rect x="${barX.toFixed(1)}" y="142" width="${w.toFixed(1)}" height="12" fill="${color}" />`;
      barX += w;
      return rect;
    })
    .join('\n    ');

  const cards = top9
    .map((item, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 30 + col * 286;
      const y = 172 + row * 96;
      const colors = LANG_COLORS[item.lang] || { bar: '#58a6ff', text: '#58a6ff' };
      const fillWidth = Math.max(2.0, Number(((232 * item.pct) / 100).toFixed(1)));
      return `  <g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="268" height="82" rx="10" fill="url(#cardGrad)" stroke="#30363d" stroke-width="1" />
    <rect x="0" y="14" width="3" height="24" rx="1.5" fill="${colors.bar}" />
    <circle cx="22" cy="24" r="5" fill="${colors.bar}" />
    <text x="35" y="29" fill="#f0f6fc" font-family="Segoe UI, -apple-system, sans-serif" font-size="16" font-weight="700">${escapeXml(item.lang)}</text>
    <text x="250" y="29" text-anchor="end" fill="${colors.text}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="15" font-weight="700">${item.pct.toFixed(2)}%</text>
    <text x="18" y="51" fill="#8b949e" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13">${formatNumber(item.kb, 2)} KB</text>
    <rect x="18" y="64" width="232" height="5" rx="2.5" fill="#21262d" />
    <rect x="18" y="64" width="${fillWidth}" height="5" rx="2.5" fill="${colors.bar}" />
  </g>`;
    })
    .join('\n\n');

  const footerLeft =
    others.length > 0
      ? `+${formatNumber(otherKb, 2)} KB config (${otherNames}) • github.com/${USERNAME}`
      : `github.com/${USERNAME} • ${TARGET_YEAR} Language Footprint`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 488" width="900" height="488" role="img" aria-label="${USERNAME} ${TARGET_YEAR} Language Code Footprint">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1117" />
      <stop offset="100%" stop-color="#111827" />
    </linearGradient>
    <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#7F00FF" stop-opacity="0.75" />
      <stop offset="50%" stop-color="#3178c6" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#00ff41" stop-opacity="0.75" />
    </linearGradient>
    <linearGradient id="cardGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#161b22" />
      <stop offset="100%" stop-color="#12171f" />
    </linearGradient>
    <clipPath id="barClip">
      <rect x="30" y="142" width="840" height="12" rx="6" />
    </clipPath>
  </defs>

  <!-- Outer Card -->
  <rect x="1" y="1" width="898" height="486" rx="14" fill="url(#bgGrad)" stroke="url(#borderGrad)" stroke-width="1.5" />

  <!-- Subtle Grid Accent Line -->
  <line x1="30" y1="68" x2="870" y2="68" stroke="#21262d" stroke-width="1" />

  <!-- Header -->
  <g transform="translate(32, 36)">
    <circle cx="6" cy="0" r="6" fill="#ff5f56" />
    <circle cx="26" cy="0" r="6" fill="#ffbd2e" />
    <circle cx="46" cy="0" r="6" fill="#27c93f" />
  </g>

  <g transform="translate(98, 40)">
    <text x="0" y="1" fill="#f0f6fc" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="0.8">
      ${title}
    </text>
    <text x="0" y="18" fill="#8b949e" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif" font-size="12.5" font-weight="500">
      ${subtitle}
    </text>
  </g>

  <!-- Right Header Badge -->
  <g transform="translate(722, 24)">
    <rect x="0" y="0" width="146" height="28" rx="14" fill="#161b22" stroke="#30363d" stroke-width="1" />
    <circle cx="16" cy="14" r="3.5" fill="#58a6ff" />
    <text x="28" y="18" fill="#c9d1d9" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" font-weight="600">
      @${USERNAME}
    </text>
  </g>

  <!-- Top KPI Strip (4 pills) -->
  <g transform="translate(30, 82)">
    <rect x="0" y="0" width="198" height="44" rx="8" fill="#161b22" stroke="#262c36" stroke-width="1" />
    <text x="14" y="17" fill="#6e7681" font-family="Segoe UI, -apple-system, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.7">${kpiTotalLabel}</text>
    <text x="14" y="35" fill="#f0f6fc" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13.5" font-weight="700">${totalKbStr}</text>
  </g>
  <g transform="translate(244, 82)">
    <rect x="0" y="0" width="198" height="44" rx="8" fill="#161b22" stroke="#262c36" stroke-width="1" />
    <text x="14" y="17" fill="#6e7681" font-family="Segoe UI, -apple-system, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.7">TOP LANGUAGE</text>
    <text x="14" y="35" fill="#58a6ff" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13.5" font-weight="700">${topLang}</text>
  </g>
  <g transform="translate(458, 82)">
    <rect x="0" y="0" width="198" height="44" rx="8" fill="#161b22" stroke="#262c36" stroke-width="1" />
    <text x="14" y="17" fill="#6e7681" font-family="Segoe UI, -apple-system, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.7">${kpiReposLabel}</text>
    <text x="14" y="35" fill="#00ff41" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13.5" font-weight="700">${reposCount} Repositories</text>
  </g>
  <g transform="translate(672, 82)">
    <rect x="0" y="0" width="198" height="44" rx="8" fill="#161b22" stroke="#262c36" stroke-width="1" />
    <text x="14" y="17" fill="#6e7681" font-family="Segoe UI, -apple-system, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.7">FOOTPRINT SIZE</text>
    <text x="14" y="35" fill="#d2a8ff" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13.5" font-weight="700">${totalMbStr}</text>
  </g>

  <!-- Stacked Proportion Bar -->
  <g clip-path="url(#barClip)">
    ${barSegments}
  </g>

  <!-- 3x3 Language Bento Grid -->
${cards}

  <!-- Footer -->
  <text x="30" y="470" fill="#484f58" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="11.5">
    ${footerLeft}
  </text>
  <text x="870" y="470" text-anchor="end" fill="#484f58" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5">
    ${footerRight}
  </text>
</svg>
`;
}

function buildCompactMostUsedLanguagesSvg({ sorted }) {
  const top10 = sorted.slice(0, 10);
  let barX = 25;
  const barSegments = top10
    .map((item, idx) => {
      const color = (LANG_COLORS[item.lang] || { bar: '#58a6ff' }).bar;
      const w = idx === top10.length - 1 ? Math.max(0, 470 - barX) : Number(((445 * item.pct) / 100).toFixed(1));
      const rect = `<rect x="${barX.toFixed(1)}" y="60" width="${w.toFixed(1)}" height="9" fill="${color}" />`;
      barX += w;
      return rect;
    })
    .join('\n    ');

  const items = top10
    .map((item, idx) => {
      const colX = idx < 5 ? 25 : 260;
      const rowY = 96 + (idx % 5) * 30;
      const color = (LANG_COLORS[item.lang] || { bar: '#58a6ff' }).bar;
      return `  <g transform="translate(${colX}, ${rowY})">
    <circle cx="5" cy="0" r="5" fill="${color}" />
    <text x="18" y="4.5" fill="#c9d1d9" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif" font-size="13.5" font-weight="500">${escapeXml(item.lang)} ${item.pct.toFixed(2)}%</text>
  </g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 495 245" width="495" height="245" role="img" aria-label="Most Used Languages">
  <defs>
    <clipPath id="barClip">
      <rect x="25" y="60" width="445" height="9" rx="4.5" />
    </clipPath>
  </defs>

  <!-- Card Background & Border -->
  <rect x="0.75" y="0.75" width="493.5" height="243.5" rx="8" fill="#0d1117" stroke="#e6edf3" stroke-width="1" stroke-opacity="0.75" />

  <!-- Title -->
  <text x="25" y="38" fill="#58a6ff" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="600">
    Most Used Languages
  </text>

  <!-- Segmented Progress Bar -->
  <g clip-path="url(#barClip)">
    ${barSegments}
  </g>

  <!-- 2x5 Language List -->
${items}
</svg>
`;
}

async function run() {
  const { year, snapshotDate } = getDhakaDateParts();

  if (year !== TARGET_YEAR) {
    console.log(`[i] Current year in BST is ${year} (not ${TARGET_YEAR}). ${TARGET_YEAR} SVG is frozen. Skipping update.`);
    return;
  }

  console.log(`[+] Updating ${TARGET_YEAR} Live Source Heartbeat SVG for @${USERNAME}...`);

  const sourceRepos = await fetchAllOwnedSourceRepos();
  const repos2026 = sourceRepos.filter((repo) => {
    const activityDate = repo.pushed_at || repo.updated_at || '';
    return activityDate.startsWith(`${TARGET_YEAR}-`);
  });

  const reposCount = repos2026.length;
  const starsCount = repos2026.reduce((acc, repo) => acc + (repo.stargazers_count || 0), 0);
  const forksCount = repos2026.reduce((acc, repo) => acc + (repo.forks_count || 0), 0);
  const contributionsCount = await fetch2026ContributionsGraphQL();

  const svgContent = buildSvg({
    reposCount,
    starsCount,
    forksCount,
    contributionsCount,
    snapshotDate,
  });

  fs.mkdirSync(path.dirname(SVG_PATH), { recursive: true });
  fs.writeFileSync(SVG_PATH, svgContent, 'utf-8');

  const totalRepos = sourceRepos.length;
  const totalContributions = 46 + contributionsCount;
  const totalStars = sourceRepos.reduce((acc, repo) => acc + (repo.stargazers_count || 0), 0);
  const totalForks = sourceRepos.reduce((acc, repo) => acc + (repo.forks_count || 0), 0);

  const archiveSvgContent = buildArchiveSummarySvg({
    totalRepos,
    totalContributions,
    totalStars,
    totalForks,
    repos2026Count: reposCount,
    contributions2026Count: contributionsCount,
    snapshotDate,
  });
  fs.writeFileSync(ARCHIVE_SVG_PATH, archiveSvgContent, 'utf-8');

  const repoLangMap = await fetchRepoLanguagesMap(sourceRepos);

  const langStats2026 = aggregateLanguageTotals(
    repos2026.map((repo) => repoLangMap.get(repo.name) || {})
  );
  const langSvgContent = buildLanguageFootprintSvg({
    totalBytes: langStats2026.totalBytes,
    sorted: langStats2026.sorted,
    reposCount,
    title: `${TARGET_YEAR} CODE FOOTPRINT • LANGUAGES`,
    subtitle: `Live KB &amp; Language Share Across ${reposCount} Active ${TARGET_YEAR} Repositories`,
    kpiTotalLabel: `TOTAL ${TARGET_YEAR} CODE`,
    kpiReposLabel: 'ACTIVE REPOS',
    footerRight: `YEAR: ${TARGET_YEAR}`,
  });
  fs.writeFileSync(LANG_SVG_PATH, langSvgContent, 'utf-8');

  const allTimeStats = aggregateLanguageTotals([...repoLangMap.values()]);
  const allTimeSvgContent = buildCompactMostUsedLanguagesSvg({
    sorted: allTimeStats.sorted,
  });
  fs.writeFileSync(ALL_TIME_LANG_SVG_PATH, allTimeSvgContent, 'utf-8');

  console.log(
    `[✓] Updated ${SVG_PATH}, ${ARCHIVE_SVG_PATH}, ${LANG_SVG_PATH} & ${ALL_TIME_LANG_SVG_PATH} -> 2026 Repos: ${reposCount}, All-Time Repos: ${totalRepos}, Contributions: ${contributionsCount}`
  );
}

run().catch((err) => {
  console.error('[X] Failed to update heartbeat SVG:', err.message);
  process.exit(1);
});
