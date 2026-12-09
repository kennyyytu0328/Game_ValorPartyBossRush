// WebRTC Co-op session manager built on PeerJS (Host-Authoritative star topology).
// Runs purely in the browser (works on GitHub Pages; auto-uses LAN direct ICE on same Wi-Fi).
import { COMBO_BY_ID } from '../data/combos.js';
import { DEFAULT_FORMATION_ID, FORMATION_BY_ID } from '../data/formations.js';
import { resolveFormationId } from '../game/party.js';
import { Peer } from './vendor/peerjs.js';
import {
  PLAYER_COLORS,
  QUICK_PINGS,
  canPlayerControlHero,
  generateRoomCode,
  normalizeRoomCode,
  roomPeerId,
  sanitizeAssignments,
} from './protocol.js';

const MAX_PLAYERS = 5;
// The only engine commands a guest may send; anything else (setFormation, unknown types) is dropped.
const GUEST_CMD_TYPES = new Set(['cast', 'combo', 'comboPrep', 'comboCancel', 'focus']);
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
  let errorText = '';
  let myId = null;
  let myName = '';
  let room = null;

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
      errorText,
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
    errorText = '';
    myId = null;
    room = null;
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
      const cleanName = String(msg.name ?? '').trim().slice(0, 12) || `冒險者${room.players.length + 1}`;
      if (!room.players.some((p) => p.id === pid)) {
        if (room.players.length >= MAX_PLAYERS) {
          try { conn.send({ type: 'error', message: '房間已滿（最多 5 人）' }); } catch { /* ignore */ }
          setTimeout(() => { try { conn.close(); } catch { /* ignore */ } }, 150);
          return;
        }
        room.players.push({ id: pid, name: cleanName, color: pickColor(room.players), isHost: false });
        const freeHero = firstUnclaimedHero(room.partyIds, room.assignments);
        if (freeHero) room.assignments[freeHero] = pid;
        emit({ type: 'notice', text: `${cleanName} 加入了房間！` });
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
      emit({ type: 'remoteCmd', playerId: pid, cmd });
      return;
    }

    if (msg.type === 'ping' && msg.pingId) {
      const sender = room.players.find((p) => p.id === pid);
      const pingDef = QUICK_PINGS.find((x) => x.id === msg.pingId);
      if (!sender || !pingDef) return;
      const payload = { type: 'ping', from: sender.name, color: sender.color, label: pingDef.label };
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
        const suffix = room.status === 'battle' ? '，英雄已由 AI 接手' : '';
        emit({ type: 'notice', text: `${leaving.name} 離開了房間${suffix}` });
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

  function hostRoom({
    name, bossId, partyIds, teamLevel = 1, formationId = DEFAULT_FORMATION_ID, unlockedCombos = [], attempt = 0,
  }) {
    leave(true);
    role = 'host';
    status = 'connecting';
    errorText = '';
    myName = String(name ?? '').trim().slice(0, 12) || '房主';
    const code = generateRoomCode();
    emit({ type: 'status', state: snapshot() });

    let p;
    try {
      p = new PeerClass(roomPeerId(code), PEER_OPTIONS);
    } catch (err) {
      status = 'error';
      errorText = '無法啟動 WebRTC 連線服務';
      emit({ type: 'error', text: errorText, state: snapshot() });
      return;
    }
    peer = p;

    connectTimer = setTimeout(() => {
      if (status !== 'connecting') return;
      teardownPeer();
      status = 'error';
      errorText = '連線信令伺服器逾時，請確認網路狀態後重試';
      emit({ type: 'error', text: errorText, state: snapshot() });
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
        players: [{ id, name: myName, color: PLAYER_COLORS[0], isHost: true }],
        bossId,
        partyIds: [...partyIds],
        assignments,
        status: 'lobby',
        hostTeamLevel: teamLevel,
        // null = the host has no formations to offer (guests then show no readout at all)
        formationId: formationId === null || FORMATION_BY_ID[formationId] ? formationId : DEFAULT_FORMATION_ID,
        // 房主解鎖的守護連攜:大廳顯示用;戰鬥中以房主引擎的狀態為準
        unlockedCombos: cleanComboIds(unlockedCombos),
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
          name: myName, bossId, partyIds, teamLevel, formationId, unlockedCombos, attempt: attempt + 1,
        });
        return;
      }
      clearTimer();
      status = 'error';
      errorText = err?.type === 'network' || err?.type === 'server-error'
        ? '無法連上配對伺服器，請稍後再試'
        : `連線發生錯誤（${err?.type ?? 'unknown'}）`;
      emit({ type: 'error', text: errorText, state: snapshot() });
    });
  }

  function handleHostMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'error') {
      errorText = msg.message || '無法加入房間';
      status = 'error';
      teardownPeer();
      emit({ type: 'error', text: errorText, state: snapshot() });
      return;
    }
    if (msg.type === 'roomSync' && msg.room) {
      clearTimer();
      status = 'connected';
      room = msg.room;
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
      emit({ type: 'battleEnd', snap: msg.snap, result: msg.result, stars: msg.stars, bossId: msg.bossId });
      return;
    }
    if (msg.type === 'returnToLobby') {
      if (room) room.status = 'lobby';
      emit({ type: 'returnToLobby', state: snapshot() });
      return;
    }
    if (msg.type === 'ping') {
      emit(msg);
    }
  }

  function joinRoom({ code, name }) {
    const cleanCode = normalizeRoomCode(code);
    if (cleanCode.length < 4) {
      status = 'error';
      errorText = '請輸入正確的房間代碼';
      emit({ type: 'error', text: errorText, state: snapshot() });
      return;
    }
    leave(true);
    role = 'guest';
    status = 'connecting';
    errorText = '';
    myName = String(name ?? '').trim().slice(0, 12) || '隊友';
    emit({ type: 'status', state: snapshot() });

    let p;
    try {
      p = new PeerClass(undefined, PEER_OPTIONS);
    } catch {
      status = 'error';
      errorText = '無法啟動 WebRTC 連線服務';
      emit({ type: 'error', text: errorText, state: snapshot() });
      return;
    }
    peer = p;

    connectTimer = setTimeout(() => {
      if (status !== 'connecting') return;
      teardownPeer();
      status = 'error';
      errorText = '找不到該房間或連線逾時，請確認房號是否正確';
      emit({ type: 'error', text: errorText, state: snapshot() });
    }, CONNECT_TIMEOUT_MS);

    p.on('open', (id) => {
      myId = id;
      const conn = p.connect(roomPeerId(cleanCode), { reliable: true });
      hostConn = conn;
      conn.on('open', () => {
        conn.send({ type: 'hello', name: myName });
      });
      conn.on('data', handleHostMessage);
      conn.on('close', () => {
        if (status === 'idle') return;
        const wasConnected = status === 'connected';
        leave(true);
        status = 'error';
        errorText = wasConnected ? '房主已關閉房間或斷線' : '無法連線至該房間';
        emit({ type: 'disconnected', text: errorText, state: snapshot() });
      });
      conn.on('error', () => {
        clearTimer();
        status = 'error';
        errorText = '與房主的連線中斷';
        emit({ type: 'error', text: errorText, state: snapshot() });
      });
    });

    p.on('error', (err) => {
      clearTimer();
      status = 'error';
      errorText = err?.type === 'peer-unavailable'
        ? '找不到這個房號，請確認房主已開房'
        : `連線失敗（${err?.type ?? 'unknown'}）`;
      emit({ type: 'error', text: errorText, state: snapshot() });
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

    hostSetBoss(bossId) {
      if (role !== 'host' || !room) return;
      room.bossId = bossId;
      syncRoomToAll();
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

    hostSetParty(partyIds) {
      if (role !== 'host' || !room) return;
      room.partyIds = [...partyIds];
      room.assignments = sanitizeAssignments(room.partyIds, room.assignments, room.players.map((p) => p.id));
      syncRoomToAll();
    },

    claimHero(heroId, forceClear = false) {
      if (!room) return;
      if (role === 'host') {
        handleHostClaim(myId, heroId, forceClear);
      } else if (role === 'guest' && hostConn?.open) {
        hostConn.send({ type: 'claimHero', heroId });
      }
    },

    hostStartBattle(snap, speed = 1) {
      if (role !== 'host' || !room) return;
      room.status = 'battle';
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

    hostSendBattleEnd({ snap, result, stars, bossId }) {
      if (role !== 'host' || !room) return;
      room.status = 'result';
      broadcast({ type: 'battleEnd', snap, result, stars, bossId });
    },

    hostReturnToLobby() {
      if (role !== 'host' || !room) return;
      room.status = 'lobby';
      broadcast({ type: 'returnToLobby' });
      syncRoomToAll();
    },

    sendBattleCmd(cmd) {
      if (role === 'guest' && hostConn?.open) {
        hostConn.send({ type: 'battleCmd', cmd });
      }
    },

    sendPing(pingId) {
      const pingDef = QUICK_PINGS.find((x) => x.id === pingId);
      if (!room || !pingDef) return;
      if (role === 'host') {
        const me = room.players.find((p) => p.id === myId);
        const payload = { type: 'ping', from: me?.name ?? myName, color: me?.color ?? PLAYER_COLORS[0], label: pingDef.label };
        broadcast(payload);
        emit(payload);
      } else if (role === 'guest' && hostConn?.open) {
        hostConn.send({ type: 'ping', pingId });
      }
    },
  };
}
