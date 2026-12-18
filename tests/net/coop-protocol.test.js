import { describe, expect, it } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createBattle, createMinion } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { bossDefFromSnap, canPlayerControlHero, generateRoomCode, hydrateState, normalizeRoomCode, roomPeerId, sanitizeAssignments, serializeState } from '../../src/net/protocol.js';
import { getCoopAiCommands } from '../../src/net/coop-ai.js';
import { step } from '../../src/engine/step.js';
import { validateBoss } from '../../src/data/validate.js';
import { HEROES } from '../../src/data/heroes.js';
import { evaluateStars } from '../../src/game/stars.js';
import { makeSampleBattle } from './coop-helpers.js';

describe('net/protocol', () => {
  it('generates and normalizes 5-character room codes', () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    expect(normalizeRoomCode('  ab-12! ')).toBe('AB12');
    expect(roomPeerId('ab12')).toBe('vpbr-AB12');
  });

  it('round-trips battle state including summoned minions through JSON', () => {
    const state = makeSampleBattle('goblin-chief');
    const minionDef = BOSS_BY_ID['goblin-chief'].minions.goblin;
    state.enemies.push(createMinion(minionDef, 'minion-1'));

    const wire = JSON.parse(JSON.stringify(serializeState(state)));
    expect(wire.heroes[0].def).toBeUndefined();
    expect(wire.enemies[0].def).toBeUndefined();
    expect(wire.enemies[1].minionKey).toBe('goblin');

    const hydrated = hydrateState(wire);
    expect(hydrated.boss.def).toBe(BOSS_BY_ID['goblin-chief']);
    expect(hydrated.enemies[0].def).toBe(BOSS_BY_ID['goblin-chief']);
    expect(hydrated.enemies[1].def).toBe(minionDef);
    expect(hydrated.heroes[0].def).toBe(HERO_BY_ID[state.heroes[0].id]);
    expect(hydrated.heroes.length).toBe(5);
  });

  it('does not carry host-language unit names on the wire', () => {
    const state = makeSampleBattle('goblin-chief');
    state.enemies.push(createMinion(BOSS_BY_ID['goblin-chief'].minions.goblin, 'minion-1'));
    const wire = JSON.parse(JSON.stringify(serializeState(state)));
    for (const unit of [...wire.heroes, ...wire.enemies, wire.boss]) expect(unit.name, unit.id).toBeUndefined();
    const hydrated = hydrateState(wire);
    expect(hydrated.heroes[0].def.id).toBe(state.heroes[0].def.id);
  });

  it('round-trips formationId, formationSwitched and the formation ledger', () => {
    const state = makeSampleBattle('goblin-chief');
    state.formationId = 'assault';
    state.formationSwitched = true;
    state.log.formation = [
      { formationId: 'assault', from: 0, to: 30, damageBonus: 5 },
      { formationId: 'renewal', from: 30, to: 60, healingBonus: 9 },
    ];
    state.log.phaseTimes = { 2: 30 };
    const hydrated = hydrateState(JSON.parse(JSON.stringify(serializeState(state))));
    expect(hydrated.formationId).toBe('assault');
    expect(hydrated.formationSwitched).toBe(true);
    expect(hydrated.log.formation).toEqual(state.log.formation);
    expect(hydrated.log.phaseTimes).toEqual({ 2: 30 });
  });

  it('keeps the seal status and statusExpiries through a JSON round trip', () => {
    const state = makeSampleBattle('void-mage');
    state.heroes[0].statuses.push({ kind: 'seal', value: 0, remaining: 5, cleansable: true });
    state.log.statusExpiries = { seal: 2 };
    const hydrated = hydrateState(JSON.parse(JSON.stringify(serializeState(state))));
    expect(hydrated.heroes[0].statuses).toContainEqual({ kind: 'seal', value: 0, remaining: 5, cleansable: true });
    expect(hydrated.log.statusExpiries).toEqual({ seal: 2 });
    const win = (log) => ({ outcome: 'win', heroesDowned: 0, log });
    expect(evaluateStars(win(hydrated.log), BOSS_BY_ID['void-mage'])[2]).toBe(false);
    expect(evaluateStars(win({ ...hydrated.log, statusExpiries: {} }), BOSS_BY_ID['void-mage'])[2]).toBe(true);
  });

  it('enforces hero ownership and Host AI intervention rules', () => {
    const assignments = { guardian: 'host', cleric: 'guest1', ranger: null };
    expect(canPlayerControlHero(assignments, 'host', 'guardian', true)).toBe(true);
    expect(canPlayerControlHero(assignments, 'host', 'ranger', true)).toBe(true);
    expect(canPlayerControlHero(assignments, 'host', 'cleric', true)).toBe(false);
    expect(canPlayerControlHero(assignments, 'guest1', 'cleric', false)).toBe(true);
    expect(canPlayerControlHero(assignments, 'guest1', 'ranger', false)).toBe(false);
    expect(canPlayerControlHero(assignments, 'guest1', 'guardian', false)).toBe(false);
  });

  it('sanitizes assignments when players leave or party changes', () => {
    const next = sanitizeAssignments(['guardian', 'cleric', 'ranger'], {
      guardian: 'host',
      cleric: 'gone',
      mage: 'host',
    }, ['host']);
    expect(next).toEqual({ guardian: 'host', cleric: null, ranger: null });
  });
});

