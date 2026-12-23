import { buildBracket, getBracketResults } from "./playoffBracket";
import { getSeasonStandings, getSeasonWeeklyMatchups, getSeasonWeeklyScores } from "./queries";

export async function getCurrentSeasonPlayoffData() {
  const [standings, weeklyMatchups, weeklyScores] = await Promise.all([
    getSeasonStandings(2026),
    getSeasonWeeklyMatchups(2026),
    getSeasonWeeklyScores(2026),
  ]);
  const orderedStandings = [...standings]
    .sort((a, b) => b.wins - a.wins || b.pointsFor - a.pointsFor || a.owner.localeCompare(b.owner))
    .map((row, index) => ({ ...row, finalRank: index + 1 }));
  const results = (["Championship", "Consolation"] as const).flatMap((name) => {
    const bracket = buildBracket(orderedStandings, weeklyMatchups, weeklyScores, name);
    return bracket ? getBracketResults(bracket) : [];
  });
  return { standings: orderedStandings, weeklyMatchups, weeklyScores, results };
}
