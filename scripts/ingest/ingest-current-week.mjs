import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./db.mjs";
import { validateMatchups } from "./validate-current-week.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, "..", "..");
const CURRENT_SEASON_DIR = path.join(REPO_ROOT, "scripts", "current-season");
const OWNER_ALIASES = new Map([["marcodeleon", "Marco De Leon"]]);

function canonicalOwnerName(name) {
  const normalized = String(name).trim().replace(/\s+/g, " ");
  const aliasKey = normalized.toLowerCase().replace(/[^a-z0-9]/g, "");
  return OWNER_ALIASES.get(aliasKey) || normalized;
}

function loadConfig() {
  return JSON.parse(fs.readFileSync(path.join(CURRENT_SEASON_DIR, "config.json"), "utf8"));
}

function resolveWeek(config) {
  const override = process.argv.find((argument) => argument.startsWith("--week="));
  const week = override ? Number(override.slice("--week=".length)) : Number(config.currentWeek);
  if (!Number.isInteger(week) || week < 1 || week > 18) {
    throw new Error(`Invalid week: ${override ?? config.currentWeek}`);
  }
  return week;
}

function toNumber(value) {
  if (value === undefined || value === null || value === "" || value === "-") return null;
  const number = Number(value);
  return Number.isNaN(number) ? null : number;
}

function extractOpponentTeamName(payload) {
  if (payload.summary?.detectedOpponentTeamName) return payload.summary.detectedOpponentTeamName;
  const match = (payload.rawHtmlSnippet || "").match(/Week\s+\d+\s+vs\s+(.+?)\s+•/i);
  return match ? match[1].trim() : null;
}

function extractTeamProjection(payload, week) {
  const summaryProjection = toNumber(payload.summary?.detectedProjectedScore);
  if (summaryProjection !== null) return summaryProjection;

  const normalizedText = (payload.rawHtmlSnippet || "").replace(/\s+/g, " ").replace(/\u00a0/g, " ");
  const match = normalizedText.match(
    new RegExp(`Week\\s+${week}\\s+vs\\s+.+?\\s+•\\s+\\d+(?:st|nd|rd|th)\\s+\\d+(?:\\.\\d+)?\\s+(\\d+(?:\\.\\d+)?)\\s+vs\\s+\\d+(?:\\.\\d+)?\\s+\\d+(?:\\.\\d+)?`, "i")
  );
  return match ? toNumber(match[1]) : null;
}

function extractPlayerRows(payload) {
  return (payload.roster || []).flatMap((table) => table.rows.map((row) => {
    const position = row.Pos || null;
    const fanPoints = row["Fantasy - Fan Pts"] ?? row["Fan Pts"];
    const projectedPoints = row["Fantasy - Proj Pts"] ?? row["Proj Pts"];
    const stats = { ...row };
    delete stats.Pos;
    delete stats.Bye;
    delete stats["Fantasy - Fan Pts"];
    delete stats["Fantasy - Proj Pts"];
    delete stats["Fan Pts"];
    delete stats["Proj Pts"];
    delete stats[table.sectionLabel];

    return {
      positionGroup: table.sectionLabel,
      pos: position,
      playerName: row[table.sectionLabel] || null,
      isBench: position === "BN" || position === "IR",
      bye: toNumber(row.Bye),
      fanPoints: toNumber(fanPoints),
      projectedPoints: toNumber(projectedPoints),
      stats,
    };
  }));
}

