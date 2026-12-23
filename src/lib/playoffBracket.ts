import type { SeasonStandingsRow, WeeklyMatchupRow, WeeklyScorePoint } from "./queries";

type BracketTeam = Pick<SeasonStandingsRow, "finalRank" | "teamName" | "owner">;
type BracketSlot = { team: BracketTeam | null; label: string; points?: number };
export type BracketGame = { left: BracketSlot; right: BracketSlot; week: number };
export type BracketRound = { title: string; games: BracketGame[]; positions: number[] };
type Bracket = { title: "Championship" | "Consolation"; rounds: BracketRound[] };

function slot(team: BracketTeam): BracketSlot {
  return { team, label: `#${team.finalRank}` };
}

function pending(label: string): BracketSlot {
  return { team: null, label };
}

function getRecordedGames(week: number, teams: BracketTeam[], matchups: WeeklyMatchupRow[]): BracketGame[] {
  const teamsByOwner = new Map(teams.map((team) => [team.owner, team]));
  const seen = new Set<string>();

  return matchups.flatMap((matchup) => {
    const leftTeam = teamsByOwner.get(matchup.owner);
    const rightTeam = teamsByOwner.get(matchup.opponentOwner);
    if (matchup.week !== week || !leftTeam || !rightTeam) return [];

    const key = [matchup.owner, matchup.opponentOwner].sort().join("|");
    if (seen.has(key)) return [];
    seen.add(key);

    return [{
      left: { ...slot(leftTeam), points: matchup.points },
      right: { ...slot(rightTeam), points: matchup.opponentPoints },
      week,
    }];
  });
}

export function buildBracket(
  teams: BracketTeam[],
  weeklyMatchups: WeeklyMatchupRow[],
  weeklyScores: WeeklyScorePoint[],
  selectedBracket: "Championship" | "Consolation"
): Bracket | null {
  const cohortStart = selectedBracket === "Championship" ? 0 : 6;
  const cohort = teams.slice(cohortStart, cohortStart + 6);
  if (cohort.length < 6) return null;

  const [topSeed, secondSeed, thirdSeed, fourthSeed, fifthSeed, sixthSeed] = cohort;
  const byeTitle = `${selectedBracket} first-round bye`;
  const byeGame = (team: BracketTeam): BracketGame => {
    const score = weeklyScores.find((row) => row.week === 15 && row.owner === team.owner);
    return { left: { ...slot(team), points: score?.points }, right: pending(byeTitle), week: 15 };
  };
  const recordedOpening = getRecordedGames(15, cohort, weeklyMatchups);
  const openingGame = (first: BracketTeam, second: BracketTeam): BracketGame =>
    recordedOpening.find((game) =>
      [game.left.team?.owner, game.right.team?.owner].includes(first.owner) &&
      [game.left.team?.owner, game.right.team?.owner].includes(second.owner)
    ) ?? { left: slot(first), right: slot(second), week: 15 };
  const openingGames = [
    openingGame(fourthSeed, fifthSeed),
    openingGame(thirdSeed, sixthSeed),
  ];
  const recordedSemifinals = getRecordedGames(16, cohort, weeklyMatchups)
    .sort((a, b) => Math.min(a.left.team!.finalRank, a.right.team!.finalRank) - Math.min(b.left.team!.finalRank, b.right.team!.finalRank));
  const semifinalGames = recordedSemifinals.length === 2
    ? recordedSemifinals
    : [
      { left: slot(topSeed), right: pending("Winner of opening game 1"), week: 16 },
      { left: slot(secondSeed), right: pending("Winner of opening game 2"), week: 16 },
    ];
  const recordedFinal = getRecordedGames(17, cohort, weeklyMatchups);
  const finalGame = recordedFinal.length === 1
    ? recordedFinal[0]
    : {
      left: pending("Winner of semifinal 1"),
      right: pending("Winner of semifinal 2"),
      week: 17,
    };

  return {
    title: selectedBracket,
    rounds: [
      { title: "Week 15 · Opening round", games: [byeGame(topSeed), ...openingGames, byeGame(secondSeed)], positions: [1, 3, 5, 7] },
      { title: "Week 16 · Semifinals", games: semifinalGames, positions: [2, 6] },
      { title: `Week 17 · ${selectedBracket}`, games: [finalGame], positions: [4] },
    ],
  };
}
