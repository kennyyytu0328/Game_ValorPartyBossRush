// Co-op Multiplayer Lobby screen: Host/Join via WebRTC (PeerJS), pick boss & party, claim heroes.
import { BOSSES, BOSS_BY_ID } from '../../data/bosses.js';
import { availableCombos, combosForHero } from '../../data/combos.js';
import { HEROES, HERO_BY_ID } from '../../data/heroes.js';
import { RESPONSE_LABEL, ROLE_LABEL, ROLE_ROW } from '../../data/vocab.js';
import { DEFAULT_FORMATION_ID } from '../../data/formations.js';
import { PARTY_SIZE, resolveFormationId, usableLastParty } from '../../game/party.js';
import { formationsUnlocked, isBossUnlocked } from '../../game/progression.js';
import { createNewSave } from '../../save/schema.js';
import { normalizeRoomCode } from '../../net/protocol.js';
import { clear, h } from '../dom.js';
import { formationPicker, formationReadout } from '../formation-view.js';
import { portrait } from '../portrait.js';
import { activeComboModel } from '../view-models.js';

const NAME_STORAGE_KEY = 'vpbr_coop_name';
const ROW_LABEL = { front: '前排', back: '後排' };

function weaknessText(boss) {
  const phys = Math.round((boss.base.mitigation.physical ?? 0) * 100);
  const mag = Math.round((boss.base.mitigation.magic ?? 0) * 100);
  const diff = phys - mag;
  const hasMinions = Object.keys(boss.minions ?? {}).length > 0;
  const minionNote = hasMinions ? '（小怪不挑傷害類型，照常帶範圍技能清場即可！）' : '';
  if (diff >= 10) return `✨ 魔王本體怕魔法攻擊！帶法師打最痛${minionNote}`;
  if (diff <= -10) return `⚔ 魔王本體怕物理攻擊！帶戰士、刺客或射手打最痛${minionNote}`;
  return '⚖ 物理和魔法打魔王都有效，自由挑選喜歡的輸出隊友！';
}

function missingRequiredForParty(boss, partyIds) {
  const have = new Set(
    partyIds.flatMap((id) => (HERO_BY_ID[id]?.skills ?? []).flatMap((s) => s.responds ?? [])),
  );
  return (boss.info?.required ?? []).filter((r) => !have.has(r));
}

function heroSkillSummary(hero) {
  if (!hero) return '';
  const [s, u] = hero.skills;
  return `小招「${s.name}」：${s.desc}｜大招「${u.name}」：${u.desc}`;
}

function renderBossBrief(boss, room) {
  const info = boss.info;
  if (!info) return null;
  const roles = info.recommendedRoles.map((r) => ROLE_LABEL[r]).join('、');
  const required = info.required.map((r) => RESPONSE_LABEL[r]).join('、');
  const missing = missingRequiredForParty(boss, room.partyIds).map((r) => RESPONSE_LABEL[r]);
  const lowLv = (room.hostTeamLevel ?? 1) < boss.recommendedLevel;
  return h('div', { class: 'coop-boss-brief' },
    h('div', { class: 'coop-boss-brief-head' },
      h('strong', { text: `📖 ${boss.stage} ${boss.name} 攻略提示（建議 Lv ${boss.recommendedLevel}）` }),
      lowLv ? h('span', { class: 'warn', text: `⚠ 房主目前 Lv ${room.hostTeamLevel}，可能偏硬` }) : null),
    h('div', { class: 'coop-boss-weakness', text: weaknessText(boss) }),
    h('div', { class: 'coop-boss-meta' },
      h('span', { text: `推薦職業：${roles}` }),
      h('span', { text: `必備能力：${required}` })),
    h('ul', { class: 'coop-boss-tips' },
      ...info.traits.map((t) => h('li', { text: t })),
      ...info.tips.map((t) => h('li', { text: `💡 ${t}` }))),
    missing.length > 0
      ? h('p', { class: 'coop-missing-warn', text: `⚠ 目前出戰陣容還缺「${missing.join('、')}」，建議房主換人補上！` })
      : null);
}

