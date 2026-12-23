import type { BracketResult } from "./playoffBracket";
import type { SeasonRecapPlayerPoint, SeasonStandingsRow, WeeklyMatchupRow, WeeklyScorePoint } from "./queries";

type ProjectionTotal = {
  player: string;
  position: string | null;
  starts: number;
  actual: number;
  projected: number;
  difference: number;
};

export type SeasonRecap = {
  result: BracketResult;
  standings: SeasonStandingsRow;
  startedThreeAndZero: boolean;
  bestWeek: WeeklyScorePoint | null;
  bestPlayerWeek: SeasonRecapPlayerPoint | null;
  aboveProjection: ProjectionTotal[];
  belowProjection: ProjectionTotal[];
};

export function buildSeasonRecap(
  result: BracketResult,
  standings: SeasonStandingsRow,
  weeklyMatchups: WeeklyMatchupRow[],
  weeklyScores: WeeklyScorePoint[],
  playerPoints: SeasonRecapPlayerPoint[]
): SeasonRecap {
  const owner = result.team.owner;
  const opening = weeklyMatchups.filter((game) => game.owner === owner && game.week >= 1 && game.week <= 3);
  const scores = weeklyScores.filter((score) => score.owner === owner && score.week <= result.week);
  const players = playerPoints.filter((player) => player.owner === owner && player.week <= result.week);
  const totals = new Map<string, ProjectionTotal>();
  for (const player of players) {
    if (player.projected === null) continue;
    const total = totals.get(player.player) ?? {
      player: player.player, position: player.position, starts: 0, actual: 0, projected: 0, difference: 0,
    };
    total.starts += 1;
    total.actual += player.actual;
    total.projected += player.projected;
    total.difference = total.actual - total.projected;
    totals.set(player.player, total);
  }
  const qualified = [...totals.values()].filter((total) => total.starts >= 3);
  return {
    result,
    standings,
    startedThreeAndZero: new Set(opening.filter((game) => game.points > game.opponentPoints).map((game) => game.week)).size === 3,
    bestWeek: scores.reduce<WeeklyScorePoint | null>((best, score) => !best || score.points > best.points ? score : best, null),
    bestPlayerWeek: players.reduce<SeasonRecapPlayerPoint | null>((best, player) => !best || player.actual > best.actual ? player : best, null),
    aboveProjection: qualified.filter((total) => total.difference > 0).sort((a, b) => b.difference - a.difference).slice(0, 2),
    belowProjection: qualified.filter((total) => total.difference < 0).sort((a, b) => a.difference - b.difference).slice(0, 2),
  };
}
