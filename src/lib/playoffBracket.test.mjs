import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBracket, getBracketResults } from "./playoffBracket.ts";

const teams = Array.from({ length: 12 }, (_, index) => ({
  finalRank: index + 1,
  owner: `Owner ${index + 1}`,
  teamName: `Team ${index + 1}`,
}));

function matchup(first, second, firstPoints, secondPoints, week = 15) {
  return [
    { week, owner: `Owner ${first}`, opponentOwner: `Owner ${second}`, points: firstPoints, opponentPoints: secondPoints },
    { week, owner: `Owner ${second}`, opponentOwner: `Owner ${first}`, points: secondPoints, opponentPoints: firstPoints },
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
  const semifinals = bracket.rounds[1].games;
  assert.equal(semifinals[0].right.team.finalRank, 5);
  assert.equal(semifinals[1].right.team.finalRank, 3);
  assert.equal(semifinals[0].right.points, undefined);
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
  assert.equal(bracket.rounds[1].games[0].right.team.finalRank, 10);
  assert.equal(bracket.rounds[1].games[1].right.team, null);
});

test("keeps a tied opening game unresolved", () => {
  const bracket = buildBracket(teams, matchup(4, 5, 100, 100), [], "Championship");
  assert.ok(bracket);
  assert.equal(bracket.rounds[1].games[0].right.team, null);
  assert.equal(bracket.rounds[1].games[0].right.label, "Winner of opening game 1");
  assert.deepEqual(getBracketResults(bracket), []);
});

test("uses recorded semifinal matchups and scores when available", () => {
  const games = [
    ...matchup(4, 5, 90, 100),
    ...matchup(3, 6, 90, 80),
    ...matchup(1, 3, 110, 120, 16),
    ...matchup(2, 5, 130, 100, 16),
  ];
  const bracket = buildBracket(teams, games, [], "Championship");
  assert.ok(bracket);
  const semifinals = bracket.rounds[1].games;
  assert.equal(semifinals[0].right.team.finalRank, 3);
  assert.equal(semifinals[0].right.points, 120);
  assert.equal(semifinals[1].right.team.finalRank, 5);
  assert.equal(semifinals[1].right.points, 100);
});

test("places recaps only on eliminated teams and both finalists, ignoring placement games", () => {
  const games = [
    ...matchup(4, 5, 110, 100), ...matchup(3, 6, 90, 80),
    ...matchup(1, 4, 120, 110, 16), ...matchup(2, 3, 90, 100, 16), ...matchup(5, 6, 70, 60, 16),
    ...matchup(1, 3, 130, 120, 17), ...matchup(2, 4, 150, 100, 17), ...matchup(5, 6, 90, 80, 17),
  ];
  const bracket = buildBracket(teams, games, [], "Championship");
  assert.ok(bracket);
  assert.deepEqual(getBracketResults(bracket).map(({ team, week, finish }) => [team.finalRank, week, finish]), [
    [5, 15, "eliminated"], [6, 15, "eliminated"],
    [4, 16, "eliminated"], [2, 16, "eliminated"],
    [1, 17, "winner"], [3, 17, "runner-up"],
  ]);
});

test("shows a decided semifinal even if the other semifinal is not recorded", () => {
  const games = [...matchup(4, 5, 110, 100), ...matchup(3, 6, 90, 80), ...matchup(1, 4, 120, 110, 16)];
  const bracket = buildBracket(teams, games, [], "Championship");
  assert.ok(bracket);
  assert.equal(bracket.rounds[2].games[0].left.team.finalRank, 1);
  assert.equal(bracket.rounds[2].games[0].right.team, null);
  assert.ok(getBracketResults(bracket).some((result) => result.team.finalRank === 4 && result.week === 16));
});

test("does not repeat a team in a partial recorded semifinal and a projected semifinal", () => {
  const games = [...matchup(4, 5, 90, 100), ...matchup(3, 6, 90, 80), ...matchup(1, 3, 110, 120, 16)];
  const bracket = buildBracket(teams, games, [], "Championship");
  assert.ok(bracket);
  assert.equal(bracket.rounds[1].games[0].right.team.finalRank, 3);
  assert.equal(bracket.rounds[1].games[1].right.team, null);
});
