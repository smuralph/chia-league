"use client";

import { useState } from "react";
import type { SeasonStandingsRow, WeeklyMatchupRow } from "@/lib/queries";

type BracketTeam = Pick<SeasonStandingsRow, "finalRank" | "teamName" | "owner">;
type BracketSlot = { team: BracketTeam | null; label: string; points?: number };
type BracketGame = { left: BracketSlot; right: BracketSlot; week: number };
type BracketRound = { title: string; games: BracketGame[]; positions: number[] };
type Bracket = { title: "Championship" | "Consolation"; rounds: BracketRound[] };

function slot(team: BracketTeam): BracketSlot {
  return { team, label: `#${team.finalRank}` };
}

function pending(label: string): BracketSlot {
  return { team: null, label };
}

function getRecordedGames(
  week: number,
  teams: BracketTeam[],
  weeklyMatchups: WeeklyMatchupRow[]
): BracketGame[] {
  const eligibleOwners = new Set(teams.map((team) => team.owner));
  const teamsByOwner = new Map(teams.map((team) => [team.owner, team]));
  const seen = new Set<string>();

  return weeklyMatchups.flatMap((matchup) => {
    if (
      matchup.week !== week ||
      !matchup.opponentOwner ||
      !eligibleOwners.has(matchup.owner) ||
      !eligibleOwners.has(matchup.opponentOwner)
    ) {
      return [];
    }

    const pair = [matchup.owner, matchup.opponentOwner].sort();
    const key = pair.join("|");
    if (seen.has(key)) return [];
    seen.add(key);

    const leftTeam = teamsByOwner.get(pair[0]);
    const rightTeam = teamsByOwner.get(pair[1]);
    if (!leftTeam || !rightTeam) return [];

    const leftPoints = matchup.owner === leftTeam.owner ? matchup.points : matchup.opponentPoints;
    const rightPoints = matchup.owner === rightTeam.owner ? matchup.points : matchup.opponentPoints;

    return [{
      left: { ...slot(leftTeam), points: leftPoints },
      right: { ...slot(rightTeam), points: rightPoints },
      week,
    }];
  });
}

function sortGamesBySeed(games: BracketGame[], direction: "ascending" | "descending") {
  return [...games].sort((a, b) => {
    const aSeed = Math.min(a.left.team!.finalRank, a.right.team!.finalRank);
    const bSeed = Math.min(b.left.team!.finalRank, b.right.team!.finalRank);
    return direction === "ascending" ? aSeed - bSeed : bSeed - aSeed;
  });
}

function MatchupCard({ game }: { game: BracketGame }) {
  return (
    <div className="flex h-32 w-full flex-col overflow-hidden rounded-md border p-2" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
      {[game.left, game.right].map((entry, index) => (
        <div
          key={`${entry.label}-${index}`}
          className={`flex min-h-0 flex-1 items-center justify-between gap-2 ${index === 0 ? "border-b" : ""}`}
          style={{ borderColor: index === 0 ? "var(--gridline)" : undefined }}
        >
          <div className="min-w-0 flex-1">
            {entry.team && (
              <div className="text-[10px] font-semibold leading-3" style={{ color: "var(--primary)" }}>{entry.label}</div>
            )}
            <div className="truncate text-xs font-medium leading-4" style={{ color: "var(--foreground)" }}>
              {entry.team?.teamName ?? entry.label}
            </div>
            {entry.team && (
              <div className="truncate text-[10px] leading-3" style={{ color: "var(--text-muted)" }}>{entry.team.owner}</div>
            )}
          </div>
          {entry.points !== undefined && (
            <span className="text-xs font-semibold tabular-nums" style={{ color: "var(--foreground)" }}>
              {entry.points.toFixed(1)}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function RoundColumn({ round }: { round: BracketRound }) {
  return (
    <div className="min-w-[250px]">
      <h3
        className="sticky top-0 z-10 mb-3 py-2 text-xs font-semibold uppercase tracking-wide"
        style={{ color: "var(--text-muted)", background: "var(--surface)" }}
      >
        {round.title}
      </h3>
      <div className="grid grid-rows-[repeat(7,128px)]">
        {round.games.map((game, index) => (
          <div key={`${game.week}-${index}`} style={{ gridRow: round.positions[index] }}>
            <MatchupCard game={game} />
          </div>
        ))}
      </div>
    </div>
  );
}

function buildBracket(
  teams: BracketTeam[],
  weeklyMatchups: WeeklyMatchupRow[],
  selectedBracket: "Championship" | "Consolation"
): Bracket | null {
  const cohortStart = selectedBracket === "Championship" ? 0 : 6;
  const cohort = teams.slice(cohortStart, cohortStart + 6);
  if (cohort.length < 6) return null;

  const [topSeed, secondSeed, thirdSeed, fourthSeed, fifthSeed, sixthSeed] = cohort;
  const byeTitle = `${selectedBracket} first-round bye`;
  const byeTop = { left: slot(topSeed), right: pending(byeTitle), week: 15 };
  const byeBottom = { left: slot(secondSeed), right: pending(byeTitle), week: 15 };
  const recordedOpening = sortGamesBySeed(getRecordedGames(15, cohort, weeklyMatchups), "descending");
  const openingGames = recordedOpening.length === 2
    ? recordedOpening
    : [
      { left: slot(fourthSeed), right: slot(fifthSeed), week: 15 },
      { left: slot(thirdSeed), right: slot(sixthSeed), week: 15 },
    ];
  const recordedSemifinals = sortGamesBySeed(getRecordedGames(16, cohort, weeklyMatchups), "ascending");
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
      {
        title: "Week 15 · Opening round",
        games: [byeTop, ...openingGames, byeBottom],
        positions: [1, 3, 5, 7],
      },
      {
        title: "Week 16 · Semifinals",
        games: semifinalGames,
        positions: [2, 6],
      },
      {
        title: `Week 17 · ${selectedBracket}`,
        games: [finalGame],
        positions: [4],
      },
    ],
  };
}

export function CurrentSeasonPlayoffBracket({
  standings,
  weeklyMatchups,
}: {
  standings: SeasonStandingsRow[];
  weeklyMatchups: WeeklyMatchupRow[];
}) {
  const [selectedBracket, setSelectedBracket] = useState<"Championship" | "Consolation">("Championship");
  const ordered = [...standings].sort((a, b) => a.finalRank - b.finalRank);
  const bracket = buildBracket(ordered, weeklyMatchups, selectedBracket);
  if (!bracket) return null;

  return (
    <section className="rounded-lg border p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold" style={{ color: "var(--foreground)" }}>{bracket.title} Bracket</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
            The top two seeds in each bracket receive first-round byes. Matchups and scores appear here as playoff weeks are ingested.
          </p>
        </div>
        <div className="flex rounded-lg border p-1" style={{ borderColor: "var(--border)" }} aria-label="Select playoff bracket">
          {(["Championship", "Consolation"] as const).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedBracket(name)}
              aria-pressed={selectedBracket === name}
              className="rounded-md px-3 py-2 text-sm font-medium transition-colors"
              style={{
                background: selectedBracket === name ? "var(--primary)" : "transparent",
                color: selectedBracket === name ? "#fff" : "var(--text-secondary)",
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="max-h-[70vh] overflow-auto pb-2">
        <div className="grid min-w-[830px] grid-cols-3 gap-5">
          {bracket.rounds.map((round) => <RoundColumn key={round.title} round={round} />)}
        </div>
      </div>
    </section>
  );
}