describe('net/coop-ai', () => {
  const FULL_PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'aurora-oracle', 'star-mage'];

  function makeAiBattle(bossId, partyIds = FULL_PARTY) {
    const save = createNewSave(1000);
    const config = buildBattleConfig({ save, bossId, partyIds, inspireStacks: 0, seed: 42 });
    const state = createBattle(config);
    for (const h of state.heroes) h.cooldowns = [0, 0];
    return state;
  }

  const cast = (heroId, skillIndex) => ({ type: 'cast', heroId, skillIndex });
  const withCast = (state, abilityId, remaining = 2) => {
    state.boss.cast = { abilityId, remaining, total: 3, targetIds: [] };
  };
  const heroOf = (state, id) => state.heroes.find((h) => h.id === id);
  // The AI casts at most one skill per hero per tick (ultimate first), so a test of one
  // skill puts the other on cooldown to keep it from shadowing the one under test.
  const isolateSkill = (state, heroId, skillIndex) => {
    heroOf(state, heroId).cooldowns[1 - skillIndex] = 99;
  };

  it('only commands the heroes it is given', () => {
    const state = makeAiBattle('goblin-chief');
    withCast(state, 'war-cry');
    const cmds = getCoopAiCommands(state, ['shadow-blade']);
    expect(cmds.length).toBeGreaterThan(0);
    expect(cmds.every((c) => c.heroId === 'shadow-blade')).toBe(true);
  });

  it('saves an interrupt skill for an interruptible boss cast', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'shadow-blade', 0);
    expect(getCoopAiCommands(state, ['shadow-blade'])).not.toContainEqual(cast('shadow-blade', 0));
    withCast(state, 'war-cry');
    expect(getCoopAiCommands(state, ['shadow-blade'])).toContainEqual(cast('shadow-blade', 0));
  });

  it('casts a cleanse skill only when a hero has a cleansable status', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'aurora-oracle', 0);
    expect(getCoopAiCommands(state, ['aurora-oracle'])).not.toContainEqual(cast('aurora-oracle', 0));
    heroOf(state, 'shield-knight').statuses.push({ kind: 'dot', value: 0.2, remaining: 5, cleansable: true });
    expect(getCoopAiCommands(state, ['aurora-oracle'])).toContainEqual(cast('aurora-oracle', 0));
  });

  it('casts a cleanse skill when an ally carries the spreading plague', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'aurora-oracle', 0);
    heroOf(state, 'shield-knight').statuses.push({
      kind: 'plague', value: 0.1, remaining: 0, cleansable: true, sourceAtk: 100, sourceId: 'boss', damageType: 'magic',
      spreadEvery: 6, spreadTimer: 6, growth: 1.25, generation: 0,
    });
    expect(getCoopAiCommands(state, ['aurora-oracle'])).toContainEqual(cast('aurora-oracle', 0));
  });

  it('ignores a status that is not cleansable when deciding to cleanse', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'aurora-oracle', 0);
    heroOf(state, 'shield-knight').statuses.push({ kind: 'dot', value: 0.2, remaining: 5 });
    expect(getCoopAiCommands(state, ['aurora-oracle'])).not.toContainEqual(cast('aurora-oracle', 0));
  });

  it('casts a cleanse-and-heal skill when a hero is hurt even without a debuff', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'aurora-oracle', 0);
    const knight = heroOf(state, 'shield-knight');
    knight.hp = knight.maxHp * 0.5;
    expect(getCoopAiCommands(state, ['aurora-oracle'])).toContainEqual(cast('aurora-oracle', 0));
  });

  it('casts a heal skill only when a hero is hurt', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'dawn-priest', 0);
    expect(getCoopAiCommands(state, ['dawn-priest'])).not.toContainEqual(cast('dawn-priest', 0));
    const knight = heroOf(state, 'shield-knight');
    knight.hp = knight.maxHp * 0.5;
    expect(getCoopAiCommands(state, ['dawn-priest'])).toContainEqual(cast('dawn-priest', 0));
  });

  it('casts a mitigate skill only while the boss casts an ability that can be mitigated', () => {
    const state = makeAiBattle('stone-golem');
    isolateSkill(state, 'shield-knight', 0);
    expect(getCoopAiCommands(state, ['shield-knight'])).not.toContainEqual(cast('shield-knight', 0));
    withCast(state, 'earth-smash');
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 0));
  });

  it('holds a mitigate skill while the boss casts an ability that is not a mitigate answer', () => {
    const state = makeAiBattle('temple-warden');
    isolateSkill(state, 'shield-knight', 0);
    withCast(state, 'temple-hymn');
    expect(getCoopAiCommands(state, ['shield-knight'])).not.toContainEqual(cast('shield-knight', 0));
    withCast(state, 'warden-slash');
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 0));
  });

  it('holds a team-shield ultimate until a hero is low or the boss casts something dangerous', () => {
    const state = makeAiBattle('stone-golem');
    isolateSkill(state, 'shield-knight', 1);
    expect(getCoopAiCommands(state, ['shield-knight'])).not.toContainEqual(cast('shield-knight', 1));
    withCast(state, 'earth-smash');
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 1));
  });

  it('casts an interrupt skill when ready against a boss with nothing to interrupt', () => {
    const state = makeAiBattle('stone-golem');
    isolateSkill(state, 'shadow-blade', 0);
    expect(getCoopAiCommands(state, ['shadow-blade'])).toContainEqual(cast('shadow-blade', 0));
  });

  it('casts a mitigate skill when ready against a boss with nothing to mitigate', () => {
    const state = makeAiBattle('spore-king');
    isolateSkill(state, 'shield-knight', 0);
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 0));
  });

  describe('moon-mystic barrier', () => {
    const PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'moon-mystic', 'star-mage'];
    const hurt = (state) => { heroOf(state, 'shield-knight').hp = heroOf(state, 'shield-knight').maxHp * 0.5; };

    it('holds the barrier on 4-2 until a shadow-ambush cast, even when someone is hurt', () => {
      const state = makeAiBattle('abyss-assassin', PARTY);
      isolateSkill(state, 'moon-mystic', 0);
      hurt(state);
      expect(getCoopAiCommands(state, ['moon-mystic'])).not.toContainEqual(cast('moon-mystic', 0));
      withCast(state, 'shadow-ambush');
      expect(getCoopAiCommands(state, ['moon-mystic'])).toContainEqual(cast('moon-mystic', 0));
    });
    it('still follows the heal rule on a boss that never casts anything mitigable', () => {
      const state = makeAiBattle('spore-king', PARTY);
      isolateSkill(state, 'moon-mystic', 0);
      expect(getCoopAiCommands(state, ['moon-mystic'])).not.toContainEqual(cast('moon-mystic', 0));
      hurt(state);
      expect(getCoopAiCommands(state, ['moon-mystic'])).toContainEqual(cast('moon-mystic', 0));
    });
  });

  it('holds a shield-and-cleanse ultimate until a dangerous cast, a low hero or a cleansable status', () => {
    const state = makeAiBattle('stone-golem', ['glacier-paladin', 'shield-knight', 'dawn-priest', 'star-mage', 'shadow-blade']);
    isolateSkill(state, 'glacier-paladin', 1);
    expect(getCoopAiCommands(state, ['glacier-paladin'])).not.toContainEqual(cast('glacier-paladin', 1));
    withCast(state, 'earth-smash');
    expect(getCoopAiCommands(state, ['glacier-paladin'])).toContainEqual(cast('glacier-paladin', 1));
    state.boss.cast = null;
    heroOf(state, 'star-mage').statuses.push({ kind: 'slow', value: 0.2, remaining: 5, cleansable: true });
    expect(getCoopAiCommands(state, ['glacier-paladin'])).toContainEqual(cast('glacier-paladin', 1));
  });

  it('holds a cast-bonus ultimate until the boss is casting or nearly dead', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'shadow-blade', 1);
    expect(getCoopAiCommands(state, ['shadow-blade'])).not.toContainEqual(cast('shadow-blade', 1));
    withCast(state, 'war-cry');
    expect(getCoopAiCommands(state, ['shadow-blade'])).toContainEqual(cast('shadow-blade', 1));
  });

  it('still casts an ordinary damage skill whenever it is ready', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'star-mage', 0);
    expect(getCoopAiCommands(state, ['star-mage'])).toContainEqual(cast('star-mage', 0));
  });

  describe('seraph-healer immunity', () => {
    const PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'seraph-healer', 'star-mage'];
    it('the ultimate is an immune status, which the AI reads as mitigation', () => {
      expect(HERO_BY_ID['seraph-healer'].skills[1].effects.map((e) => e.kind)).toEqual(['immune']);
    });
    it('holds the immunity ultimate until a mitigable boss cast is running', () => {
      const state = makeAiBattle('abyss-assassin', PARTY);
      isolateSkill(state, 'seraph-healer', 1);
      expect(getCoopAiCommands(state, ['seraph-healer'])).not.toContainEqual(cast('seraph-healer', 1));
      withCast(state, 'shadow-ambush');
      expect(getCoopAiCommands(state, ['seraph-healer'])).toContainEqual(cast('seraph-healer', 1));
    });
  });

  describe('seal', () => {
    const SEALED = { kind: 'seal', value: 0, remaining: 8, cleansable: true };
    const sealed = (state, heroId) => heroOf(state, heroId).statuses.push({ ...SEALED });

    it('casts a cleanse skill when an ally is sealed', () => {
      const state = makeAiBattle('void-mage', ['shield-knight', 'shadow-blade', 'dawn-priest', 'curse-breaker', 'star-mage']);
      isolateSkill(state, 'curse-breaker', 0);
      sealed(state, 'shield-knight');
      expect(getCoopAiCommands(state, ['curse-breaker'])).toContainEqual(cast('curse-breaker', 0));
    });
    it('casts aurora-oracle cleanse when an ally is sealed', () => {
      const state = makeAiBattle('void-mage');
      isolateSkill(state, 'aurora-oracle', 0);
      sealed(state, 'shield-knight');
      expect(getCoopAiCommands(state, ['aurora-oracle'])).toContainEqual(cast('aurora-oracle', 0));
    });
    it('issues no command for an AI hero that is itself sealed', () => {
      const state = makeAiBattle('void-mage');
      sealed(state, 'star-mage');
      expect(getCoopAiCommands(state, ['star-mage'])).toEqual([]);
    });
  });
});

