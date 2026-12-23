// verify-week.mjs - post-ingestion checks for a season week.
// Usage: node scripts/ingest/verify-week.mjs 6
import { pool } from "./db.mjs";

const season = 2026;
const week = Number(process.argv[2]);
if (!Number.isInteger(week) || week < 1 || week > 18) {
  console.error("Usage: node scripts/ingest/verify-week.mjs <week 1-18>");
  process.exit(1);
}

const perWeek = await pool.query(
  "SELECT week, COUNT(*) AS matchups FROM weekly_matchups WHERE season = $1 GROUP BY week ORDER BY week",
  [season]
);
console.log("Matchups per week:", perWeek.rows.map((r) => `w${r.week}=${r.matchups}`).join(" "));

const players = await pool.query(
  "SELECT COUNT(*)::int AS rows FROM player_weekly_stats WHERE season = $1 AND week = $2",
  [season, week]
);
console.log(`Week ${week} player rows: ${players.rows[0].rows}`);

const recon = await pool.query(
  `SELECT w.team_name, w.points_scored, w.opponent_team_name, w.opponent_points,
          o.points_scored AS opponent_confirms,
          w.opponent_points = o.points_scored
            AND o.opponent_owner_id = w.owner_id
            AND o.opponent_points = w.points_scored AS pair_reconciles
   FROM weekly_matchups w
   JOIN weekly_matchups o
     ON o.season = w.season AND o.week = w.week AND o.owner_id = w.opponent_owner_id
   WHERE w.season = $1 AND w.week = $2
   ORDER BY w.points_scored DESC`,
  [season, week]
);
console.table(recon.rows);
const bad = recon.rows.filter((r) => !r.pair_reconciles).length;
const counts = await pool.query(
  `SELECT COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE opponent_owner_id IS NULL AND opponent_points IS NULL
            AND points_scored IS NOT NULL)::int AS byes,
          COUNT(*) FILTER (WHERE points_scored IS NULL OR
            (opponent_owner_id IS NULL) <> (opponent_points IS NULL))::int AS invalid
   FROM weekly_matchups WHERE season = $1 AND week = $2`,
  [season, week]
);
const expectedByes = week === 15 ? 4 : 0;
const { total, byes, invalid } = counts.rows[0];
const expectedPaired = 12 - expectedByes;

if (total !== 12 || byes !== expectedByes || invalid > 0 || recon.rows.length !== expectedPaired || bad > 0 || players.rows[0].rows === 0) {
  console.error(`Week ${week} verification FAILED: ${total}/12 teams, ${byes}/${expectedByes} byes, ${recon.rows.length}/${expectedPaired} paired rows, ${bad} unreconciled rows, ${invalid} invalid rows.`);
  await pool.end();
  process.exit(1);
}

console.log(`Week ${week} verified: 12 teams, ${expectedPaired / 2} reconciled pairs, ${byes} byes.`);
await pool.end();
