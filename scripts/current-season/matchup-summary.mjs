export function parseMatchupSummary(text, week) {
  const normalized = text.replace(/\s+/g, " ").replace(/\u00a0/g, " ");
  const matchup = normalized.match(
    new RegExp(`Week\\s+${week}\\s+vs\\s+(.+?)\\s+•\\s+\\d+(?:st|nd|rd|th)\\s+(\\d+(?:\\.\\d+)?)\\s+(\\d+(?:\\.\\d+)?)\\s+vs\\s+(\\d+(?:\\.\\d+)?)\\s+(\\d+(?:\\.\\d+)?)`, "i")
  );
  const bye = normalized.match(
    new RegExp(`Week\\s+${week}\\s+(\\d+(?:\\.\\d+)?)\\s+(\\d+(?:\\.\\d+)?)\\s+vs\\s+Bye\\b`, "i")
  );
  return {
    detectedOpponentTeamName: matchup?.[1]?.trim() ?? null,
    detectedScore: matchup?.[2] ?? bye?.[1] ?? null,
    detectedProjectedScore: matchup?.[3] ?? bye?.[2] ?? null,
    detectedOpponentScore: matchup?.[4] ?? null,
    detectedOpponentProjectedScore: matchup?.[5] ?? null,
    isBye: Boolean(bye),
  };
}
