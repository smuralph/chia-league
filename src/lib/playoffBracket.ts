import type { SeasonStandingsRow, WeeklyMatchupRow, WeeklyScorePoint } from "./queries";

type BracketTeam = Pick<SeasonStandingsRow, "finalRank" | "teamName" | "owner">;
type BracketSlot = { team: BracketTeam | null; label: string; points?: number };
export type BracketGame = { left: BracketSlot; right: BracketSlot; week: number };
export type BracketRound = { title: string; games: BracketGame[]; positions: number[] };
type Bracket = { title: "Championship" | "Consolation"; rounds: BracketRound[] };
export type BracketResult = {
  team: BracketTeam;
  opponent: BracketTeam;
  points: number;
  opponentPoints: number;
  week: number;
  round: "opening round" | "semifinal" | "final";
  finish: "eliminated" | "winner" | "runner-up";
  bracket: Bracket["title"];
};

function slot(team: BracketTeam): BracketSlot {
  return { team, label: `#${team.finalRank}` };
}

function pending(label: string): BracketSlot {
  return { team: null, label };
}

function gameWinner(game: BracketGame, label: string): BracketSlot {
  const { left, right } = game;
  if (!left.team || !right.team || left.points === undefined || right.points === undefined ||
      !Number.isFinite(left.points) || !Number.isFinite(right.points) || left.points === right.points) {
    return pending(label);
  }
  return slot(left.points > right.points ? left.team : right.team);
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
  const recordedSemifinals = getRecordedGames(16, cohort, weeklyMatchups);
  const projectedSemifinals = [
    { left: slot(topSeed), right: gameWinner(openingGames[0], "Winner of opening game 1"), week: 16 },
    { left: slot(secondSeed), right: gameWinner(openingGames[1], "Winner of opening game 2"), week: 16 },
  ];
  const matchedSemifinals = [topSeed, secondSeed].map((seed) =>
    recordedSemifinals.find((game) => game.left.team?.owner === seed.owner || game.right.team?.owner === seed.owner)
  );
  const semifinalGames = matchedSemifinals.map((recorded, index) => {
    if (recorded) return recorded;
    const projected = projectedSemifinals[index];
    const other = matchedSemifinals[1 - index];
    if (projected.right.team && other &&
        [other.left.team?.owner, other.right.team?.owner].includes(projected.right.team.owner)) {
      return { ...projected, right: pending(`Winner of opening game ${index + 1}`) };
    }
    return projected;
  });
  const finalParticipants = semifinalGames.map((game, index) => gameWinner(game, `Winner of semifinal ${index + 1}`));
  const recordedFinal = getRecordedGames(17, cohort, weeklyMatchups);
  const finalGame = recordedFinal.find((game) =>
    finalParticipants.every((participant) => participant.team &&
      [game.left.team?.owner, game.right.team?.owner].includes(participant.team.owner))
  ) ?? { left: finalParticipants[0], right: finalParticipants[1], week: 17 };

  return {
    title: selectedBracket,
    rounds: [
      { title: "Week 15 · Opening round", games: [byeGame(topSeed), ...openingGames, byeGame(secondSeed)], positions: [1, 3, 5, 7] },
      { title: "Week 16 · Semifinals", games: semifinalGames, positions: [2, 6] },
      { title: `Week 17 · ${selectedBracket}`, games: [finalGame], positions: [4] },
    ],
  };
}

export function getBracketResults(bracket: Bracket): BracketResult[] {
  return bracket.rounds.flatMap((round, roundIndex) =>
    round.games.flatMap((game) => {
      const { left, right } = game;
      if (!left.team || !right.team || left.points === undefined || right.points === undefined ||
          !Number.isFinite(left.points) || !Number.isFinite(right.points) || left.points === right.points) {
        return [];
      }

      const candidates = roundIndex === 2 ? [left, right] : [left.points < right.points ? left : right];
      return candidates.flatMap((entry) => {
        const opponent = entry === left ? right : left;
        if (!entry.team || !opponent.team || entry.points === undefined || opponent.points === undefined) return [];
        const appearsLater = bracket.rounds.slice(roundIndex + 1).some((later) =>
          later.games.some((laterGame) => laterGame.left.team?.owner === entry.team!.owner || laterGame.right.team?.owner === entry.team!.owner)
        );
        if (appearsLater) return [];

        return [{
          team: entry.team,
          opponent: opponent.team,
          points: entry.points,
          opponentPoints: opponent.points,
          week: game.week,
          round: (["opening round", "semifinal", "final"] as const)[roundIndex],
          finish: roundIndex === 2 ? (entry.points > opponent.points ? "winner" : "runner-up") : "eliminated",
          bracket: bracket.title,
        } satisfies BracketResult];
      });
    })
  );
}
