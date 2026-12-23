"use client";

import { useState } from "react";
import type { SeasonStandingsRow, WeeklyMatchupRow, WeeklyScorePoint } from "@/lib/queries";
import { buildBracket, type BracketGame, type BracketRound } from "@/lib/playoffBracket";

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

export function CurrentSeasonPlayoffBracket({
  standings,
  weeklyMatchups,
  weeklyScores,
}: {
  standings: SeasonStandingsRow[];
  weeklyMatchups: WeeklyMatchupRow[];
  weeklyScores: WeeklyScorePoint[];
}) {
  const [selectedBracket, setSelectedBracket] = useState<"Championship" | "Consolation">("Championship");
  const ordered = [...standings].sort((a, b) => a.finalRank - b.finalRank);
  const bracket = buildBracket(ordered, weeklyMatchups, weeklyScores, selectedBracket);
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
