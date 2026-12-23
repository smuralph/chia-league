import Link from "next/link";
import { notFound } from "next/navigation";
import { CurrentSeasonPlayoffBracket } from "@/components/CurrentSeasonPlayoffBracket";
import { getSeasonRecapPlayerPoints } from "@/lib/queries";
import { getCurrentSeasonPlayoffData } from "@/lib/currentSeasonPlayoffData";
import { buildSeasonRecap } from "@/lib/seasonRecap";

export const dynamic = "force-dynamic";

export default async function PlayoffsPage() {
  const [{ standings, weeklyMatchups, weeklyScores, results }, playerPoints] = await Promise.all([
    getCurrentSeasonPlayoffData(),
    getSeasonRecapPlayerPoints(2026),
  ]);
  if (standings.length < 12) notFound();

  const recaps = results.map((result) => {
    const standing = standings.find((row) => row.owner === result.team.owner);
    if (!standing) throw new Error(`Missing standings for ${result.team.owner}`);
    return buildSeasonRecap(result, standing, weeklyMatchups, weeklyScores, playerPoints);
  });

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

      <CurrentSeasonPlayoffBracket standings={standings} weeklyMatchups={weeklyMatchups} weeklyScores={weeklyScores} recaps={recaps} />
    </main>
  );
}
