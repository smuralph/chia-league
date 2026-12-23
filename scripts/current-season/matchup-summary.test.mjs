import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMatchupSummary } from "./matchup-summary.mjs";

test("parses Yahoo's playoff bye score without an opponent", () => {
  assert.deepEqual(parseMatchupSummary("Total Points (1st)\nWeek 15\n79.38\n79.38\n vs Bye\nLoss Week 14 vs Other Team", 15), {
    detectedOpponentTeamName: null,
    detectedScore: "79.38",
    detectedProjectedScore: "79.38",
    detectedOpponentScore: null,
    detectedOpponentProjectedScore: null,
    isBye: true,
  });
});

test("parses a regular playoff matchup and does not mistake an unrelated bye", () => {
  assert.deepEqual(parseMatchupSummary("Week 15 vs Sean Taylor’s Machete • 6th\n77.78\n77.78\nvs\n56.10\n88.52\nWeek 14 vs Bye", 15), {
    detectedOpponentTeamName: "Sean Taylor’s Machete",
    detectedScore: "77.78",
    detectedProjectedScore: "77.78",
    detectedOpponentScore: "56.10",
    detectedOpponentProjectedScore: "88.52",
    isBye: false,
  });
});

test("does not infer a bye or score from an unrecognized page", () => {
  const result = parseMatchupSummary("Week 15 is not ready", 15);
  assert.equal(result.isBye, false);
  assert.equal(result.detectedScore, null);
});
