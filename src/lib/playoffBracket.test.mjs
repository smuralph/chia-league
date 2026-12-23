import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBracket } from "./playoffBracket.ts";

const teams = Array.from({ length: 12 }, (_, index) => ({
  finalRank: index + 1,
  owner: `Owner ${index + 1}`,
  teamName: `Team ${index + 1}`,
}));

function matchup(first, second, firstPoints, secondPoints) {
  return [
    { week: 15, owner: `Owner ${first}`, opponentOwner: `Owner ${second}`, points: firstPoints, opponentPoints: secondPoints },
    { week: 15, owner: `Owner ${second}`, opponentOwner: `Owner ${first}`, points: secondPoints, opponentPoints: firstPoints },
  ];
}

test("places Week 15 scores and byes in the correct championship slots", () => {
  const games = [
    ...matchup(3, 6, 90, 80),
    ...matchup(4, 5, 0, 100),
  ];
  const scores = [{ week: 15, owner: "Owner 1", points: 112 }];
  const bracket = buildBracket(teams, games, scores, "Championship");
  assert.ok(bracket);
  const opening = bracket.rounds[0].games;
  assert.deepEqual(opening.map((game) => game.left.team.finalRank), [1, 4, 3, 2]);
  assert.equal(opening[0].left.points, 112);
  assert.equal(opening[1].left.points, 0);
  assert.equal(opening[1].right.points, 100);
  assert.equal(opening[2].left.points, 90);
  assert.equal(opening[3].left.points, undefined);
  assert.equal(bracket.rounds[1].games[0].right.team, null);
});

test("keeps championship and consolation scores separate with partial results", () => {
  const games = [...matchup(10, 11, 140, 80), ...matchup(3, 6, 90, 80)];
  const scores = [{ week: 15, owner: "Owner 7", points: 120 }];
  const bracket = buildBracket(teams, games, scores, "Consolation");
  assert.ok(bracket);
  const opening = bracket.rounds[0].games;
  assert.deepEqual(opening.map((game) => game.left.team.finalRank), [7, 10, 9, 8]);
  assert.equal(opening[0].left.points, 120);
  assert.equal(opening[1].left.points, 140);
  assert.equal(opening[2].left.points, undefined);
  assert.equal(opening[2].right.team.finalRank, 12);
});
