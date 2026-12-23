import { test } from "node:test";
import assert from "node:assert/strict";
import { validateMatchups } from "./validate-current-week.mjs";

function makeTeams() {
  return Array.from({ length: 12 }, (_, index) => {
    const isBye = index < 4;
    const opponent = index % 2 === 0 ? index + 1 : index - 1;
    return {
      teamId: isBye ? ["4", "9", "10", "11"][index] : String(index + 20),
      teamName: `Team ${index}`,
      isBye,
      opponentTeamName: isBye ? null : `Team ${opponent}`,
      pointsScored: index,
      reportedOpponentPoints: isBye ? null : opponent,
    };
  });
}

test("accepts four byes and four reciprocal Week 15 matchups", () => {
  assert.doesNotThrow(() => validateMatchups(makeTeams(), 2026, 15));
});

test("rejects missing byes and inconsistent opponent scores", () => {
  const missingBye = makeTeams();
  missingBye[0].isBye = false;
  assert.throws(() => validateMatchups(missingBye, 2026, 15), /four Week 15 playoff byes/);

  const wrongScore = makeTeams();
  wrongScore[4].reportedOpponentPoints = 999;
  assert.throws(() => validateMatchups(wrongScore, 2026, 15), /does not match/);
});

test("rejects nonreciprocal pairings instead of treating them as byes", () => {
  const teams = makeTeams();
  teams[4].opponentTeamName = "Team 6";
  assert.throws(() => validateMatchups(teams, 2026, 15), /not reciprocal/);
});

test("rejects bye teams that do not match the confirmed bracket", () => {
  const teams = makeTeams();
  teams[0].teamId = "99";
  assert.throws(() => validateMatchups(teams, 2026, 15), /confirmed bracket/);
});
