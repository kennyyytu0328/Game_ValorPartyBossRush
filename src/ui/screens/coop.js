// Co-op Multiplayer Lobby screen: Host/Join via WebRTC (PeerJS), pick boss & party, claim heroes.
import { BOSSES, BOSS_BY_ID } from '../../data/bosses.js';
import { availableCombos, combosForHero } from '../../data/combos.js';
import { HEROES, HERO_BY_ID, heroDefFor } from '../../data/heroes.js';
import { RESPONSE_LABEL, ROLE_LABEL, ROLE_ROW } from '../../data/vocab.js';
import { DEFAULT_FORMATION_ID } from '../../data/formations.js';
import { PARTY_SIZE, chooseVariant, resolveFormationId, usableLastParty } from '../../game/party.js';
import { formationsUnlocked, isBossUnlocked } from '../../game/progression.js';
import { createNewSave } from '../../save/schema.js';
import { normalizeRoomCode } from '../../net/protocol.js';
import { CATALOGS, t } from '../../i18n/index.js';
import { clear, h } from '../dom.js';
import { formationPicker, formationReadout } from '../formation-view.js';
import { portrait } from '../portrait.js';
import { variantPicker } from '../variant-picker.js';
import { activeComboModel } from '../view-models.js';
import { hardBadge, hostDifficultyToggle, roomIsHard } from './coop-hard.js';

const FINALE_REFUSAL_KEY = 'coop.finale.guestOutdated';
const VARIANT_REFUSAL_KEY = { outdatedGuest: 'coop.variant.guestOutdated' };
const NAME_STORAGE_KEY = 'vpbr_coop_name';
const rowLabel = (row) => (row ? t(`coop.row.${row}`) : '');

function weaknessText(boss) {
  const phys = Math.round((boss.base.mitigation.physical ?? 0) * 100);
  const mag = Math.round((boss.base.mitigation.magic ?? 0) * 100);
  const diff = phys - mag;
  const hasMinions = Object.keys(boss.minions ?? {}).length > 0;
  const note = hasMinions ? t('boss.minionNote') : '';
  if (diff >= 10) return t('coop.weak.magic', { note });
  if (diff <= -10) return t('coop.weak.physical', { note });
  return t('coop.weak.mixed');
}

const roomUsesVariant = (room, heroId) => (room?.variantHeroIds ?? []).includes(heroId);

// The room list is the battle's truth, so both host and guests read the chosen skills from it.
function missingRequiredForParty(boss, room) {
  const have = new Set(
    room.partyIds.flatMap((id) => (heroDefFor(id, roomUsesVariant(room, id))?.skills ?? []).flatMap((s) => s.responds ?? [])),
  );
  return (boss.info?.required ?? []).filter((r) => !have.has(r));
}

function heroSkillSummary(hero) {
  if (!hero) return '';
  const [s, u] = hero.skills;
  return t('coop.skillSummary', {
    small: s.name, smallDesc: s.desc, ult: u.name, ultDesc: u.desc,
  });
}

function renderBossBrief(boss, room) {
  const info = boss.info;
  if (!info) return null;
  const roles = info.recommendedRoles.map((r) => ROLE_LABEL[r]).join(t('list.sep'));
  const required = info.required.map((r) => RESPONSE_LABEL[r]).join(t('list.sep'));
  const missing = missingRequiredForParty(boss, room).map((r) => RESPONSE_LABEL[r]);
  const lowLv = !roomIsHard(room) && (room.hostTeamLevel ?? 1) < boss.recommendedLevel;
  return h('div', { class: 'coop-boss-brief' },
    h('div', { class: 'coop-boss-brief-head' },
      h('strong', { text: t('coop.brief.title', { stage: boss.stage, name: boss.name, level: boss.recommendedLevel }) }),
      lowLv ? h('span', { class: 'warn', text: t('coop.brief.lowLv', { level: room.hostTeamLevel }) }) : null),
    h('div', { class: 'coop-boss-weakness', text: weaknessText(boss) }),
    h('div', { class: 'coop-boss-meta' },
      h('span', { text: t('coop.brief.roles', { roles }) }),
      h('span', { text: t('coop.brief.required', { required }) })),
    h('ul', { class: 'coop-boss-tips' },
      ...info.traits.map((trait) => h('li', { text: trait })),
      ...info.tips.map((tip) => h('li', { text: t('coop.brief.tip', { tip }) }))),
    missing.length > 0
      ? h('p', { class: 'coop-missing-warn', text: t('coop.brief.missing', { list: missing.join(t('list.sep')) }) })
      : null);
}

