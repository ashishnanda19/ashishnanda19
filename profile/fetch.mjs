// Reads public profile data from the GitHub GraphQL API and writes profile/data/github.json.
// Without GITHUB_TOKEN it prints a message and exits cleanly (cards then use sample data).
import fs from 'node:fs';

const here = new URL('.', import.meta.url);
const config = JSON.parse(fs.readFileSync(new URL('config.json', here), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set: skipping the fetch. The cards will use sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GitHub API errors: ${JSON.stringify(json.errors)}`);
  return json.data;
}

const MAIN = `
query($login: String!) {
  user(login: $login) {
    login
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const REPOS = `
query($login: String!, $after: String) {
  user(login: $login) {
    repositories(ownerAffiliations: OWNER, isFork: false, first: 100, after: $after) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

try {
  const login = config.username;
  const { user } = await gql(MAIN, { login });
  const cc = user.contributionsCollection;

  let stars = 0, repoCount = 0, after = null;
  const langs = new Map();
  for (;;) {
    const { user: u } = await gql(REPOS, { login, after });
    const r = u.repositories;
    repoCount = r.totalCount;
    for (const repo of r.nodes) {
      stars += repo.stargazerCount;
      for (const e of repo.languages.edges) {
        const cur = langs.get(e.node.name) || { name: e.node.name, color: e.node.color, size: 0 };
        cur.size += e.size;
        langs.set(e.node.name, cur);
      }
    }
    if (!r.pageInfo.hasNextPage) break;
    after = r.pageInfo.endCursor;
  }

  const calendar = cc.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount }));

  const out = {
    login: user.login,
    followers: user.followers.totalCount,
    commits: cc.totalCommitContributions,
    pullRequests: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    pullRequestsTotal: user.pullRequests.totalCount,
    issuesTotal: user.issues.totalCount,
    stars,
    repos: repoCount,
    totalContributions: cc.contributionCalendar.totalContributions,
    calendar,
    languages: [...langs.values()].sort((a, b) => b.size - a.size),
  };

  fs.mkdirSync(new URL('data/', here), { recursive: true });
  fs.writeFileSync(new URL('data/github.json', here), JSON.stringify(out, null, 1));
  console.log(`Saved profile/data/github.json for ${user.login}: ${calendar.length} days, ${langs.size} languages.`);
} catch (err) {
  console.error(String(err.message || err));
  process.exit(1);
}
