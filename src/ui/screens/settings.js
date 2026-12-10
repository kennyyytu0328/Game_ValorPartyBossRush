import { importErrorText, exportCode, importCode } from '../../save/code.js';
import { t } from '../../i18n/index.js';
import { h } from '../dom.js';
import { languageButtons } from '../lang-toggle.js';
import { applyMusicChoice, applySoundChoice, musicOptions, prefersReducedMotion, soundOptions, strongFxOptions } from '../fx-settings.js';

const SPEEDS = [1, 1.5];
const CODE_ROWS = 4;

const setSetting = (app, patch) => app.updateSave((save) => ({ ...save, settings: { ...save.settings, ...patch } }));

function choiceButton(label, active, onClick) {
  return h('button', { class: `btn choice${active ? ' active' : ''}`, text: label, onClick, attrs: { 'aria-pressed': active } });
}

function section(title, ...children) {
  return h('section', { class: 'panel' }, h('h2', { text: title }), ...children);
}

function speedSection(app, refresh) {
  const current = app.state.save.settings.speed;
  const buttons = SPEEDS.map((s) => choiceButton(`${s}x`, current === s, () => { setSetting(app, { speed: s }); refresh(); }));
  return section(t('settings.speed'), h('div', { class: 'row' }, ...buttons));
}

function autoSection(app, refresh) {
  const on = app.state.save.settings.autoCast;
  return section(t('settings.auto.title'),
    h('p', { class: 'dim', text: t('settings.auto.desc') }),
    choiceButton(on ? t('settings.auto.on') : t('settings.auto.off'), on, () => { setSetting(app, { autoCast: !on }); refresh(); }));
}

function soundSection(app, refresh) {
  const buttons = soundOptions(app.state.save.settings.sound).map((o) => choiceButton(o.label, o.active, () => {
    setSetting(app, { sound: o.value });
    applySoundChoice(app.audio, o.value);
    refresh();
  }));
  return section(t('settings.sound'), h('div', { class: 'row' }, ...buttons));
}

function musicSection(app, refresh) {
  const buttons = musicOptions(app.state.save.settings.music).map((o) => choiceButton(o.label, o.active, () => {
    setSetting(app, { music: o.value });
    applyMusicChoice(app.music, app.audio, o.value);
    refresh();
  }));
  return section(t('settings.music'), h('div', { class: 'row' }, ...buttons));
}

function languageSection(app) {
  return section(t('settings.language'), h('div', { class: 'row' }, ...languageButtons(app)));
}

function strongFxSection(app, refresh) {
  const buttons = strongFxOptions(app.state.save.settings.strongFx, prefersReducedMotion())
    .map((o) => choiceButton(o.label, o.active, () => { setSetting(app, { strongFx: o.value }); refresh(); }));
  return section(t('settings.strongFx'),
    h('p', { class: 'dim', text: t('settings.strongFx.desc') }),
    h('div', { class: 'row' }, ...buttons));
}

function exportSection(app) {
  const box = h('textarea', { class: 'code-box', attrs: { readonly: '', rows: CODE_ROWS, 'aria-label': t('settings.codeLabel') } });
  const copy = h('button', { class: 'btn', text: t('settings.copy'), disabled: true });
  const note = h('p', { class: 'dim', text: '' });
  const run = () => {
    app.updateSave((save) => ({ ...save, lastExportAt: app.now(), dirtySinceExport: false }));
    box.value = exportCode(app.state.save);
    copy.disabled = false;
    note.textContent = t('settings.codeReady');
  };
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(box.value);
      app.toast(t('settings.copied'));
    } catch {
      box.select();
      app.toast(t('settings.copyFail'));
    }
  });
  return section(t('settings.exportTitle'),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', text: t('settings.exportBtn'), onClick: run }), copy),
    box, note);
}

function importSection(app, refresh) {
  const box = h('textarea', { class: 'code-box', attrs: { rows: CODE_ROWS, placeholder: t('settings.importPlaceholder'), 'aria-label': t('settings.importLabel') } });
  const error = h('p', { class: 'warn', text: '' });
  const run = () => {
    const result = importCode(box.value, app.now());
    if (!result.ok) {
      error.textContent = importErrorText(result.reason);
      return;
    }
    error.textContent = '';
    app.confirm(t('settings.importConfirm'), () => {
      if (app.updateSave(() => result.save)) app.toast(t('settings.imported'));
      refresh();
    });
  };
  return section(t('settings.importTitle'), box, error, h('button', { class: 'btn btn-primary', text: t('settings.importBtn'), onClick: run }));
}

function deleteSection(app) {
  const run = () => app.confirm(t('settings.deleteConfirm'), () => {
    app.storage.deleteSlot(app.state.slot);
    app.closeSlot();
  });
  return section(t('settings.deleteTitle'), h('button', { class: 'btn btn-danger', text: t('settings.deleteBtn'), onClick: run }));
}

export function render(app) {
  const refresh = () => app.navigate('settings');
  const el = h('section', { class: 'screen settings' },
    h('div', { class: 'screen-head' },
      h('h1', { text: t('settings.title') }),
      h('div', { class: 'bar-actions' },
        h('button', { class: 'btn', text: t('nav.toMap'), onClick: () => app.navigate('map') }),
        h('button', { class: 'btn', text: t('settings.toMenu'), onClick: () => app.closeSlot() }))),
    h('div', { class: 'panel-grid' },
      h('div', { class: 'panel-col' }, languageSection(app), speedSection(app, refresh), autoSection(app, refresh), musicSection(app, refresh), soundSection(app, refresh), strongFxSection(app, refresh), deleteSection(app)),
      h('div', { class: 'panel-col' }, exportSection(app), importSection(app, refresh))));
  return { el };
}
