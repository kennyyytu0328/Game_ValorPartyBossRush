// WebRTC Co-op session manager built on PeerJS (Host-Authoritative star topology).
// Runs purely in the browser (works on GitHub Pages; auto-uses LAN direct ICE on same Wi-Fi).
import { t } from '../i18n/index.js';
import { COMBO_BY_ID } from '../data/combos.js';
import { DEFAULT_FORMATION_ID, FORMATION_BY_ID } from '../data/formations.js';
import { resolveFormationId } from '../game/party.js';
import { DIFFICULTY_NORMAL } from '../data/hard.js';
import { normalizeDifficulty } from '../game/difficulty.js';
import {
  checkHostDifficulty, cleanVariantIds, finaleRoomRefusal, helloVersion, joinRefusal, variantIdsFor, variantsRefusal,
} from './coop-difficulty.js';
import { Peer } from './vendor/peerjs.js';
import {
  PLAYER_COLORS,
  PING_DEFS,
  PROTOCOL_VERSION,
  canPlayerControlHero,
  generateRoomCode,
  normalizeRoomCode,
  roomPeerId,
  sanitizeAssignments,
} from './protocol.js';

// The only engine commands a guest may send; anything else (setFormation, unknown types) is dropped.
const VALOR_CMD_TYPES = ['valorPrep', 'valorStrike', 'valorCancel'];
const GUEST_CMD_TYPES = new Set(['cast', 'combo', 'comboPrep', 'comboCancel', 'focus', ...VALOR_CMD_TYPES]);
const OUTDATED_REFUSAL = { ok: false, reason: 'coop.error.outdated' };
const CONNECT_TIMEOUT_MS = 12000;
const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

function pickColor(players) {
  const used = new Set(players.map((p) => p.color));
  return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[players.length % PLAYER_COLORS.length];
}

function firstUnclaimedHero(partyIds, assignments) {
  return partyIds.find((id) => !assignments[id]) ?? null;
}

