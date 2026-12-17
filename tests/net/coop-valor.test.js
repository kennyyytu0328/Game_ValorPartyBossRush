import { describe, expect, it } from 'vitest';
import { createCoopSession } from '../../src/net/coop.js';
import { makeHostCommandProvider, withValorConfirm } from '../../src/ui/screens/battle.js';
import { createMockPeerNetwork, flush, makeSampleBattle } from './coop-helpers.js';

const PARTY = ['guardian', 'cleric', 'ranger', 'mage', 'assassin'];

async function hostWithGuest() {
  const MockPeer = createMockPeerNetwork();
  const host = createCoopSession({ PeerClass: MockPeer });
  const guest = createCoopSession({ PeerClass: MockPeer });
  host.hostRoom({ name: 'Host', bossId: 'stone-golem', partyIds: PARTY, teamLevel: 3 });
  await flush();
  guest.joinRoom({ code: host.getState().room.code, name: 'Guest' });
  await flush();
  return { MockPeer, host, guest };
}

function collect(host) {
  const received = [];
  host.subscribe((ev) => { if (ev.type === 'remoteCmd') received.push(ev.cmd.type); });
  return received;
}

describe('net/coop valor command gating', () => {
  it('drops valor commands from a peer that is not one of the battle players', async () => {
    const { MockPeer, host, guest } = await hostWithGuest();
    const received = collect(host);
    host.hostStartBattle({}, 1);
    const late = createCoopSession({ PeerClass: MockPeer });
    late.joinRoom({ code: host.getState().room.code, name: 'Late' });
    await flush();
    late.sendBattleCmd({ type: 'valorPrep' });
    guest.sendBattleCmd({ type: 'valorPrep' });
    await flush();
    expect(received).toEqual(['valorPrep']);
  });

  it('drops valor commands while the room is not in battle', async () => {
    const { host, guest } = await hostWithGuest();
    const received = collect(host);
    guest.sendBattleCmd({ type: 'valorPrep' });
    await flush();
    expect(received).toEqual([]);
  });

  it('counts only the battle players that are still connected', async () => {
    const { MockPeer, host, guest } = await hostWithGuest();
    host.hostStartBattle({}, 1);
    expect(host.getBattleHumanIds()).toHaveLength(2);
    guest.leave();
    await flush();
    expect(host.getBattleHumanIds()).toHaveLength(1);
    const again = createCoopSession({ PeerClass: MockPeer });
    again.joinRoom({ code: host.getState().room.code, name: 'Again' });
    await flush();
    expect(host.getState().room.players).toHaveLength(2);
    expect(host.getBattleHumanIds()).toHaveLength(1);
  });
});

describe('ui/battle host glue for valor', () => {
  it('needsConfirm follows the human count at battle start', () => {
    expect(withValorConfirm({ valor: { enabled: true } }, 2).valor.needsConfirm).toBe(true);
    expect(withValorConfirm({ valor: { enabled: true } }, 1).valor.needsConfirm).toBe(false);
  });

  it('the AI partner confirms again after a drop, even if the guest rejoins into the lobby', () => {
    let ids = ['host', 'g1'];
    const app = { coop: { getState: () => ({ room: { assignments: {}, players: [{}, {}, {}] }, myId: 'host' }), getBattleHumanIds: () => ids } };
    const state = { ...makeSampleBattle(), valor: { gauge: 100, max: 100, used: false, needsConfirm: true, prep: { playerId: 'host', remaining: 4 }, fullAt: 1 } };
    const provider = makeHostCommandProvider({ app, save: null });
    const confirms = () => provider(state).filter((c) => c.type === 'valorStrike');
    expect(confirms()).toEqual([]);
    ids = ['host'];
    expect(confirms()).toEqual([{ type: 'valorStrike', playerId: 'ai' }]);
  });
});
