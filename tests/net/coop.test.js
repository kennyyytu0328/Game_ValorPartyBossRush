import { describe, expect, it } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HEROES, HERO_BY_ID } from '../../src/data/heroes.js';
import { createBattle, createMinion } from '../../src/engine/state.js';
import { PARTY_SIZE, buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import {
  canPlayerControlHero,
  generateRoomCode,
  hydrateState,
  normalizeRoomCode,
  roomPeerId,
  sanitizeAssignments,
  serializeState,
} from '../../src/net/protocol.js';
import { getCoopAiCommands } from '../../src/net/coop-ai.js';
import { createCoopSession } from '../../src/net/coop.js';

function makeSampleBattle(bossId = 'goblin-chief') {
  const save = createNewSave(1000);
  const partyIds = HEROES.filter((h) => save.heroes[h.id]?.unlocked).slice(0, PARTY_SIZE).map((h) => h.id);
  return createBattle(buildBattleConfig({ save, bossId, partyIds, seed: 42 }));
}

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
  it('only commands unassigned AI heroes and saves interrupt for interruptible casts', () => {
    const state = makeSampleBattle('stone-golem');
    // Reset all cooldowns to 0
    for (const h of state.heroes) h.cooldowns = [0, 0];
    const interruptHero = state.heroes.find((h) => h.def.skills[1].effects.some((e) => e.kind === 'interrupt'));
    const aiIds = interruptHero ? [interruptHero.id] : [state.heroes[0].id];

    // No boss cast -> interrupt ultimate should NOT fire
    const cmdsIdle = getCoopAiCommands(state, aiIds);
    expect(cmdsIdle.every((c) => c.heroId === aiIds[0])).toBe(true);
    if (interruptHero) {
      expect(cmdsIdle.some((c) => c.heroId === interruptHero.id && c.skillIndex === 1)).toBe(false);
    }

    // Interruptible boss cast -> interrupt ultimate SHOULD fire!
    const interruptibleAbility = state.boss.def.abilities.find((a) => a.interruptible);
    if (interruptHero && interruptibleAbility) {
      state.boss.cast = { abilityId: interruptibleAbility.id, remaining: 2.0, total: 3.0 };
      const cmdsCast = getCoopAiCommands(state, aiIds);
      expect(cmdsCast).toContainEqual({ type: 'cast', heroId: interruptHero.id, skillIndex: 1 });
    }
  });
});

// Minimal in-memory PeerJS mock for testing full Host <-> Guest room lifecycle
function createMockPeerNetwork() {
  const peers = new Map();
  let seq = 1;

  class MockConn {
    constructor(peerId) {
      this.peer = peerId;
      this.open = false;
      this.handlers = new Map();
      this.remote = null;
    }
    on(ev, fn) {
      if (!this.handlers.has(ev)) this.handlers.set(ev, []);
      this.handlers.get(ev).push(fn);
    }
    emit(ev, ...args) {
      for (const fn of this.handlers.get(ev) ?? []) fn(...args);
    }
    send(msg) {
      if (!this.open || !this.remote?.open) return;
      this.remote.emit('data', JSON.parse(JSON.stringify(msg)));
    }
    close() {
      if (!this.open) return;
      this.open = false;
      this.emit('close');
      if (this.remote?.open) {
        this.remote.open = false;
        this.remote.emit('close');
      }
    }
  }

  class MockPeer {
    constructor(id) {
      this.id = id || `guest-${seq++}`;
      this.handlers = new Map();
      peers.set(this.id, this);
      queueMicrotask(() => this.emit('open', this.id));
    }
    on(ev, fn) {
      if (!this.handlers.has(ev)) this.handlers.set(ev, []);
      this.handlers.get(ev).push(fn);
    }
    emit(ev, ...args) {
      for (const fn of this.handlers.get(ev) ?? []) fn(...args);
    }
    connect(targetId) {
      const target = peers.get(targetId);
      const clientConn = new MockConn(targetId);
      if (!target) {
        queueMicrotask(() => this.emit('error', { type: 'peer-unavailable' }));
        return clientConn;
      }
      const hostConn = new MockConn(this.id);
      clientConn.remote = hostConn;
      hostConn.remote = clientConn;
      queueMicrotask(() => {
        clientConn.open = true;
        hostConn.open = true;
        target.emit('connection', hostConn);
        clientConn.emit('open');
      });
      return clientConn;
    }
    destroy() {
      peers.delete(this.id);
    }
  }

  return MockPeer;
}

const flush = () => new Promise((r) => setTimeout(r, 15));

describe('net/coop session', () => {
  it('connects Host and Guest, assigns heroes, validates commands, and reverts to AI on disconnect', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const guest = createCoopSession({ PeerClass: MockPeer });

    const partyIds = ['guardian', 'cleric', 'ranger', 'mage', 'assassin'];
    host.hostRoom({ name: '房主小明', bossId: 'stone-golem', partyIds, teamLevel: 3 });
    await flush();

    const hostState = host.getState();
    expect(hostState.active).toBe(true);
    expect(hostState.room.assignments.guardian).toBe(hostState.myId);

    guest.joinRoom({ code: hostState.room.code, name: '隊友小華' });
    await flush();

    const guestState = guest.getState();
    expect(guestState.active).toBe(true);
    expect(guestState.room.players.length).toBe(2);
    // Guest should be auto-assigned the first unclaimed hero ('cleric')
    expect(guestState.room.assignments.cleric).toBe(guestState.myId);

    // Command validation on Host
    const received = [];
    host.subscribe((ev) => {
      if (ev.type === 'remoteCmd') received.push(ev.cmd);
    });
    // Allowed: Guest casts cleric
    guest.sendBattleCmd({ type: 'cast', heroId: 'cleric', skillIndex: 0 });
    // Rejected: Guest tries to cast Host's guardian
    guest.sendBattleCmd({ type: 'cast', heroId: 'guardian', skillIndex: 0 });
    await flush();
    expect(received).toEqual([{ type: 'cast', heroId: 'cleric', skillIndex: 0 }]);

    // Guest leaves -> cleric seamlessly reverts to AI (null)
    guest.leave();
    await flush();
    expect(host.getState().room.players.length).toBe(1);
    expect(host.getState().room.assignments.cleric).toBeNull();

    host.leave();
  });
});
