import { COMBOS } from '../../src/data/combos.js';
import { simulateBattle } from './runner.mjs';
import { POLICIES } from './policies.mjs';

const FILLERS = ['shield-knight', 'dawn-priest', 'gale-ranger', 'star-mage', 'shadow-blade'];
const PARTY_SIZE = 5;
const FILLER_COUNT = PARTY_SIZE - 2;
const MEASURE_BOSS = 'frost-wyrm';
const MEASURE_LEVEL = 14;

// 每個連攜絕招各用「兩位成員 + 三位固定補位」的隊伍打同一隻魔王,回傳平均的連攜傷害佔全隊傷害比例。
export function measureComboShares({ runs, seed = 1, bossId = MEASURE_BOSS, level = MEASURE_LEVEL }) {
  const shares = {};
  for (const combo of COMBOS) {
    const partyIds = [...combo.heroes, ...FILLERS.filter((id) => !combo.heroes.includes(id)).slice(0, FILLER_COUNT)];
    let total = 0;
    for (let i = 0; i < runs; i += 1) {
      const result = simulateBattle({
        bossId, partyIds, level, policy: { ...POLICIES.skilled, useCombos: true }, seed: seed + i,
      });
      total += result.report.combos.find((c) => c.comboId === combo.id)?.damageShare ?? 0;
    }
    shares[combo.id] = total / runs;
  }
  return shares;
}
