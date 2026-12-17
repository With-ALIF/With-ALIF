const fs = require('fs');
const path = require('path');

const USERNAME = process.env.GH_USERNAME || process.env.GITHUB_REPOSITORY_OWNER || 'With-ALIF';
const TOKEN = process.env.GITHUB_TOKEN || '';
const TARGET_YEAR = 2026;
const SVG_PATH = path.join(__dirname, '..', 'assets', 'live-source-heartbeat.svg');
const ARCHIVE_SVG_PATH = path.join(__dirname, '..', 'assets', 'archive-summary.svg');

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

  console.log(
    `[✓] Updated ${SVG_PATH} & ${ARCHIVE_SVG_PATH} -> 2026 Repos: ${reposCount}, Stars: ${starsCount}, Forks: ${forksCount}, Contributions: ${contributionsCount}`
  );
}

run().catch((err) => {
  console.error('[X] Failed to update heartbeat SVG:', err.message);
  process.exit(1);
});