export function createCoopSession({ PeerClass = Peer } = {}) {
  let peer = null;
  let role = null; // 'host' | 'guest' | null
  let status = 'idle'; // 'idle' | 'connecting' | 'connected' | 'error'
  let error = null; // { key, params } of the last failure; the UI renders it with t()
  let myId = null;
  let myName = '';
  let room = null;
  let battlePlayerIds = new Set(); // humans who were in the room when the battle began

  // Host holds map<peerId, DataConnection>; Guest holds single hostConn.
  const guestConns = new Map();
  let hostConn = null;
  let connectTimer = null;

  const listeners = new Set();

  function emit(event) {
    for (const fn of [...listeners]) {
      try {
        fn(event);
      } catch {
        /* listener isolation */
      }
    }
  }

  function snapshot() {
    return {
      role,
      status,
      error: error ? { ...error } : null,
      myId,
      myName,
      isHost: role === 'host',
      isGuest: role === 'guest',
      active: status === 'connected' && Boolean(room),
      room: room ? {
        ...room,
        players: room.players.map((p) => ({ ...p })),
        partyIds: [...room.partyIds],
        assignments: { ...room.assignments },
      } : null,
    };
  }

  function broadcast(msg, excludeId = null) {
    for (const [pid, conn] of guestConns.entries()) {
      if (pid === excludeId || !conn.open) continue;
      try { conn.send(msg); } catch { /* ignore broken pipe */ }
    }
  }

  function syncRoomToAll() {
    if (!room) return;
    broadcast({ type: 'roomSync', room });
    emit({ type: 'roomUpdate', state: snapshot() });
  }

  function clearTimer() {
    if (connectTimer !== null) {
      clearTimeout(connectTimer);
      connectTimer = null;
    }
  }

  // Failures travel as keys, never finished text: each player renders them in their own language.
  function fail(key, params, type = 'error') {
    status = 'error';
    error = params ? { key, params } : { key };
    emit({ type, ...error, state: snapshot() });
  }

  function teardownPeer() {
    clearTimer();
    for (const conn of guestConns.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    guestConns.clear();
    if (hostConn) {
      try { hostConn.close(); } catch { /* ignore */ }
      hostConn = null;
    }
    if (peer) {
      try { peer.destroy(); } catch { /* ignore */ }
      peer = null;
    }
  }

  function leave(silent = false) {
    teardownPeer();
    role = null;
    status = 'idle';
    error = null;
    myId = null;
    room = null;
    battlePlayerIds = new Set();
    if (!silent) emit({ type: 'left', state: snapshot() });
  }

  function handleHostClaim(playerId, heroId, forceClear = false) {
    if (!room || !room.partyIds.includes(heroId)) return;
    const current = room.assignments[heroId] ?? null;
    if (forceClear && playerId === room.hostId) {
      room.assignments[heroId] = null;
    } else if (current === playerId) {
      room.assignments[heroId] = null;
    } else if (current === null) {
      room.assignments[heroId] = playerId;
    } else {
      return;
    }
    syncRoomToAll();
  }

  function handleGuestMessage(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    const pid = conn.peer;

    if (msg.type === 'hello') {
      // Clients always send a name (they fill a default before `hello`); this numbered fallback
      // ("Player 2" / "冒險者2", in the host's language) only covers a missing one.
      const cleanName = String(msg.name ?? '').trim().slice(0, 12)
        || t('coop.defaultName.numbered', { n: room.players.length + 1 });
      if (!room.players.some((p) => p.id === pid)) {
        const refusal = joinRefusal(room, helloVersion(msg));
        if (refusal) {
          try { conn.send({ type: 'error', key: refusal }); } catch { /* ignore */ }
          setTimeout(() => { try { conn.close(); } catch { /* ignore */ } }, 150);
          return;
        }
        room.players.push({ id: pid, name: cleanName, color: pickColor(room.players), isHost: false, v: helloVersion(msg) });
        const freeHero = firstUnclaimedHero(room.partyIds, room.assignments);
        if (freeHero) room.assignments[freeHero] = pid;
        emit({ type: 'notice', key: 'coop.joined', params: { name: cleanName } });
      }
      syncRoomToAll();
      return;
    }

    if (msg.type === 'claimHero') {
      if (room.status === 'lobby') handleHostClaim(pid, msg.heroId);
      return;
    }

    if (msg.type === 'battleCmd' && msg.cmd) {
      const { cmd } = msg;
      if (!GUEST_CMD_TYPES.has(cmd.type)) return;
      if (cmd.type === 'cast') {
        if (!canPlayerControlHero(room.assignments, pid, cmd.heroId, false)) return;
      } else if (cmd.type === 'combo' || cmd.type === 'comboPrep' || cmd.type === 'comboCancel') {
        const combo = COMBO_BY_ID[cmd.comboId];
        if (!combo || !combo.heroes.some((id) => canPlayerControlHero(room.assignments, pid, id, false))) return;
        if (cmd.type === 'comboPrep') {
          emit({ type: 'remoteCmd', playerId: pid, cmd: { ...cmd, playerId: pid } });
          return;
        }
      }
      if (VALOR_CMD_TYPES.includes(cmd.type)) {
        if (room?.status !== 'battle' || !battlePlayerIds.has(pid)) return;
        emit({ type: 'remoteCmd', playerId: pid, cmd: { ...cmd, playerId: pid } });
        return;
      }
      emit({ type: 'remoteCmd', playerId: pid, cmd });
      return;
    }

    if (msg.type === 'ping' && msg.pingId) {
      const sender = room.players.find((p) => p.id === pid);
      const pingDef = PING_DEFS.find((x) => x.id === msg.pingId);
      if (!sender || !pingDef) return;
      const payload = { type: 'ping', from: sender.name, color: sender.color, pingId: pingDef.id };
      broadcast(payload);
      emit(payload);
    }
  }

  function attachGuestConn(conn) {
    guestConns.set(conn.peer, conn);
    conn.on('data', (msg) => handleGuestMessage(conn, msg));
    conn.on('close', () => {
      guestConns.delete(conn.peer);
      if (!room) return;
      const leaving = room.players.find((p) => p.id === conn.peer);
      room.players = room.players.filter((p) => p.id !== conn.peer);
      room.assignments = sanitizeAssignments(room.partyIds, room.assignments, room.players.map((p) => p.id));
      if (leaving) {
        const key = room.status === 'battle' ? 'coop.leftAI' : 'coop.left';
        emit({ type: 'notice', key, params: { name: leaving.name } });
      }
      syncRoomToAll();
    });
    conn.on('error', () => {
      try { conn.close(); } catch { /* ignore */ }
    });
  }

  function cleanComboIds(ids) {
    return Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string'))] : [];
  }

  // Hard at room creation follows the same rule as switching later: it needs the host's save and a Normal clear.
  function openingDifficulty(bossId, difficulty, save) {
    const check = checkHostDifficulty({ bossId, players: [] }, difficulty, save);
    return check.ok ? check.difficulty : DIFFICULTY_NORMAL;
  }

  function hostRoom({
    name, bossId, partyIds, teamLevel = 1, formationId = DEFAULT_FORMATION_ID, unlockedCombos = [], attempt = 0,
    difficulty = DIFFICULTY_NORMAL, save = null,
  }) {
    leave(true);
    role = 'host';
    status = 'connecting';
    error = null;
    myName = String(name ?? '').trim().slice(0, 12) || t('coop.defaultName.host');
    const code = generateRoomCode();
    emit({ type: 'status', state: snapshot() });

    let p;
    try {
      p = new PeerClass(roomPeerId(code), PEER_OPTIONS);
    } catch {
      fail('coop.error.webrtc');
      return;
    }
    peer = p;

    connectTimer = setTimeout(() => {
      if (status !== 'connecting') return;
      teardownPeer();
      fail('coop.error.signalTimeout');
    }, CONNECT_TIMEOUT_MS);

    p.on('open', (id) => {
      clearTimer();
      myId = id;
      status = 'connected';
      const assignments = {};
      for (const hid of partyIds) assignments[hid] = null;
      if (partyIds[0]) assignments[partyIds[0]] = id;
      room = {
        code,
        hostId: id,
        players: [{ id, name: myName, color: PLAYER_COLORS[0], isHost: true, v: PROTOCOL_VERSION }],
        bossId,
        difficulty: openingDifficulty(bossId, difficulty, save),
        partyIds: [...partyIds],
        assignments,
        status: 'lobby',
        hostTeamLevel: teamLevel,
        // null = the host has no formations to offer (guests then show no readout at all)
        formationId: formationId === null || FORMATION_BY_ID[formationId] ? formationId : DEFAULT_FORMATION_ID,
        // 房主解鎖的守護連攜:大廳顯示用;戰鬥中以房主引擎的狀態為準
        unlockedCombos: cleanComboIds(unlockedCombos),
        // 房主選了替代小技能的英雄:客人用這份清單顯示,戰鬥中以房主引擎的狀態為準
        variantHeroIds: variantIdsFor(save, partyIds),
      };
      emit({ type: 'roomUpdate', state: snapshot() });
    });

    p.on('connection', (conn) => {
      if (status !== 'connected') {
        try { conn.close(); } catch { /* ignore */ }
        return;
      }
      attachGuestConn(conn);
    });

    p.on('error', (err) => {
      if (err?.type === 'unavailable-id' && attempt < 3) {
        hostRoom({
          name: myName, bossId, partyIds, teamLevel, formationId, unlockedCombos, difficulty, save, attempt: attempt + 1,
        });
        return;
      }
      clearTimer();
      if (err?.type === 'network' || err?.type === 'server-error') fail('coop.error.server');
      else fail('coop.error.hostGeneric', { type: err?.type ?? 'unknown' });
    });
  }

  function handleHostMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'error') {
      // Only our own error keys are rendered; anything else from the wire becomes the generic failure.
      const known = typeof msg.key === 'string' && msg.key.startsWith('coop.error.') && t(msg.key) !== msg.key;
      teardownPeer();
      fail(known ? msg.key : 'coop.error.joinFailed');
      return;
    }
    if (msg.type === 'roomSync' && msg.room) {
      clearTimer();
      status = 'connected';
      room = { ...msg.room, variantHeroIds: cleanVariantIds(msg.room.variantHeroIds) };
      emit({ type: 'roomUpdate', state: snapshot() });
      return;
    }
    if (msg.type === 'battleStart') {
      if (room) room.status = 'battle';
      emit({ type: 'battleStart', snap: msg.snap, bossId: msg.bossId, speed: msg.speed ?? 1 });
      return;
    }
    if (msg.type === 'battleTick') {
      emit({ type: 'battleTick', snap: msg.snap, events: msg.events ?? [], paused: Boolean(msg.paused), speed: msg.speed ?? 1 });
      return;
    }
    if (msg.type === 'battleControl') {
      emit({ type: 'battleControl', paused: Boolean(msg.paused), speed: msg.speed ?? 1 });
      return;
    }
    if (msg.type === 'battleEnd') {
      if (room) room.status = 'result';
      emit({
        type: 'battleEnd', snap: msg.snap, result: msg.result, stars: msg.stars, bossId: msg.bossId, difficulty: normalizeDifficulty(msg.difficulty),
      });
      return;
    }
    if (msg.type === 'returnToLobby') {
      if (room) room.status = 'lobby';
      emit({ type: 'returnToLobby', state: snapshot() });
      return;
    }
    if (msg.type === 'ping' && PING_DEFS.some((x) => x.id === msg.pingId)) {
      emit(msg);
    }
  }

  function joinRoom({ code, name }) {
    const cleanCode = normalizeRoomCode(code);
    if (cleanCode.length < 4) {
      fail('coop.error.badCode');
      return;
    }
    leave(true);
    role = 'guest';
    status = 'connecting';
    error = null;
    myName = String(name ?? '').trim().slice(0, 12) || t('coop.defaultName.guest');
    emit({ type: 'status', state: snapshot() });

    let p;
    try {
      p = new PeerClass(undefined, PEER_OPTIONS);
    } catch {
      fail('coop.error.webrtc');
      return;
    }
    peer = p;

    connectTimer = setTimeout(() => {
      if (status !== 'connecting') return;
      teardownPeer();
      fail('coop.error.roomNotFound');
    }, CONNECT_TIMEOUT_MS);

    p.on('open', (id) => {
      myId = id;
      const conn = p.connect(roomPeerId(cleanCode), { reliable: true });
      hostConn = conn;
      conn.on('open', () => {
        conn.send({ type: 'hello', name: myName, v: PROTOCOL_VERSION });
      });
      conn.on('data', handleHostMessage);
      conn.on('close', () => {
        if (status === 'idle') return;
        const wasConnected = status === 'connected';
        leave(true);
        fail(wasConnected ? 'coop.error.hostClosed' : 'coop.error.cannotConnect', undefined, 'disconnected');
      });
      conn.on('error', () => {
        clearTimer();
        fail('coop.error.linkLost');
      });
    });

    p.on('error', (err) => {
      clearTimer();
      if (err?.type === 'peer-unavailable') fail('coop.error.noSuchRoom');
      else fail('coop.error.guestGeneric', { type: err?.type ?? 'unknown' });
    });
  }

  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getState: snapshot,
    hostRoom,
    joinRoom,
    leave,

    // Refused (room unchanged) when the boss needs protocol 5 and a guest below it is present.
    hostSetBoss(bossId) {
      if (role !== 'host' || !room) return { ok: false, reason: 'notHost' };
      if (room.bossId === bossId) return { ok: true };
      if (finaleRoomRefusal(bossId, room.partyIds, room.players)) return OUTDATED_REFUSAL;
      room.bossId = bossId;
      room.difficulty = DIFFICULTY_NORMAL;
      syncRoomToAll();
      return { ok: true };
    },

    hostSetDifficulty(difficulty, save) {
      if (role !== 'host' || !room) return { ok: false, reason: 'locked' };
      const check = checkHostDifficulty(room, difficulty, save);
      if (!check.ok) return check;
      room.difficulty = check.difficulty;
      syncRoomToAll();
      return { ok: true };
    },

    // Resolved against the host's save, exactly as the battle will: an id the save does not own becomes balanced.
    hostSetFormation(formationId, save) {
      if (role !== 'host' || !room || !FORMATION_BY_ID[formationId]) return;
      room.formationId = resolveFormationId(save, formationId);
      syncRoomToAll();
    },

    hostSetUnlockedCombos(ids) {
      if (role !== 'host' || !room) return;
      const next = cleanComboIds(ids);
      if (next.join() === (room.unlockedCombos ?? []).join()) return;
      room.unlockedCombos = next;
      syncRoomToAll();
    },

    // Variants follow the new party; with an outdated guest present they go off for the room instead of blocking the change.
    // A party that adds the swamp jaguar is refused (room unchanged) while a guest below protocol 5 is present.
    hostSetParty(partyIds, save = null) {
      if (role !== 'host' || !room) return { ok: false, reason: 'notHost' };
      if (finaleRoomRefusal(room.bossId, partyIds, room.players)) return OUTDATED_REFUSAL;
      room.partyIds = [...partyIds];
      const next = variantIdsFor(save, room.partyIds);
      room.variantHeroIds = variantsRefusal(next, room.players) ? [] : next;
      room.assignments = sanitizeAssignments(room.partyIds, room.assignments, room.players.map((p) => p.id));
      syncRoomToAll();
      return { ok: true };
    },

    // Recomputed from the host's save after a lobby pick or a party change; refused if it would strand an old client.
    hostSetVariants(save) {
      if (role !== 'host' || !room) return { ok: false, reason: 'notHost' };
      const next = variantIdsFor(save, room.partyIds);
      if (variantsRefusal(next, room.players)) return { ok: false, reason: 'outdatedGuest' };
      if (next.join() !== (room.variantHeroIds ?? []).join()) {
        room.variantHeroIds = next;
        syncRoomToAll();
      }
      return { ok: true };
    },

    claimHero(heroId, forceClear = false) {
      if (!room) return;
      if (role === 'host') {
        handleHostClaim(myId, heroId, forceClear);
      } else if (role === 'guest' && hostConn?.open) {
        hostConn.send({ type: 'claimHero', heroId });
      }
    },

    // Ids of the battle's human players that are still connected (a rejoiner never counts)
    getBattleHumanIds() {
      return room ? room.players.filter((p) => battlePlayerIds.has(p.id)).map((p) => p.id) : [];
    },

    hostStartBattle(snap, speed = 1) {
      if (role !== 'host' || !room) return;
      room.status = 'battle';
      battlePlayerIds = new Set(room.players.map((p) => p.id));
      broadcast({ type: 'battleStart', snap, bossId: room.bossId, speed });
      emit({ type: 'roomUpdate', state: snapshot() });
    },

    hostSendTick(snap, events, { paused = false, speed = 1 } = {}) {
      if (role !== 'host' || !room) return;
      broadcast({ type: 'battleTick', snap, events, paused, speed });
    },

    hostSendControl({ paused = false, speed = 1 }) {
      if (role !== 'host' || !room) return;
      broadcast({ type: 'battleControl', paused, speed });
    },

    hostSendBattleEnd({ snap, result, stars, bossId, difficulty }) {
      if (role !== 'host' || !room) return;
      room.status = 'result';
      broadcast({ type: 'battleEnd', snap, result, stars, bossId, difficulty: normalizeDifficulty(difficulty) });
    },

    hostReturnToLobby() {
      if (role !== 'host' || !room) return;
      room.status = 'lobby';
      battlePlayerIds = new Set();
      broadcast({ type: 'returnToLobby' });
      syncRoomToAll();
    },

    sendBattleCmd(cmd) {
      if (role === 'guest' && hostConn?.open) {
        hostConn.send({ type: 'battleCmd', cmd });
      }
    },

    sendPing(pingId) {
      const pingDef = PING_DEFS.find((x) => x.id === pingId);
      if (!room || !pingDef) return;
      if (role === 'host') {
        const me = room.players.find((p) => p.id === myId);
        const payload = { type: 'ping', from: me?.name ?? myName, color: me?.color ?? PLAYER_COLORS[0], pingId: pingDef.id };
        broadcast(payload);
        emit(payload);
      } else if (role === 'guest' && hostConn?.open) {
        hostConn.send({ type: 'ping', pingId });
      }
    },
  };
}