describe('hard difficulty on the wire', () => {
  const HERO_IDS = HEROES.map((h) => h.id);
  const partyIds = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
  const clearedLv30 = (() => {
    const base = createNewSave(0);
    return { ...base, teamLevel: 30, bosses: { ...base.bosses, 'goblin-chief': { ...base.bosses['goblin-chief'], cleared: true } } };
  })();
  const hardBattle = () => createBattle(buildBattleConfig({
    save: clearedLv30, bossId: 'goblin-chief', partyIds, inspireStacks: 0, seed: 42, difficulty: 'hard',
  }));
  const roundTrip = (state) => JSON.parse(JSON.stringify(serializeState(state)));

  it('a hard battle survives a snapshot round trip', () => {
    const state = hardBattle();
    const snap = roundTrip(state);
    expect(snap).toMatchObject({ bossId: 'goblin-chief', difficulty: 'hard', bossLevel: 30 });
    expect(hydrateState(snap).boss.def).toBe(state.boss.def);
  });
  it('hard minions keep their key through a round trip', () => {
    let state = hardBattle();
    const bossUnit = state.enemies[0];
    bossUnit.hp = Math.floor(bossUnit.maxHp * 0.6); // below the 70% summon threshold
    const maxTicks = 600;
    for (let i = 0; i < maxTicks && !state.enemies.some((e) => e.kind === 'minion'); i += 1) {
      state = step(state, 0.5, []).state;
    }
    expect(state.enemies.some((e) => e.kind === 'minion')).toBe(true);
    const hydrated = hydrateState(roundTrip(state));
    for (const m of hydrated.enemies.filter((e) => e.kind === 'minion')) {
      expect(m.def).toBe(state.boss.def.minions.goblin);
    }
  });
  it('a normal snapshot still hydrates to the shared definition', () => {
    const snap = roundTrip(makeSampleBattle());
    expect(snap).toMatchObject({ difficulty: 'normal', bossLevel: null });
    expect(hydrateState(snap).boss.def).toBe(BOSS_BY_ID['goblin-chief']);
  });
  it.each([['nightmare', 30], [undefined, undefined], ['hard', -5], ['hard', NaN], ['hard', 1e9], ['hard', '30']])(
    'garbled difficulty %s / level %s never throws and gives a valid definition', (difficulty, bossLevel) => {
      const def = bossDefFromSnap({ bossId: 'goblin-chief', difficulty, bossLevel });
      expect(validateBoss(def, HERO_IDS)).toEqual([]);
      if (difficulty !== 'hard') expect(def).toBe(BOSS_BY_ID['goblin-chief']);
    },
  );
  it('an unknown boss id gives null', () => {
    expect(bossDefFromSnap({ bossId: 'nope' })).toBeNull();
    for (const bossId of ['constructor', '__proto__', 'toString']) {
      expect(bossDefFromSnap({ bossId, difficulty: 'hard' })).toBeNull();
    }
    expect(hydrateState({ bossId: 'nope' })).toBeNull();
  });
});

