import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getSeasonSummary,
  getSeasonStandings,
  getSeasonWeeklyScores,
  getSeasonWeeklyMatchups,
  getSeasonWeeklyProjections,
  getCurrentSeasonPreviewData,
} from "@/lib/queries";
import { buildSeasonStory } from "@/lib/seasonStory";
import { WeeklyScoresChart } from "@/components/WeeklyScoresChart";
import { LeagueStory } from "@/components/LeagueStory";
import { CurrentSeasonPreviewCharts } from "@/components/CurrentSeasonPreviewCharts";
import { LivePlayoffBracketButton } from "@/components/LivePlayoffBracketButton";

export default async function SeasonPage({ params }: PageProps<"/seasons/[year]">) {
  const { year } = await params;
  const season = Number(year);
  if (!Number.isInteger(season)) notFound();

  const [summary, standings, weeklyScores, weeklyMatchups, weeklyProjections, currentSeasonCharts] = await Promise.all([
    getSeasonSummary(season),
    getSeasonStandings(season),
    getSeasonWeeklyScores(season),
    getSeasonWeeklyMatchups(season),
    getSeasonWeeklyProjections(season),
    season === 2026 ? getCurrentSeasonPreviewData(season) : Promise.resolve(null),
  ]);

  if (standings.length === 0) notFound();

  const story = buildSeasonStory(season, weeklyMatchups, standings, weeklyProjections);
  const currentSeasonStandings = season === 2026
    ? [...standings]
      .sort((a, b) => b.wins - a.wins || b.pointsFor - a.pointsFor || a.owner.localeCompare(b.owner))
      .map((row, index) => ({ ...row, finalRank: index + 1 }))
    : standings;

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <div>
        <Link href="/seasons" className="text-sm" style={{ color: "var(--primary)" }}>
          ← All seasons
        </Link>
        <h1 className="text-3xl font-bold mt-2" style={{ color: "var(--foreground)" }}>
          {season} Season
        </h1>
        {season === 2026 && <LivePlayoffBracketButton className="mt-3" />}
      </div>

      <LeagueStory story={story} />

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <SummaryCard label="Champion" value={summary.champion ?? "—"} icon="🏆" />
        <SummaryCard label="Runner Up" value={summary.runnerUp ?? "—"} icon="🥈" />
        <SummaryCard
          label="Highest Scoring"
          value={summary.highestScoringTeam?.owner ?? "—"}
          sub={summary.highestScoringTeam ? summary.highestScoringTeam.points.toLocaleString(undefined, { maximumFractionDigits: 0 }) : undefined}
          icon="📈"
        />
        <SummaryCard
          label="Best Record"
          value={summary.bestRecord?.owner ?? "—"}
          sub={summary.bestRecord ? `${summary.bestRecord.wins}-${summary.bestRecord.losses}${summary.bestRecord.ties ? `-${summary.bestRecord.ties}` : ""}` : undefined}
          icon="🔥"
        />
      </section>

      <section
        className="rounded-lg border overflow-x-auto"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-semibold p-4 pb-0" style={{ color: "var(--foreground)" }}>
          {season === 2026 ? "Regular-season standings · through Week 14" : "Final Standings"}
        </h3>
        <table className="w-full text-sm mt-2" style={{ fontVariantNumeric: "tabular-nums" }}>
          <thead>
            <tr style={{ color: "var(--text-muted)" }} className="text-left uppercase text-xs tracking-wide">
              <th className="py-2 px-4">{season === 2026 ? "Seed" : "#"}</th>
              <th className="py-2 px-4">Team</th>
              <th className="py-2 px-4">Owner</th>
              <th className="py-2 px-4">Record</th>
              <th className="py-2 px-4">PF</th>
              <th className="py-2 px-4">PA</th>
              <th className="py-2 px-4">{season === 2026 ? "Bracket" : "Playoffs"}</th>
            </tr>
          </thead>
          <tbody>
            {currentSeasonStandings.map((row) => (
              <tr key={row.owner} style={{ borderTop: "1px solid var(--gridline)" }}>
                <td className="py-2 px-4" style={{ color: "var(--text-muted)" }}>
                  {row.finalRank}
                </td>
                <td className="py-2 px-4 font-medium" style={{ color: "var(--foreground)" }}>
                  {row.teamName}{season === 2026 && row.finalRank <= 6 ? " *" : ""} {row.champion && "🏆"}
                </td>
                <td className="py-2 px-4" style={{ color: "var(--text-secondary)" }}>
                  {row.owner}
                </td>
                <td className="py-2 px-4" style={{ color: "var(--text-secondary)" }}>
                  {row.wins}-{row.losses}
                  {row.ties ? `-${row.ties}` : ""}
                </td>
                <td className="py-2 px-4" style={{ color: "var(--text-secondary)" }}>
                  {row.pointsFor.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </td>
                <td className="py-2 px-4" style={{ color: "var(--text-secondary)" }}>
                  {row.pointsAgainst.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </td>
                <td className="py-2 px-4" style={{ color: "var(--text-secondary)" }}>
                  {season === 2026
                    ? row.finalRank <= 6 ? "Championship" : "Consolation"
                    : row.madePlayoffs ? "✓" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {season === 2026 && (
          <p className="px-4 pb-4 text-xs" style={{ color: "var(--text-muted)" }}>
            * Clinched a top-six seed in the championship bracket. Seeds 7–12 enter the consolation bracket.
          </p>
        )}
      </section>

      <WeeklyScoresChart scores={weeklyScores} projections={weeklyProjections} />
      {season === 2026 && currentSeasonCharts && (
        <>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            The visuals below have been added to the current season only.
          </p>
          <CurrentSeasonPreviewCharts {...currentSeasonCharts} />
        </>
      )}
    </main>
  );
}

function SummaryCard({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon: string }) {
  return (
    <div
      className="rounded-lg border p-4 flex flex-col gap-1"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      <span className="text-xs uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
        {icon} {label}
      </span>
      <span className="text-lg font-bold" style={{ color: "var(--foreground)" }}>
        {value}
      </span>
      {sub && (
        <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
          {sub}
        </span>
      )}
    </div>
  );
}