function renderComboSummary(room) {
  const unlocked = room.unlockedCombos ?? [];
  const model = activeComboModel(room.partyIds, unlocked);
  if (!model) {
    return h('p', {
      class: 'coop-combo-hint',
      text: '💡 連攜小提示：搭配特定輸出搭檔（例如 烈焰劍士＋星辰魔導師、星辰魔導師＋寒冰女皇、暗影刀客＋疾雷雙刃）即可在戰鬥中發動連攜絕招！',
    });
  }
  const hasTwoHumanCombo = availableCombos(room.partyIds, unlocked).some((c) => {
    const [a, b] = c.heroes.map((id) => room.assignments[id] ?? null);
    return a && b && a !== b;
  });
  const items = model.items.map((item) => h('div', { class: item.locked ? 'party-combo-item is-locked' : 'party-combo-item', text: item.text }));
  return h('div', { class: 'party-combos' },
    h('span', { class: 'party-combos-title', text: model.title }),
    ...items,
    hasTwoHumanCombo
      ? h('div', { class: 'coop-combo-partner-note', text: '🤝 雙人聯手：雙方大招轉好時，一人先按「連攜」，隊友接著按就會立刻合體爆發！' })
      : null);
}

function renderHeroTip(heroId) {
  const hero = HERO_BY_ID[heroId];
  if (!hero) return null;
  const tags = [...new Set(hero.skills.flatMap((s) => s.responds))].map((r) => RESPONSE_LABEL[r]).filter(Boolean);
  const tagText = tags.length > 0 ? `｜擅長：${tags.join('、')}` : '';
  const [small, ult] = hero.skills;
  const comboLines = combosForHero(hero.id).map((c) => {
    const partnerId = c.heroes.find((id) => id !== hero.id);
    const partnerName = HERO_BY_ID[partnerId]?.name ?? partnerId;
    return h('p', { class: 'tip-combo', text: `⚡ 連攜「${c.name}」（搭檔：${partnerName}）：${c.desc}` });
  });
  return h('div', { class: 'party-role-tip coop-hero-tip' },
    h('strong', { text: `💡 ${hero.name}（${ROLE_LABEL[hero.role]}）${tagText}` }),
    h('p', { text: `小招「${small.name}」：${small.desc}` }),
    h('p', { text: `大招「${ult.name}」：${ult.desc}` }),
    ...comboLines);
}

function unlockedHeroIds(save) {
  return HEROES.filter((hero) => save?.heroes?.[hero.id]?.unlocked).map((hero) => hero.id);
}

function starterParty(save) {
  return usableLastParty(save) ?? unlockedHeroIds(save).slice(0, PARTY_SIZE);
}