function renderComboSummary(room) {
  const unlocked = room.unlockedCombos ?? [];
  const model = activeComboModel(room.partyIds, unlocked);
  if (!model) {
    return h('p', {
      class: 'coop-combo-hint',
      text: t('coop.comboHint'),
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
      ? h('div', { class: 'coop-combo-partner-note', text: t('coop.comboPartner') })
      : null);
}

function renderHeroTip(heroId, room, picker) {
  const hero = HERO_BY_ID[heroId];
  if (!hero) return null;
  const chosen = heroDefFor(heroId, roomUsesVariant(room, heroId));
  const tags = [...new Set(chosen.skills.flatMap((s) => s.responds))].map((r) => RESPONSE_LABEL[r]).filter(Boolean);
  const tagText = tags.length > 0 ? t('party.tip.skilled', { tags: tags.join(t('list.sep')) }) : '';
  const [small] = chosen.skills;
  const ult = hero.skills[1];
  const comboLines = combosForHero(hero.id).map((c) => {
    const partnerId = c.heroes.find((id) => id !== hero.id);
    const partnerName = HERO_BY_ID[partnerId]?.name ?? partnerId;
    return h('p', { class: 'tip-combo', text: t('party.tip.combo', { name: c.name, partner: partnerName, desc: c.desc, lock: '' }) });
  });
  return h('div', { class: 'party-role-tip coop-hero-tip' },
    h('strong', { text: t('party.tip.hero', { name: hero.name, role: ROLE_LABEL[hero.role], tags: tagText }) }),
    h('p', { text: t('party.tip.small', { name: small.name, desc: small.desc }) }),
    picker,
    h('p', { text: t('party.tip.ult', { name: ult.name, desc: ult.desc }) }),
    ...comboLines);
}

function unlockedHeroIds(save) {
  return HEROES.filter((hero) => save?.heroes?.[hero.id]?.unlocked).map((hero) => hero.id);
}

function starterParty(save) {
  return usableLastParty(save) ?? unlockedHeroIds(save).slice(0, PARTY_SIZE);
}

const DEFAULT_NAME_KEYS = ['coop.defaultName.hero', 'coop.defaultName.host', 'coop.defaultName.guest'];
const isDefaultName = (name) => Object.values(CATALOGS).some((catalog) => DEFAULT_NAME_KEYS.some((key) => catalog[key] === name));

// A saved default-name value (from any language, e.g. stored before the language switch) counts as never typed.
function loadSavedName() {
  try {
    const saved = globalThis.localStorage?.getItem(NAME_STORAGE_KEY) || '';
    return isDefaultName(saved) ? '' : saved;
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
      () => app.toast(t('coop.copyManual', { text })),
    );
  } else {
    app.toast(t('coop.copyManual', { text }));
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
  const savedName = loadSavedName();
  let playerName = savedName || t('coop.defaultName.hero');
  // Only a name the player typed (or saved earlier) is persisted, never the default shown in the active language.
  let nameTyped = Boolean(savedName);
  let joinCode = normalizeRoomCode(params.joinCode ?? '');
  let editingParty = false;
  let inspectedHeroId = null;

  const content = h('div', { class: 'coop-body' });

  function goBack() {
    if (coop.getState().status !== 'idle') {
      app.confirm(t('coop.leaveConfirm'), () => {
        coop.leave();
        app.navigate(app.state.slot !== null ? 'map' : 'menu');
      });
      return;
    }
    app.navigate(app.state.slot !== null ? 'map' : 'menu');
  }

  function startHost() {
    const cleanName = playerName.trim() || t('coop.defaultName.host');
    if (nameTyped) savePlayerName(cleanName);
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
      save,
    });
  }

  function startJoin() {
    const cleanName = playerName.trim() || t('coop.defaultName.guest');
    if (nameTyped) savePlayerName(cleanName);
    coop.joinRoom({ code: joinCode, name: cleanName });
  }

  function renderEntry(st) {
    const nameInput = h('input', {
      class: 'coop-input',
      attrs: { type: 'text', maxlength: '12', placeholder: t('coop.namePlaceholder'), value: playerName },
    });
    nameInput.addEventListener('input', (e) => { playerName = e.target.value; nameTyped = playerName.trim() !== ''; });

    const codeInput = h('input', {
      class: 'coop-input coop-code-input',
      attrs: { type: 'text', maxlength: '8', placeholder: t('coop.codePlaceholder'), value: joinCode },
    });
    codeInput.addEventListener('input', (e) => {
      joinCode = normalizeRoomCode(e.target.value);
      e.target.value = joinCode;
    });
    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') startJoin();
    });

    const hostCard = h('article', { class: 'coop-mode-card coop-host-card' },
      h('h2', { text: t('coop.host.title') }),
      h('p', { class: 'dim', text: t('coop.host.desc') }),
      h('button', { class: 'btn btn-primary', text: t('coop.host.button'), onClick: startHost }));

    const joinCard = h('article', { class: 'coop-mode-card coop-join-card' },
      h('h2', { text: t('coop.join.title') }),
      h('p', { class: 'dim', text: t('coop.join.desc') }),
      h('div', { class: 'coop-join-row' },
        codeInput,
        h('button', { class: 'btn btn-primary', text: t('coop.join.button'), onClick: startJoin })));

    return h('div', { class: 'coop-entry' },
      st.status === 'error' && st.error
        ? h('p', { class: 'banner-warn', text: t(st.error.key, st.error.params) })
        : null,
      h('div', { class: 'coop-name-bar' },
        h('label', { class: 'coop-label', text: t('coop.nickname') }),
        nameInput),
      h('div', { class: 'coop-mode-grid' }, hostCard, joinCard));
  }

  function renderConnecting(st) {
    const label = st.role === 'host' ? t('coop.connecting.host') : t('coop.connecting.guest', { code: joinCode });
    return h('div', { class: 'coop-connecting' },
      h('p', { class: 'coop-connecting-text', text: label }),
      h('p', { class: 'dim', text: t('coop.connecting.hint') }),
      h('button', { class: 'btn', text: t('app.cancel'), onClick: () => { coop.leave(); draw(); } }));
  }

  function renderBossPicker(st, hostSave) {
    const { room, isHost } = st;
    const currentBoss = BOSS_BY_ID[room.bossId] ?? BOSSES[0];
    if (!isHost) {
      return h('div', { class: 'coop-section' },
        h('h3', { class: 'coop-section-title', text: t('coop.target') }),
        h('div', { class: 'coop-boss-readonly' },
          portrait('enemy', currentBoss.id),
          h('div', {},
            h('strong', { text: `${currentBoss.stage} ${currentBoss.name}` }),
            roomIsHard(room) ? hardBadge() : null,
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
        onClick: () => {
          const outcome = coop.hostSetBoss(b.id);
          if (outcome.reason === 'coop.error.outdated') app.toast(t(FINALE_REFUSAL_KEY));
        },
      });
    });
    return h('div', { class: 'coop-section' },
      h('h3', { class: 'coop-section-title', text: t('coop.pickBoss') }),
      h('div', { class: 'coop-boss-chips' }, ...chips),
      hostDifficultyToggle({ room, hostSave, coop, toast: (msg) => app.toast(msg) }),
      renderBossBrief(currentBoss, room));
  }

  // Host: pick from the save and push the list; guests only read the room's choice.
  function heroVariantPicker(st, hostSave, heroId) {
    const { room, isHost } = st;
    // Guests only see the line when the host picked the variant; the original needs no extra line.
    if (!isHost) return roomUsesVariant(room, heroId) ? variantPicker({ heroId, save: null, readOnlyChosen: true, onChoose() {} }) : null;
    return variantPicker({
      heroId,
      save: hostSave,
      onChoose: (useVariant) => {
        app.updateSave((s) => {
          const outcome = chooseVariant(s, heroId, useVariant);
          return outcome.ok ? outcome.save : s;
        });
        const outcome = coop.hostSetVariants(app.state.save);
        if (!outcome.ok) app.toast(t(VARIANT_REFUSAL_KEY[outcome.reason] ?? VARIANT_REFUSAL_KEY.outdatedGuest));
        draw();
      },
    });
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
          app.toast(t('coop.partyMax', { max: PARTY_SIZE }));
          draw();
          return;
        }
        selected.add(heroId);
      }
      const outcome = coop.hostSetParty([...selected], app.state.save);
      if (!outcome.ok) {
        selected.delete(heroId);
        app.toast(t(FINALE_REFUSAL_KEY));
        draw();
        return;
      }
    };

    const cards = HEROES.filter((hero) => unlocked.has(hero.id)).map((hero) => {
      const on = selected.has(hero.id);
      const combos = combosForHero(hero.id);
      const partnerPicked = combos.some((c) => c.heroes.some((id) => id !== hero.id && selected.has(id)));
      const comboTag = combos.length === 0
        ? null
        : h('span', {
          class: `roster-combo-tag${partnerPicked && !on ? ' is-pair-ready' : ''}`,
          text: partnerPicked && !on ? t('coop.comboTag.ready') : t('coop.comboTag'),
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
      h('p', { class: 'dim', text: t('coop.rosterHint', { n: selected.size, max: PARTY_SIZE }) }),
      h('div', { class: 'coop-roster-grid' }, ...cards),
      renderHeroTip(inspectedHeroId, room, heroVariantPicker(st, hostSave, inspectedHeroId)));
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

      let ownerLabel = t('coop.owner.ai');
      let ownerClass = 'owner-ai';
      if (isMine) {
        ownerLabel = t('coop.owner.mine');
        ownerClass = 'owner-mine';
      } else if (owner) {
        ownerLabel = t('coop.owner.other', { name: owner.name });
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
      h('span', { class: 'coop-hero-role', text: t('coop.roleRow', { role: ROLE_LABEL[hero?.role] ?? '', row: rowLabel(ROLE_ROW[hero?.role]) }) }),
      activeComboHeroSet.has(heroId) ? h('span', { class: 'coop-slot-combo', text: t('coop.comboActive') }) : null,
      h('span', { class: `coop-owner-pill ${ownerClass}`, text: ownerLabel }));

      if (owner?.color) card.style.setProperty('--owner-color', owner.color);
      return card;
    });

    const headActions = isHost
      ? h('button', {
        class: 'btn coop-edit-party-btn',
        text: editingParty ? t('coop.editParty.done') : t('coop.editParty'),
        onClick: () => { editingParty = !editingParty; draw(); },
      })
      : null;

    return h('div', { class: 'coop-section' },
      h('div', { class: 'coop-section-head' },
        h('h3', { class: 'coop-section-title', text: t('coop.slots.title') }),
        headActions),
      h('div', { class: 'coop-slots-grid' }, ...cards),
      renderComboSummary(room),
      !editingParty ? renderHeroTip(inspectedHeroId, room, heroVariantPicker(st, hostSave, inspectedHeroId)) : null,
      isHost && editingParty ? renderPartyEditor(st, hostSave) : null);
  }

  function renderLobby(st) {
    const { room, isHost, myId } = st;
    const hostSave = isHost ? ensureHostSave(app) : null;
    const readyToStart = room.partyIds.length === PARTY_SIZE;

    const playerChips = room.players.map((p) => {
      const dot = h('span', { class: 'coop-player-dot' });
      dot.style.background = p.color;
      const suffix = `${p.isHost ? ' 👑' : ''}${p.id === myId ? t('coop.you') : ''}`;
      return h('span', { class: 'coop-player-chip' }, dot, `${p.name}${suffix}`);
    });

    const launchBattle = () => {
      if (!readyToStart) {
        app.toast(t('coop.needFull', { n: PARTY_SIZE }));
        return;
      }
      if (app.state.slot === null) {
        app.state.save = hostSave;
      }
      app.navigate('battle', {
        bossId: room.bossId,
        partyIds: [...room.partyIds],
        formationId: room.formationId,
        difficulty: room.difficulty,
        coopMode: 'host',
      });
    };

    const footer = isHost
      ? h('div', { class: 'coop-footer' },
        h('span', { class: 'dim', text: t('coop.hostFooter', { level: room.hostTeamLevel }) }),
        h('button', {
          class: 'btn btn-primary coop-start-btn',
          disabled: !readyToStart,
          text: t('coop.start'),
          onClick: launchBattle,
        }))
      : h('div', { class: 'coop-footer' },
        h('span', { class: 'coop-wait-text', text: t('coop.guestWait') }));

    return h('div', { class: 'coop-lobby' },
      h('div', { class: 'coop-room-banner' },
        h('div', { class: 'coop-code-block' },
          h('span', { class: 'dim', text: t('coop.roomCode') }),
          h('strong', { class: 'coop-code-big', text: room.code })),
        h('div', { class: 'coop-share-actions' },
          h('button', { class: 'btn', text: t('coop.copyCode'), onClick: () => copyText(room.code, app, t('coop.copiedCode', { code: room.code })) }),
          h('button', { class: 'btn', text: t('coop.copyLink'), onClick: () => copyText(inviteUrl(room.code), app, t('coop.copiedLink')) }),
          h('button', { class: 'btn btn-danger', text: t('coop.leaveRoom'), onClick: () => { coop.leave(); draw(); } }))),
      h('div', { class: 'coop-players-bar' },
        h('span', { class: 'dim', text: t('coop.players', { n: room.players.length }) }),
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

  let drawCount = 0;

  // The host's save is the room's truth: push the combos and variants it holds now (each sends only on change).
  // A change emits a room update that redraws the lobby; the caller then stops (same idea as promoteFormation).
  function syncHostSave(st) {
    if (st.status !== 'connected' || !st.isHost || !st.room) return false;
    const before = drawCount;
    const hostSave = ensureHostSave(app);
    coop.hostSetUnlockedCombos(hostSave.unlockedCombos ?? []);
    coop.hostSetVariants(hostSave);
    return drawCount !== before;
  }

  function draw() {
    drawCount += 1;
    clear(content);
    const st = coop.getState();
    if (promoteFormation(st)) return; // the sync it triggers redraws
    // 房主打完一場回到大廳時,把新解鎖的守護連攜與替代技能同步給隊友(沒變就不送)
    if (syncHostSave(st)) return;
    if (st.status === 'connecting') {
      content.append(renderConnecting(st));
    } else if (st.status === 'connected' && st.room) {
      content.append(renderLobby(st));
    } else {
      content.append(renderEntry(st));
    }
  }

  const unsub = coop.subscribe((ev) => {
    if (ev.type === 'notice' || ev.type === 'disconnected') app.toast(t(ev.key, ev.params));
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
    h('button', { class: 'btn', text: t('coop.back'), onClick: goBack }),
    h('h1', { text: t('coop.title') }));

  const el = h('section', { class: 'screen coop-screen' }, header, content);
  return { el, dispose: () => unsub() };
}
