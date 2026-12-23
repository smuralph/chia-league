import Link from "next/link";
import { notFound } from "next/navigation";
import { CurrentSeasonPlayoffBracket } from "@/components/CurrentSeasonPlayoffBracket";
import { getSeasonStandings, getSeasonWeeklyMatchups, getSeasonWeeklyScores } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function PlayoffsPage() {
  const [standings, weeklyMatchups, weeklyScores] = await Promise.all([
    getSeasonStandings(2026),
    getSeasonWeeklyMatchups(2026),
    getSeasonWeeklyScores(2026),
  ]);
  if (standings.length < 12) notFound();

  const currentStandings = [...standings]
    .sort((a, b) => b.wins - a.wins || b.pointsFor - a.pointsFor || a.owner.localeCompare(b.owner))
    .map((row, index) => ({ ...row, finalRank: index + 1 }));

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-6">
      <div>
        <Link href="/seasons/2026" className="text-sm" style={{ color: "var(--primary)" }}>
          ← Live 2026 Season
        </Link>
        <h1 className="mt-2 text-3xl font-bold" style={{ color: "var(--foreground)" }}>
          Live Playoff Bracket
        </h1>
        <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
          2026 · Seeded from the Week 14 standings
        </p>
      </div>

      <CurrentSeasonPlayoffBracket standings={currentStandings} weeklyMatchups={weeklyMatchups} weeklyScores={weeklyScores} />
    </main>
  );
}
