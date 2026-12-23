"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { SeasonStandingsRow, WeeklyMatchupRow, WeeklyScorePoint } from "@/lib/queries";
import { buildBracket, type BracketGame, type BracketRound } from "@/lib/playoffBracket";
import { slugifyOwner } from "@/lib/avatars";
import type { SeasonRecap } from "@/lib/seasonRecap";
import { SeasonRecapContent } from "@/components/SeasonRecapContent";

type OpenRecap = { recap: SeasonRecap; top: number; left: number; width: number };

function MatchupCard({ game, recaps, onOpenRecap }: {
  game: BracketGame;
  recaps: SeasonRecap[];
  onOpenRecap: (recap: SeasonRecap, button: HTMLButtonElement) => void;
}) {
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
            <div className="flex items-center gap-1">
              <span className="min-w-0 truncate text-xs font-medium leading-4" style={{ color: "var(--foreground)" }}>
                {entry.team?.teamName ?? entry.label}
              </span>
              {recaps.filter((recap) => recap.result.team.owner === entry.team?.owner && recap.result.week === game.week).map((recap) => (
                <button
                  key={recap.result.team.owner}
                  type="button"
                  aria-label={`View season recap for ${recap.result.team.teamName}`}
                  title="View season recap"
                  className="shrink-0 rounded focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ color: "var(--primary)" }}
                  onClick={(event) => onOpenRecap(recap, event.currentTarget)}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v5M12 7.5v.5" />
                  </svg>
                </button>
              ))}
            </div>
            {entry.team && (
              <Link
                href={`/managers/${slugifyOwner(entry.team.owner)}`}
                title="To Manager page"
                className="block truncate text-[10px] leading-3 hover:underline focus-visible:underline"
                style={{ color: "var(--text-muted)" }}
              >
                {entry.team.owner}
              </Link>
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

function RoundColumn({ round, recaps, onOpenRecap }: {
  round: BracketRound;
  recaps: SeasonRecap[];
  onOpenRecap: (recap: SeasonRecap, button: HTMLButtonElement) => void;
}) {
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
            <MatchupCard game={game} recaps={recaps} onOpenRecap={onOpenRecap} />
          </div>
        ))}
      </div>
    </div>
  );
}

function RecapPopover({ open, onClose }: { open: OpenRecap; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          dialog.current?.close();
        }
      }}
      aria-labelledby="season-recap-title"
      className="max-h-[min(560px,calc(100vh-24px))] overflow-auto rounded-lg border p-5 shadow-xl"
      style={{ position: "fixed", margin: 0, top: open.top, left: open.left, width: open.width, maxWidth: "calc(100vw - 24px)", background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
    >
      <SeasonRecapContent recap={open.recap} titleId="season-recap-title" action={
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close season recap" className="rounded px-2 py-1 text-xl leading-none focus-visible:outline-2">×</button>
      } />
    </dialog>
  );
}

export function CurrentSeasonPlayoffBracket({
  standings,
  weeklyMatchups,
  weeklyScores,
  recaps,
}: {
  standings: SeasonStandingsRow[];
  weeklyMatchups: WeeklyMatchupRow[];
  weeklyScores: WeeklyScorePoint[];
  recaps: SeasonRecap[];
}) {
  const [selectedBracket, setSelectedBracket] = useState<"Championship" | "Consolation">("Championship");
  const [openRecap, setOpenRecap] = useState<OpenRecap | null>(null);
  const ordered = [...standings].sort((a, b) => a.finalRank - b.finalRank);
  const bracket = buildBracket(ordered, weeklyMatchups, weeklyScores, selectedBracket);
  if (!bracket) return null;
  const openSeasonRecap = (recap: SeasonRecap, button: HTMLButtonElement) => {
    const rect = button.getBoundingClientRect();
    const width = Math.min(420, window.innerWidth - 24);
    const left = rect.right + 8 + width <= window.innerWidth - 12 ? rect.right + 8 : rect.left - width - 8;
    const height = Math.min(560, window.innerHeight - 24);
    setOpenRecap({ recap, width, left: Math.max(12, Math.min(left, window.innerWidth - width - 12)), top: Math.max(12, Math.min(rect.top, window.innerHeight - height - 12)) });
  };

  return (
    <section className="rounded-lg border p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold" style={{ color: "var(--foreground)" }}>{bracket.title} Bracket</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
            The top two seeds in each bracket receive first-round byes. Select the info icon beside an eliminated team for its season recap.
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
          {bracket.rounds.map((round) => <RoundColumn key={round.title} round={round} recaps={recaps} onOpenRecap={openSeasonRecap} />)}
        </div>
      </div>
      {openRecap && <RecapPopover open={openRecap} onClose={() => setOpenRecap(null)} />}
    </section>
  );
}
