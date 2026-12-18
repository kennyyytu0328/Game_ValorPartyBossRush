import { describe, expect, it } from 'vitest';
import { createCoopSession } from '../../src/net/coop.js';
import { joinRefusal } from '../../src/net/coop-difficulty.js';
import { MIN_CH7_FINALE_PROTOCOL, PROTOCOL_VERSION, hydrateState, serializeState } from '../../src/net/protocol.js';
import { createBattle } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { createMockPeerNetwork, flush } from './coop-helpers.js';

const BASE_PARTY = ['shield-knight', 'dawn-priest', 'gale-ranger', 'flame-swordsman', 'tide-warden'];
const JAGUAR_PARTY = ['shield-knight', 'dawn-priest', 'gale-ranger', 'flame-swordsman', 'swamp-jaguar'];
const OUTDATED = 'coop.error.outdated';
const OLD_VERSION = 4;

const room = (extra) => ({ players: [{ id: 'h' }], difficulty: 'normal', variantHeroIds: [], bossId: 'goblin-chief', partyIds: BASE_PARTY, ...extra });

async function openRoom(Net, bossId = 'sticky-slime', partyIds = BASE_PARTY) {
  const host = createCoopSession({ PeerClass: Net });
  host.hostRoom({ name: 'Hosty', bossId, partyIds, teamLevel: 1 });
  await flush();
  return host;
}

async function joinRaw(Net, host, v) {
  const raw = new Net();
  const received = [];
  const conn = raw.connect(`vpbr-${host.getState().room.code}`);
  conn.on('data', (msg) => received.push(msg));
  conn.on('open', () => conn.send({ type: 'hello', name: 'Old', v }));
  await flush();
  await new Promise((r) => setTimeout(r, 200));
  return received;
}

describe('protocol 5', () => {
  it('versions', () => {
    expect(PROTOCOL_VERSION).toBe(5);
    expect(MIN_CH7_FINALE_PROTOCOL).toBe(5);
  });

  it('joinRefusal turns a v4 guest away from the matron and from a jaguar party', () => {
    expect(joinRefusal(room({ bossId: 'plague-matron' }), OLD_VERSION)).toBe(OUTDATED);
    expect(joinRefusal(room({ partyIds: JAGUAR_PARTY }), OLD_VERSION)).toBe(OUTDATED);
    expect(joinRefusal(room({ bossId: 'sticky-slime' }), OLD_VERSION)).toBeNull();
    for (const extra of [{ bossId: 'plague-matron' }, { partyIds: JAGUAR_PARTY }, { bossId: 'sticky-slime' }]) {
      expect(joinRefusal(room(extra), PROTOCOL_VERSION)).toBeNull();
    }
  });

  it('a v4 guest is refused on the wire from a matron room, a v5 guest joins', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, 'plague-matron');
    expect(await joinRaw(Net, host, OLD_VERSION)).toContainEqual({ type: 'error', key: OUTDATED });
    expect(host.getState().room.players).toHaveLength(1);
    await joinRaw(Net, host, PROTOCOL_VERSION);
    expect(host.getState().room.players).toHaveLength(2);
  });

  it('a v4 guest joins a 7-2 room', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, 'sticky-slime');
    const received = await joinRaw(Net, host, OLD_VERSION);
    expect(received.some((m) => m.type === 'error')).toBe(false);
    expect(host.getState().room.players).toHaveLength(2);
  });

  it('hostSetBoss to the matron is refused while a v4 guest is present, and allowed otherwise', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, 'sticky-slime');
    await joinRaw(Net, host, OLD_VERSION);
    expect(host.hostSetBoss('plague-matron')).toEqual({ ok: false, reason: OUTDATED });
    expect(host.getState().room.bossId).toBe('sticky-slime');

    const Net2 = createMockPeerNetwork();
    const solo = await openRoom(Net2, 'sticky-slime');
    expect(solo.hostSetBoss('plague-matron')).toEqual({ ok: true });
    expect(solo.getState().room.bossId).toBe('plague-matron');
  });

  it('hostSetParty adding the jaguar is refused while a v4 guest is present', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, 'sticky-slime');
    await joinRaw(Net, host, OLD_VERSION);
    expect(host.hostSetParty(JAGUAR_PARTY)).toEqual({ ok: false, reason: OUTDATED });
    expect(host.getState().room.partyIds).toEqual(BASE_PARTY);
    expect(host.hostSetParty([...BASE_PARTY].reverse())).toEqual({ ok: true });
  });

  it('a v5 guest alongside the host accepts the matron and the jaguar party', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, 'sticky-slime');
    await joinRaw(Net, host, PROTOCOL_VERSION);
    expect(host.hostSetBoss('plague-matron')).toEqual({ ok: true });
    expect(host.hostSetParty(JAGUAR_PARTY)).toEqual({ ok: true });
  });

  it("the jaguar's snapshot round-trips through hydrateState", () => {
    const save = createNewSave(0);
    save.heroes['swamp-jaguar'] = { ...save.heroes['swamp-jaguar'], unlocked: true };
    const state = createBattle(buildBattleConfig({ save, bossId: 'sticky-slime', partyIds: JAGUAR_PARTY, seed: 1 }));
    const hydrated = hydrateState(JSON.parse(JSON.stringify(serializeState(state))));
    const jaguar = hydrated.heroes.find((h) => h.id === 'swamp-jaguar');
    expect(jaguar.def.role).toBe('assassin');
    expect(jaguar.def.skills[1].effects[0].hits).toBe(3);
  });
});
