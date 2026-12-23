import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSeasonRecap } from "./seasonRecap.ts";

test("recap totals only paired starter scores through the elimination week", () => {
  const team = { finalRank: 6, teamName: "Team", owner: "Owner" };
  const result = { team, opponent: { finalRank: 3, teamName: "Opponent", owner: "Other" }, points: 90, opponentPoints: 100, week: 15, round: "opening round", finish: "eliminated", bracket: "Championship" };
  const standings = { ...team, wins: 7, losses: 7, ties: 0, pointsFor: 1600 };
  const player = (week, name, actual, projected, owner = "Owner") => ({ week, owner, player: name, position: "WR", actual, projected });
  const points = [
    player(1, "Over", 20, 10), player(2, "Over", 20, 10), player(3, "Over", 20, 10),
    player(4, "Over", 30, null), player(16, "Over", 100, 0), player(1, "Over", 100, 0, "Other"),
    player(1, "Under", 0, 10), player(2, "Under", 0, 10), player(3, "Under", 0, 10),
    player(1, "Too few", 100, 0), player(2, "Too few", 100, 0),
  ];
  const recap = buildSeasonRecap(result, standings, [], [
    { week: 3, owner: "Owner", points: 120 },
    { week: 16, owner: "Owner", points: 200 },
  ], points);
  assert.equal(recap.bestWeek.points, 120);
  assert.equal(recap.aboveProjection.length, 1);
  assert.equal(recap.aboveProjection[0].player, "Over");
  assert.equal(recap.aboveProjection[0].actual, 60);
  assert.equal(recap.aboveProjection[0].projected, 30);
  assert.equal(recap.belowProjection[0].player, "Under");
  assert.equal(recap.belowProjection[0].difference, -30);
});
