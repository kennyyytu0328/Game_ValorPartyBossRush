import { describe, expect, it } from 'vitest';
import { createCoopSession } from '../../src/net/coop.js';
import { heroDefFor } from '../../src/data/heroes.js';
import { createBattle } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { MIN_VARIANT_PROTOCOL, PROTOCOL_VERSION, hydrateState, serializeState } from '../../src/net/protocol.js';
import { createMockPeerNetwork, flush } from './coop-helpers.js';

const PARTY = ['shield-knight', 'dawn-priest', 'gale-ranger', 'flame-swordsman', 'tide-warden'];
const KNIGHT = 'shield-knight';

function variantSave(choose = [KNIGHT]) {
  const save = createNewSave(0);
  save.features = { ...save.features, skillVariants: true };
  for (const id of choose) save.heroes[id] = { ...save.heroes[id], unlocked: true, useVariant: true, skillLevels: [1, 1] };
  return save;
}

function roundTrip(state, tweak = (s) => s) {
  return hydrateState(tweak(JSON.parse(JSON.stringify(serializeState(state)))));
}

describe('net/protocol variants on the wire', () => {
  it('versions: protocol 4 introduced variants', () => {
    expect(PROTOCOL_VERSION).toBe(5);
    expect(MIN_VARIANT_PROTOCOL).toBe(4);
  });

  it('a variant knight rebuilds as the variant def; the other heroes stay base', () => {
    const save = variantSave();
    const state = createBattle(buildBattleConfig({ save, bossId: 'goblin-chief', partyIds: PARTY, seed: 1 }));
    const hydrated = roundTrip(state);
    for (const hero of hydrated.heroes) {
      expect(hero.def).toBe(heroDefFor(hero.id, hero.id === KNIGHT));
    }
    expect(hydrated.heroes.find((h) => h.id === KNIGHT).def.skills[0].id).toBe('purifying-bulwark');
  });

  it('a garbled or misplaced skillVariant hydrates to the base def', () => {
    const state = createBattle(buildBattleConfig({ save: createNewSave(0), bossId: 'goblin-chief', partyIds: ['shield-knight', 'flame-swordsman'], seed: 1 }));
    const hydrated = roundTrip(state, (snap) => {
      snap.heroes.find((h) => h.id === KNIGHT).skillVariant = 'x';
      snap.heroes.find((h) => h.id === 'flame-swordsman').skillVariant = true;
      return snap;
    });
    for (const hero of hydrated.heroes) expect(hero.def).toBe(heroDefFor(hero.id, false));
  });
});

async function openRoom(MockPeer, save) {
  const host = createCoopSession({ PeerClass: MockPeer });
  host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY, teamLevel: 1, save });
  await flush();
  return host;
}

async function joinRaw(MockPeer, host, v) {
  const raw = new MockPeer();
  const received = [];
  const conn = raw.connect(`vpbr-${host.getState().room.code}`);
  conn.on('data', (msg) => received.push(msg));
  conn.on('open', () => conn.send({ type: 'hello', name: 'Old', v }));
  await flush();
  await new Promise((r) => setTimeout(r, 200));
  return received;
}

describe('net/coop variants in the room', () => {
  it('opens with the party heroes the host save has on a variant', async () => {
    const host = await openRoom(createMockPeerNetwork(), variantSave([KNIGHT, 'tide-warden', 'void-walker']));
    expect(host.getState().room.variantHeroIds).toEqual([KNIGHT, 'tide-warden']);
  });

  it('is empty with no save, a locked feature or no choice', async () => {
    const locked = variantSave();
    locked.features.skillVariants = false;
    for (const save of [undefined, locked, variantSave([])]) {
      const host = await openRoom(createMockPeerNetwork(), save);
      expect(host.getState().room.variantHeroIds).toEqual([]);
    }
  });

  it('refuses a protocol 3 guest only when the list is non-empty', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, variantSave());
    const received = await joinRaw(Net, host, 3);
    expect(received).toContainEqual({ type: 'error', key: 'coop.error.outdated' });
    expect(host.getState().room.players).toHaveLength(1);

    const Net2 = createMockPeerNetwork();
    const plain = await openRoom(Net2, variantSave([]));
    const ok = await joinRaw(Net2, plain, 3);
    expect(ok.some((m) => m.type === 'error')).toBe(false);
    expect(plain.getState().room.players).toHaveLength(2);
  });

  it('hostSetVariants is refused while an outdated guest is present, and leaves the list alone', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, variantSave([]));
    await joinRaw(Net, host, 3);
    expect(host.hostSetVariants(variantSave())).toEqual({ ok: false, reason: 'outdatedGuest' });
    expect(host.getState().room.variantHeroIds).toEqual([]);
    expect(host.hostSetVariants(variantSave([]))).toEqual({ ok: true });
  });

  it('hostSetVariants updates the list and syncs it to current guests', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, variantSave([]));
    const guest = createCoopSession({ PeerClass: Net });
    guest.joinRoom({ code: host.getState().room.code, name: 'Sam' });
    await flush();
    expect(host.hostSetVariants(variantSave([KNIGHT, 'dawn-priest']))).toEqual({ ok: true });
    await flush();
    expect(host.getState().room.variantHeroIds).toEqual([KNIGHT, 'dawn-priest']);
    expect(guest.getState().room.variantHeroIds).toEqual([KNIGHT, 'dawn-priest']);
  });

  it('hostSetParty recomputes the list for the new party and syncs it', async () => {
    const Net = createMockPeerNetwork();
    const save = variantSave([KNIGHT, 'dawn-priest']);
    const host = await openRoom(Net, save);
    const guest = createCoopSession({ PeerClass: Net });
    guest.joinRoom({ code: host.getState().room.code, name: 'Sam' });
    await flush();
    host.hostSetParty(PARTY.filter((id) => id !== KNIGHT), save);
    await flush();
    expect(host.getState().room.variantHeroIds).toEqual(['dawn-priest']);
    expect(guest.getState().room.variantHeroIds).toEqual(['dawn-priest']);
  });

  it('hostSetParty with an outdated guest turns variants off but still changes the party', async () => {
    const Net = createMockPeerNetwork();
    const host = await openRoom(Net, variantSave([]));
    await joinRaw(Net, host, 3);
    const party = [...PARTY].reverse();
    host.hostSetParty(party, variantSave());
    expect(host.getState().room.partyIds).toEqual(party);
    expect(host.getState().room.variantHeroIds).toEqual([]);
  });

  it('a non-host call is refused as notHost', () => {
    const host = createCoopSession({ PeerClass: createMockPeerNetwork() });
    expect(host.hostSetVariants(variantSave())).toEqual({ ok: false, reason: 'notHost' });
  });

  it('a guest drops unknown and duplicate ids from the room it receives', async () => {
    const Net = createMockPeerNetwork();
    const fakeHost = new Net('vpbr-ABCDE');
    fakeHost.on('connection', (conn) => {
      conn.on('data', () => conn.send({ type: 'roomSync', room: { code: 'ABCDE', players: [], partyIds: [], variantHeroIds: [KNIGHT, 'flame-swordsman', 'nobody', 7, KNIGHT] } }));
    });
    const guest = createCoopSession({ PeerClass: Net });
    guest.joinRoom({ code: 'ABCDE', name: 'Sam' });
    await flush();
    expect(guest.getState().room.variantHeroIds).toEqual([KNIGHT]);
  });
});
