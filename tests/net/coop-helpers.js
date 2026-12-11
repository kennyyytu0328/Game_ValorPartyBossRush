import { HEROES } from '../../src/data/heroes.js';
import { createBattle } from '../../src/engine/state.js';
import { PARTY_SIZE, buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';

export function makeSampleBattle(bossId = 'goblin-chief') {
  const save = createNewSave(1000);
  const partyIds = HEROES.filter((h) => save.heroes[h.id]?.unlocked).slice(0, PARTY_SIZE).map((h) => h.id);
  return createBattle(buildBattleConfig({ save, bossId, partyIds, seed: 42 }));
}

// Minimal in-memory PeerJS mock for testing full Host <-> Guest room lifecycle
export function createMockPeerNetwork() {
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

export const flush = () => new Promise((r) => setTimeout(r, 15));