describe('net/protocol valor', () => {
  const valorBattle = (needsConfirm = true) => {
    const save = createNewSave(1000);
    const partyIds = HEROES.filter((h) => save.heroes[h.id]?.unlocked).slice(0, 5).map((h) => h.id);
    return createBattle({
      ...buildBattleConfig({ save, bossId: 'goblin-chief', partyIds, seed: 42 }),
      valor: { enabled: true, needsConfirm },
    });
  };
  const wire = (state) => JSON.parse(JSON.stringify(serializeState(state)));

  it('the snapshot round-trip keeps the gauge, used and prep', () => {
    const state = valorBattle();
    state.valor = { ...state.valor, gauge: 70, used: true, prep: { playerId: 'p1', remaining: 4.5 } };
    expect(hydrateState(wire(state)).valor).toEqual(state.valor);
  });
  it('a battle without valor hydrates to null', () => {
    expect(hydrateState(wire(makeSampleBattle())).valor).toBeNull();
  });
  it.each([['text'], [42], [[1]], [{ gauge: 'x' }], [{ gauge: 10, max: 100, used: false, prep: 'bad' }]])('a garbled valor %j does not crash and never keeps a bad prep', (bad) => {
    const snap = wire(valorBattle());
    snap.valor = bad;
    const out = hydrateState(snap).valor;
    if (out !== null) expect(out.prep === null || typeof out.prep === 'object').toBe(true);
    if (typeof bad !== 'object' || Array.isArray(bad) || !Number.isFinite(bad.gauge)) expect(out).toBeNull();
  });
  it('a prep that is not a plain object is dropped', () => {
    const snap = wire(valorBattle());
    snap.valor.prep = [1, 2];
    expect(hydrateState(snap).valor.prep).toBeNull();
  });
});