async function upsertOwner(client, name) {
  const canonicalName = canonicalOwnerName(name);
  const result = await client.query(
    `INSERT INTO owners (name) VALUES ($1)
     ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [canonicalName]
  );
  return result.rows[0].id;
}

async function main() {
  const config = loadConfig();
  const season = Number(config.season);
  const week = resolveWeek(config);
  const outputDir = path.join(CURRENT_SEASON_DIR, "output", String(season), `week-${week}`);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("ALTER TABLE weekly_matchups ADD COLUMN IF NOT EXISTS projected_points NUMERIC");
    const teams = [];
    for (const configuredTeam of config.teams) {
      const filePath = path.join(outputDir, `team-${configuredTeam.teamId}.json`);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Missing scrape output: ${filePath}`);
      }

      const payload = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (Number(payload.season) !== season || Number(payload.week) !== week ||
          String(payload.teamId) !== String(configuredTeam.teamId) ||
          String(payload.leagueId) !== String(config.leagueId)) {
        throw new Error(`Scrape output identity mismatch for team ${configuredTeam.teamId}.`);
      }
      if (payload.status !== "stats_available" || !payload.roster?.length) {
        throw new Error(`Team ${configuredTeam.teamId} does not have usable roster data.`);
      }

      const ownerId = await upsertOwner(client, configuredTeam.owner);
      const teamName = payload.teamName || configuredTeam.teamName;
      const pointsScored = toNumber(payload.summary?.detectedScore);
      const projectedPoints = extractTeamProjection(payload, week);
      const opponentTeamName = extractOpponentTeamName(payload);
      const isBye = payload.summary?.isBye === true;
      if (pointsScored === null || !Number.isFinite(pointsScored)) {
        throw new Error(`Missing or invalid score for team ${configuredTeam.teamId}.`);
      }
      if (!isBye && !opponentTeamName) {
        throw new Error(`Missing opponent for team ${configuredTeam.teamId}; refusing to assume a bye.`);
      }

      await client.query(
        `INSERT INTO teams_by_season (season, owner_id, team_name, draft_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (season, owner_id) DO UPDATE SET
           team_name = EXCLUDED.team_name, draft_order = EXCLUDED.draft_order`,
        [season, ownerId, teamName, configuredTeam.draftOrder]
      );
      await client.query(
        `INSERT INTO team_yahoo_ids (season, league_id, yahoo_team_id, owner_id, team_name)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (season, yahoo_team_id) DO UPDATE SET
           league_id = EXCLUDED.league_id, owner_id = EXCLUDED.owner_id, team_name = EXCLUDED.team_name`,
        [season, config.leagueId, Number(configuredTeam.teamId), ownerId, teamName]
      );

      teams.push({
        teamId: String(configuredTeam.teamId),
        ownerId,
        teamName,
        pointsScored,
        projectedPoints,
        opponentTeamName,
        isBye,
        reportedOpponentPoints: toNumber(payload.summary?.detectedOpponentScore),
        players: extractPlayerRows(payload),
      });
    }

    validateMatchups(teams, season, week);
    for (const team of teams) {
      const opponent = teams.find((candidate) => candidate.teamName === team.opponentTeamName);
      await client.query(
        `INSERT INTO weekly_matchups
          (season, week, owner_id, team_name, points_scored, projected_points,
           opponent_owner_id, opponent_team_name, opponent_points)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (season, week, owner_id) DO UPDATE SET
           team_name = EXCLUDED.team_name, points_scored = EXCLUDED.points_scored,
           projected_points = EXCLUDED.projected_points,
           opponent_owner_id = EXCLUDED.opponent_owner_id,
           opponent_team_name = EXCLUDED.opponent_team_name,
           opponent_points = EXCLUDED.opponent_points`,
        [
          season,
          week,
          team.ownerId,
          team.teamName,
          team.pointsScored,
          team.projectedPoints,
          opponent?.ownerId ?? null,
          team.opponentTeamName,
          opponent?.pointsScored ?? null,
        ]
      );

      await client.query(
        "DELETE FROM player_weekly_stats WHERE season = $1 AND week = $2 AND owner_id = $3",
        [season, week, team.ownerId]
      );
      for (const player of team.players) {
        await client.query(
          `INSERT INTO player_weekly_stats
            (season, week, owner_id, position_group, pos, player_name,
             is_bench, bye, fan_pts, proj_pts, stats)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            season,
            week,
            team.ownerId,
            player.positionGroup,
            player.pos,
            player.playerName,
            player.isBench,
            player.bye,
            player.fanPoints,
            player.projectedPoints,
            JSON.stringify(player.stats),
          ]
        );
      }
    }

    await client.query("COMMIT");
    console.log(`Ingested ${teams.length} teams and ${teams.reduce((total, team) => total + team.players.length, 0)} player rows for ${season} week ${week}.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Current-week ingestion failed:", error);
  process.exit(1);
});
