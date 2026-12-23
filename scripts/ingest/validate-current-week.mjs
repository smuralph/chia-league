export function validateMatchups(teams, season, week) {
  const byeTeams = teams.filter((team) => team.isBye);
  if (season === 2026 && week === 15 && byeTeams.length !== 4) {
    throw new Error(`Expected four Week 15 playoff byes; found ${byeTeams.length}.`);
  }
  if (season === 2026 && week === 15) {
    const expectedByeIds = new Set(["4", "9", "10", "11"]);
    if (byeTeams.some((team) => !expectedByeIds.has(team.teamId))) {
      throw new Error("Week 15 bye teams do not match the confirmed bracket; check Yahoo before ingesting.");
    }
  }

  const names = new Set(teams.map((team) => team.teamName));
  if (names.size !== teams.length) throw new Error("Duplicate team names prevent matching opponents.");

  for (const team of teams) {
    if (team.isBye && team.opponentTeamName) {
      throw new Error(`Conflicting bye and opponent for ${team.teamName}.`);
    }
    if (team.isBye) continue;

    const opponent = teams.find((candidate) => candidate.teamName === team.opponentTeamName);
    if (!opponent || opponent === team || opponent.isBye || opponent.opponentTeamName !== team.teamName) {
      throw new Error(`Opponent pairing for ${team.teamName} is missing or not reciprocal.`);
    }
    if (team.reportedOpponentPoints === null || team.reportedOpponentPoints !== opponent.pointsScored) {
      throw new Error(`Opponent score for ${team.teamName} does not match ${opponent.teamName}.`);
    }
  }
}