describe('net/protocol valor AI', () => {
  const withPrep = (prep) => {
    const state = makeSampleBattle();
    return { ...state, valor: { gauge: 100, max: 100, used: false, needsConfirm: true, prep, fullAt: 1 } };
  };
  const prep = { playerId: 'host', remaining: 4 };
  const strike = { type: 'valorStrike', playerId: 'ai' };
  it('confirms a prep when only one human remains', () => {
    expect(getCoopAiCommands(withPrep(prep), [], { humanCount: 1 })).toContainEqual(strike);
  });
  it('does not confirm when two humans are present', () => {
    expect(getCoopAiCommands(withPrep(prep), [], { humanCount: 2 })).not.toContainEqual(strike);
  });
  it('does not confirm the prep of a player who is no longer in the battle', () => {
    expect(getCoopAiCommands(withPrep(prep), [], { humanCount: 1, humanIds: ['someone-else'] })).not.toContainEqual(strike);
    expect(getCoopAiCommands(withPrep(prep), [], { humanCount: 1, humanIds: ['host'] })).toContainEqual(strike);
  });
  it('never preps by itself and ignores a missing valor', () => {
    expect(getCoopAiCommands(withPrep(null), [], { humanCount: 1 }).some((c) => c.type.startsWith('valor'))).toBe(false);
    expect(getCoopAiCommands(makeSampleBattle(), [], { humanCount: 1 }).some((c) => c.type.startsWith('valor'))).toBe(false);
    expect(getCoopAiCommands(makeSampleBattle(), [])).toEqual(getCoopAiCommands(makeSampleBattle(), [], { humanCount: 1 }));
  });
});