function loadSavedName() {
  try {
    return globalThis.localStorage?.getItem(NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function savePlayerName(name) {
  try {
    globalThis.localStorage?.setItem(NAME_STORAGE_KEY, name);
  } catch {
    /* ignore storage errors */
  }
}

function copyText(text, app, okMsg) {
  const clip = globalThis.navigator?.clipboard;
  if (clip?.writeText) {
    clip.writeText(text).then(
      () => app.toast(okMsg),
      () => app.toast(`請手動複製：${text}`),
    );
  } else {
    app.toast(`請手動複製：${text}`);
  }
}

function inviteUrl(code) {
  const loc = globalThis.location;
  if (!loc) return code;
  const base = `${loc.origin}${loc.pathname}`;
  return `${base}?join=${encodeURIComponent(code)}`;
}

function ensureHostSave(app) {
  if (app.state.save) return app.state.save;
  // Auto-open the first valid save slot if available, otherwise create an in-memory starter save.
  for (let n = 1; n <= 3; n += 1) {
    const loaded = app.storage.loadSlot(n);
    if (loaded.status === 'ok') {
      app.state.slot = n;
      app.state.save = loaded.save;
      return loaded.save;
    }
  }
  return createNewSave(app.now());
}

export function render(app, params = {}) {
  const coop = app.coop;
  let playerName = loadSavedName() || '勇者';
  let joinCode = normalizeRoomCode(params.joinCode ?? '');
  let editingParty = false;
  let inspectedHeroId = null;

  const content = h('div', { class: 'coop-body' });

  function goBack() {
    if (coop.getState().status !== 'idle') {
      app.confirm('離開大廳會關閉目前的連線房間，確定要離開嗎？', () => {
        coop.leave();
        app.navigate(app.state.slot !== null ? 'map' : 'menu');
      });
      return;
    }
    app.navigate(app.state.slot !== null ? 'map' : 'menu');
  }

  function startHost() {
    const cleanName = playerName.trim() || '房主';
    savePlayerName(cleanName);
    const save = ensureHostSave(app);
    const unlockedBosses = BOSSES.filter((b) => isBossUnlocked(save, b.id));
    const defaultBoss = unlockedBosses[unlockedBosses.length - 1] ?? BOSSES[0];
    const partyIds = starterParty(save);
    coop.hostRoom({
      name: cleanName,
      bossId: defaultBoss.id,
      partyIds,
      teamLevel: save.teamLevel,
      formationId: formationsUnlocked(save) ? resolveFormationId(save, save.lastFormation) : null,
      unlockedCombos: save.unlockedCombos ?? [],
    });
  }

  function startJoin() {
    const cleanName = playerName.trim() || '隊友';
    savePlayerName(cleanName);
    coop.joinRoom({ code: joinCode, name: cleanName });
  }

  function renderEntry(st) {
    const nameInput = h('input', {
      class: 'coop-input',
      attrs: { type: 'text', maxlength: '12', placeholder: '輸入你的名字', value: playerName },
    });
    nameInput.addEventListener('input', (e) => { playerName = e.target.value; });

    const codeInput = h('input', {
      class: 'coop-input coop-code-input',
      attrs: { type: 'text', maxlength: '8', placeholder: '輸入 5 碼房號', value: joinCode },
    });
    codeInput.addEventListener('input', (e) => {
      joinCode = normalizeRoomCode(e.target.value);
      e.target.value = joinCode;
    });
    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') startJoin();
    });

    const hostCard = h('article', { class: 'coop-mode-card coop-host-card' },
      h('h2', { text: '👑 建立房間（當房主）' }),
      h('p', { class: 'dim', text: '使用你的存檔進度開房，產生 5 碼房號讓朋友加入。未認領的英雄會由智慧 AI 自動施放大小招！' }),
      h('button', { class: 'btn btn-primary', text: '建立組隊房間', onClick: startHost }));

    const joinCard = h('article', { class: 'coop-mode-card coop-join-card' },
      h('h2', { text: '🎮 加入房間（當隊友）' }),
      h('p', { class: 'dim', text: '輸入房主分享的 5 碼房號，免存檔即可立刻組隊！同 Wi-Fi 會自動走區網直連。' }),
      h('div', { class: 'coop-join-row' },
        codeInput,
        h('button', { class: 'btn btn-primary', text: '加入房間', onClick: startJoin })));

    return h('div', { class: 'coop-entry' },
      st.status === 'error' && st.errorText
        ? h('p', { class: 'banner-warn', text: st.errorText })
        : null,
      h('div', { class: 'coop-name-bar' },
        h('label', { class: 'coop-label', text: '你的暱稱' }),
        nameInput),
      h('div', { class: 'coop-mode-grid' }, hostCard, joinCard));
  }

  function renderConnecting(st) {
    const label = st.role === 'host' ? '正在建立連線房間...' : `正在連線至房間 ${joinCode}...`;
    return h('div', { class: 'coop-connecting' },
      h('p', { class: 'coop-connecting-text', text: label }),
      h('p', { class: 'dim', text: '透過 WebRTC P2P 配對中，通常只需 1–3 秒' }),
      h('button', { class: 'btn', text: '取消', onClick: () => { coop.leave(); draw(); } }));
  }

  function renderBossPicker(st, hostSave) {
    const { room, isHost } = st;
    const currentBoss = BOSS_BY_ID[room.bossId] ?? BOSSES[0];
    if (!isHost) {
      return h('div', { class: 'coop-section' },
        h('h3', { class: 'coop-section-title', text: '討伐目標' }),
        h('div', { class: 'coop-boss-readonly' },
          portrait('enemy', currentBoss.id),
          h('div', {},
            h('strong', { text: `${currentBoss.stage} ${currentBoss.name}` }),
            h('p', { class: 'dim', text: currentBoss.info?.traits?.[0] ?? '' }))),
        renderBossBrief(currentBoss, room));
    }
    const chips = BOSSES.map((b) => {
      const unlocked = isBossUnlocked(hostSave, b.id);
      const active = b.id === room.bossId;
      return h('button', {
        class: `btn coop-boss-chip${active ? ' active' : ''}`,
        disabled: !unlocked,
        text: `${b.stage} ${b.name}${unlocked ? '' : ' 🔒'}`,
        onClick: () => coop.hostSetBoss(b.id),
      });
    });
    return h('div', { class: 'coop-section' },
      h('h3', { class: 'coop-section-title', text: '選擇討伐魔王（房主決定）' }),
      h('div', { class: 'coop-boss-chips' }, ...chips),
      renderBossBrief(currentBoss, room));
  }

  function renderPartyEditor(st, hostSave) {
    const { room } = st;
    const selected = new Set(room.partyIds);
    const unlocked = new Set(unlockedHeroIds(hostSave));
    const toggleHero = (heroId) => {
      inspectedHeroId = heroId;
      if (selected.has(heroId)) {
        if (selected.size <= 1) {
          draw();
          return;
        }
        selected.delete(heroId);
      } else {
        if (selected.size >= PARTY_SIZE) {
          app.toast(`最多選擇 ${PARTY_SIZE} 位英雄，請先取消一位`);
          draw();
          return;
        }
        selected.add(heroId);
      }
      coop.hostSetParty([...selected]);
    };

    const cards = HEROES.filter((hero) => unlocked.has(hero.id)).map((hero) => {
      const on = selected.has(hero.id);
      const combos = combosForHero(hero.id);
      const partnerPicked = combos.some((c) => c.heroes.some((id) => id !== hero.id && selected.has(id)));
      const comboTag = combos.length === 0
        ? null
        : h('span', {
          class: `roster-combo-tag${partnerPicked && !on ? ' is-pair-ready' : ''}`,
          text: partnerPicked && !on ? '⚡可連攜!' : '⚡連攜',
        });
      return h('button', {
        class: `coop-roster-chip${on ? ' on' : ''}`,
        attrs: { title: heroSkillSummary(hero), 'data-role': hero.role },
        onClick: () => toggleHero(hero.id),
      },
      portrait('hero', hero.id),
      h('span', { text: hero.name }),
      h('small', { class: 'dim', text: ROLE_LABEL[hero.role] }),
      comboTag);
    });
    return h('div', { class: 'coop-roster-panel' },
      h('p', { class: 'dim', text: `點選切換出戰陣容（已選 ${selected.size} / ${PARTY_SIZE}），點任意英雄可看技能與連攜搭檔` }),
      h('div', { class: 'coop-roster-grid' }, ...cards),
      renderHeroTip(inspectedHeroId));
  }

  // 房主用自己的存檔選陣形;房客只看房主的選擇(唯讀)
  function renderFormation(st, hostSave) {
    const { room, isHost } = st;
    if (!isHost) return formationReadout(room.formationId);
    return formationPicker({
      save: hostSave,
      selectedId: resolveFormationId(hostSave, room.formationId),
      onSelect: (id) => coop.hostSetFormation(id, hostSave),
    });
  }

  function renderHeroSlots(st, hostSave) {
    const { room, myId, isHost } = st;
    const playersById = new Map(room.players.map((p) => [p.id, p]));
    const activeCombos = availableCombos(room.partyIds, room.unlockedCombos ?? []);
    const activeComboHeroSet = new Set(activeCombos.flatMap((c) => c.heroes));

    const cards = room.partyIds.map((heroId) => {
      const hero = HERO_BY_ID[heroId];
      const ownerId = room.assignments[heroId] ?? null;
      const owner = ownerId ? playersById.get(ownerId) : null;
      const isMine = ownerId === myId;
      const canClick = isMine || ownerId === null;

      let ownerLabel = '🤖 智慧 AI（點此認領）';
      let ownerClass = 'owner-ai';
      if (isMine) {
        ownerLabel = '⭐ 你操控（再點取消）';
        ownerClass = 'owner-mine';
      } else if (owner) {
        ownerLabel = `👤 ${owner.name}`;
        ownerClass = 'owner-other';
      }

      const card = h('button', {
        class: `coop-hero-slot ${ownerClass}`,
        attrs: { title: heroSkillSummary(hero), ...(hero ? { 'data-role': hero.role } : {}) },
        disabled: !canClick,
        onClick: () => {
          inspectedHeroId = heroId;
          coop.claimHero(heroId);
        },
      },
      portrait('hero', heroId),
      h('strong', { class: 'coop-hero-name', text: hero?.name ?? heroId }),
      h('span', { class: 'coop-hero-role', text: `${ROLE_LABEL[hero?.role] ?? ''}・${ROW_LABEL[ROLE_ROW[hero?.role]] ?? ''}` }),
      activeComboHeroSet.has(heroId) ? h('span', { class: 'coop-slot-combo', text: '⚡連攜已啟動' }) : null,
      h('span', { class: `coop-owner-pill ${ownerClass}`, text: ownerLabel }));

      if (owner?.color) card.style.setProperty('--owner-color', owner.color);
      return card;
    });

    const headActions = isHost
      ? h('button', {
        class: 'btn coop-edit-party-btn',
        text: editingParty ? '完成換人' : '🔄 更換出戰英雄',
        onClick: () => { editingParty = !editingParty; draw(); },
      })
      : null;

    return h('div', { class: 'coop-section' },
      h('div', { class: 'coop-section-head' },
        h('h3', { class: 'coop-section-title', text: '小隊認領（點英雄卡片認領操作權）' }),
        headActions),
      h('div', { class: 'coop-slots-grid' }, ...cards),
      renderComboSummary(room),
      !editingParty ? renderHeroTip(inspectedHeroId) : null,
      isHost && editingParty ? renderPartyEditor(st, hostSave) : null);
  }

  function renderLobby(st) {
    const { room, isHost, myId } = st;
    const hostSave = isHost ? ensureHostSave(app) : null;
    const readyToStart = room.partyIds.length === PARTY_SIZE;

    const playerChips = room.players.map((p) => {
      const dot = h('span', { class: 'coop-player-dot' });
      dot.style.background = p.color;
      const suffix = `${p.isHost ? ' 👑' : ''}${p.id === myId ? ' (你)' : ''}`;
      return h('span', { class: 'coop-player-chip' }, dot, `${p.name}${suffix}`);
    });

    const launchBattle = () => {
      if (!readyToStart) {
        app.toast(`需要選滿 ${PARTY_SIZE} 位英雄才能出戰`);
        return;
      }
      if (app.state.slot === null) {
        app.state.save = hostSave;
      }
      app.navigate('battle', {
        bossId: room.bossId,
        partyIds: [...room.partyIds],
        formationId: room.formationId,
        coopMode: 'host',
      });
    };

    const footer = isHost
      ? h('div', { class: 'coop-footer' },
        h('span', { class: 'dim', text: `房主隊伍 Lv ${room.hostTeamLevel}・沒人認領的英雄將由智慧 AI 自動作戰` }),
        h('button', {
          class: 'btn btn-primary coop-start-btn',
          disabled: !readyToStart,
          text: '⚔ 開始討伐！',
          onClick: launchBattle,
        }))
      : h('div', { class: 'coop-footer' },
        h('span', { class: 'coop-wait-text', text: '⏳ 等待房主按下「開始討伐」...（上方點選英雄即可切換認領）' }));

    return h('div', { class: 'coop-lobby' },
      h('div', { class: 'coop-room-banner' },
        h('div', { class: 'coop-code-block' },
          h('span', { class: 'dim', text: '房間代碼' }),
          h('strong', { class: 'coop-code-big', text: room.code })),
        h('div', { class: 'coop-share-actions' },
          h('button', { class: 'btn', text: '📋 複製房號', onClick: () => copyText(room.code, app, `已複製房號：${room.code}`) }),
          h('button', { class: 'btn', text: '🔗 複製邀請連結', onClick: () => copyText(inviteUrl(room.code), app, '已複製邀請連結！傳給朋友點開就能直接加入') }),
          h('button', { class: 'btn btn-danger', text: '離開房間', onClick: () => { coop.leave(); draw(); } }))),
      h('div', { class: 'coop-players-bar' },
        h('span', { class: 'dim', text: `線上隊友（${room.players.length}/5）：` }),
        ...playerChips),
      renderBossPicker(st, hostSave),
      renderFormation(st, hostSave),
      renderHeroSlots(st, hostSave),
      footer);
  }

  // A room made before any unlock has no formation; once the host's save has some, start it at balanced.
  function promoteFormation(st) {
    if (st.status !== 'connected' || !st.isHost || !st.room || st.room.formationId !== null) return false;
    const hostSave = ensureHostSave(app);
    if (!formationsUnlocked(hostSave)) return false;
    coop.hostSetFormation(DEFAULT_FORMATION_ID, hostSave);
    return true;
  }

  function draw() {
    clear(content);
    const st = coop.getState();
    if (promoteFormation(st)) return; // the sync it triggers redraws
    // 房主打完一場回到大廳時,把新解鎖的守護連攜同步給隊友(沒變就不送)
    if (st.status === 'connected' && st.isHost && st.room) coop.hostSetUnlockedCombos(ensureHostSave(app).unlockedCombos ?? []);
    if (st.status === 'connecting') {
      content.append(renderConnecting(st));
    } else if (st.status === 'connected' && st.room) {
      content.append(renderLobby(st));
    } else {
      content.append(renderEntry(st));
    }
  }

  const unsub = coop.subscribe((ev) => {
    if (ev.type === 'notice') app.toast(ev.text);
    if (ev.type === 'disconnected') app.toast(ev.text);
    if (ev.type === 'battleStart') {
      app.navigate('battle', {
        bossId: ev.bossId,
        partyIds: coop.getState().room?.partyIds ?? [],
        coopMode: 'guest',
        initialSnap: ev.snap,
        initialSpeed: ev.speed,
      });
      return;
    }
    draw();
  });

  draw();

  const header = h('header', { class: 'screen-head' },
    h('button', { class: 'btn', text: '← 返回', onClick: goBack }),
    h('h1', { text: '👥 多人組隊・連線大廳' }));

  const el = h('section', { class: 'screen coop-screen' }, header, content);
  return { el, dispose: () => unsub() };
}
