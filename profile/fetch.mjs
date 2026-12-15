// Lit les données publiques du profil et les enregistre dans profile/data/github.json
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('Pas de GITHUB_TOKEN : données non mises à jour.');
  process.exit(0);
}
const { username: login } = JSON.parse(await readFile(new URL('./config.json', import.meta.url)));

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': login },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  return json.data;
}

const { user } = await gql(`query($login:String!){ user(login:$login){
  followers{totalCount} pullRequests{totalCount} issues{totalCount}
  contributionsCollection{ contributionYears contributionCalendar{ weeks{ contributionDays{ date contributionCount contributionLevel } } } }
}}`, { login });
if (!user) throw new Error(`Utilisateur introuvable : ${login}`);

let commits = 0;
for (const year of user.contributionsCollection.contributionYears) {
  const d = await gql(`query($login:String!,$from:DateTime!,$to:DateTime!){ user(login:$login){
    contributionsCollection(from:$from,to:$to){ totalCommitContributions } }}`,
    { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });
  commits += d.user.contributionsCollection.totalCommitContributions;
}

let stars = 0, repos = 0, after = null;
const languages = {};
do {
  const d = await gql(`query($login:String!,$after:String){ user(login:$login){
    repositories(first:100,after:$after,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){
      totalCount pageInfo{hasNextPage endCursor}
      nodes{ name stargazerCount languages(first:20){ edges{ size node{name} } } } } }}`, { login, after });
  const r = d.user.repositories;
  repos = r.totalCount;
  for (const n of r.nodes) {
    stars += n.stargazerCount;
    if (n.name === login) continue; // le script du profil ne compte pas dans les langages
    for (const e of n.languages.edges) languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;
  }
  after = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (after);

const levels = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
  .map((d) => ({ date: d.date, count: d.contributionCount, level: levels[d.contributionLevel] }));

await mkdir(new URL('./data/', import.meta.url), { recursive: true });
await writeFile(new URL('./data/github.json', import.meta.url), JSON.stringify({
  fetchedAt: new Date().toISOString().slice(0, 10), commits, stars, repos, languages, days,
  prs: user.pullRequests.totalCount, issues: user.issues.totalCount, followers: user.followers.totalCount,
}));
console.log(`OK : ${commits} commits, ${repos} dépôts, ${days.length} jours.`);
