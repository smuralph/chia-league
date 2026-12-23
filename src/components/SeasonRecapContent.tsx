import type { ReactNode } from "react";
import type { SeasonRecap } from "@/lib/seasonRecap";

export function SeasonRecapContent({ recap, titleId, action }: { recap: SeasonRecap; titleId?: string; action?: ReactNode }) {
  const { result, standings, bestWeek, bestPlayerWeek } = recap;
  const points = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const resultLabel = result.finish === "eliminated"
    ? `Eliminated in the ${result.round} by ${result.opponent.teamName}`
    : result.finish === "winner"
      ? `${result.bracket} winner, defeating ${result.opponent.teamName}`
      : `${result.bracket} runner-up, losing to ${result.opponent.teamName}`;

  return (
    <>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-lg font-bold">{result.team.teamName}</h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>2026 Season Recap · {result.team.owner}</p>
        </div>
        {action}
      </div>
      <div className="space-y-3 text-sm">
        <p><strong>Regular season:</strong> {standings.wins}–{standings.losses}{standings.ties > 0 ? `–${standings.ties}` : ""} · <strong>Playoff seed:</strong> #{standings.finalRank}<br />
          <strong>Points scored:</strong> {standings.pointsFor.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
        </p>
        <p>
          {recap.startedThreeAndZero && "Started the season 3–0. "}
          {bestWeek && <>Best team score: <strong>{bestWeek.points.toFixed(1)} points</strong> in Week {bestWeek.week}. </>}
          {bestPlayerWeek && <>Top individual performance: <strong>{bestPlayerWeek.player} ({bestPlayerWeek.actual.toFixed(1)} points)</strong> in Week {bestPlayerWeek.week}.</>}
        </p>
        {([["Above expectations", recap.aboveProjection], ["Below expectations", recap.belowProjection]] as const).map(([title, players]) => (
          <div key={title}>
            <h3 className="font-semibold">{title}</h3>
            {players.length ? (
              <ul className="mt-1 space-y-1">
                {players.map((player) => (
                  <li key={player.player}>{player.player}{player.position === "DEF" ? " DEF" : ""}: {points(player.actual)} vs. {points(player.projected)} projected (<strong>{player.difference > 0 ? "+" : "−"}{points(Math.abs(player.difference))}</strong>)</li>
                ))}
              </ul>
            ) : <p style={{ color: "var(--text-muted)" }}>No qualifying players.</p>}
          </div>
        ))}
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Projection totals cover starts through Week {result.week} with both scores available; minimum three starts.
        </p>
        <div>
          <h3 className="font-semibold">Playoff finish</h3>
          <p>{resultLabel}, {points(result.points)}–{points(result.opponentPoints)}.</p>
        </div>
      </div>
    </>
  );
}
