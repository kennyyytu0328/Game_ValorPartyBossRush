export function summarize(state) {
  return {
    bossId: state.boss.def.id,
    outcome: state.outcome,
    duration: state.time,
    heroesDowned: state.heroes.filter((h) => !h.alive).length,
    partyIds: state.heroes.map((h) => h.id),
    log: state.log,
  };
}
