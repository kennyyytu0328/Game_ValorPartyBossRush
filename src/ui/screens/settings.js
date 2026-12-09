import { IMPORT_ERROR_TEXT, exportCode, importCode } from '../../save/code.js';
import { h } from '../dom.js';
import { applyMusicChoice, applySoundChoice, musicOptions, prefersReducedMotion, soundOptions, strongFxOptions } from '../fx-settings.js';

const SPEEDS = [1, 1.5];
const COPY_FAIL_TEXT = '無法自動複製,請手動選取文字後複製';
const IMPORT_CONFIRM = '匯入會蓋掉目前這個存檔位的進度,確定嗎?';
const DELETE_CONFIRM = '要刪除目前這個存檔嗎?刪掉就找不回來了。';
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
  return section('預設速度', h('div', { class: 'row' }, ...buttons));
}

function autoSection(app, refresh) {
  const on = app.state.save.settings.autoCast;
  return section('自動施放',
    h('p', { class: 'dim', text: '打開後,攻擊技能冷卻好了會自動放出來,保命的技能還是要自己點。' }),
    choiceButton(on ? '已開啟' : '已關閉', on, () => { setSetting(app, { autoCast: !on }); refresh(); }));
}

function soundSection(app, refresh) {
  const buttons = soundOptions(app.state.save.settings.sound).map((o) => choiceButton(o.label, o.active, () => {
    setSetting(app, { sound: o.value });
    applySoundChoice(app.audio, o.value);
    refresh();
  }));
  return section('音效', h('div', { class: 'row' }, ...buttons));
}

function musicSection(app, refresh) {
  const buttons = musicOptions(app.state.save.settings.music).map((o) => choiceButton(o.label, o.active, () => {
    setSetting(app, { music: o.value });
    applyMusicChoice(app.music, app.audio, o.value);
    refresh();
  }));
  return section('音樂', h('div', { class: 'row' }, ...buttons));
}

function strongFxSection(app, refresh) {
  const buttons = strongFxOptions(app.state.save.settings.strongFx, prefersReducedMotion())
    .map((o) => choiceButton(o.label, o.active, () => { setSetting(app, { strongFx: o.value }); refresh(); }));
  return section('強烈特效',
    h('p', { class: 'dim', text: '關掉後不會有畫面震動、閃光和大招登場畫面。' }),
    h('div', { class: 'row' }, ...buttons));
}

function exportSection(app) {
  const box = h('textarea', { class: 'code-box', attrs: { readonly: '', rows: CODE_ROWS, 'aria-label': '存檔碼' } });
  const copy = h('button', { class: 'btn', text: '複製', disabled: true });
  const note = h('p', { class: 'dim', text: '' });
  const run = () => {
    app.updateSave((save) => ({ ...save, lastExportAt: app.now(), dirtySinceExport: false }));
    box.value = exportCode(app.state.save);
    copy.disabled = false;
    note.textContent = '存檔碼已產生,請複製起來保管好。';
  };
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(box.value);
      app.toast('已複製');
    } catch {
      box.select();
      app.toast(COPY_FAIL_TEXT);
    }
  });
  return section('匯出存檔碼',
    h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', text: '產生存檔碼', onClick: run }), copy),
    box, note);
}

function importSection(app, refresh) {
  const box = h('textarea', { class: 'code-box', attrs: { rows: CODE_ROWS, placeholder: '把存檔碼貼在這裡', 'aria-label': '貼上存檔碼' } });
  const error = h('p', { class: 'warn', text: '' });
  const run = () => {
    const result = importCode(box.value, app.now());
    if (!result.ok) {
      error.textContent = IMPORT_ERROR_TEXT[result.reason] ?? IMPORT_ERROR_TEXT.invalid;
      return;
    }
    error.textContent = '';
    app.confirm(IMPORT_CONFIRM, () => {
      if (app.updateSave(() => result.save)) app.toast('匯入完成');
      refresh();
    });
  };
  return section('匯入存檔碼', box, error, h('button', { class: 'btn btn-primary', text: '匯入', onClick: run }));
}

function deleteSection(app) {
  const run = () => app.confirm(DELETE_CONFIRM, () => {
    app.storage.deleteSlot(app.state.slot);
    app.closeSlot();
  });
  return section('刪除存檔', h('button', { class: 'btn btn-danger', text: '刪除這個存檔', onClick: run }));
}

export function render(app) {
  const refresh = () => app.navigate('settings');
  const el = h('section', { class: 'screen settings' },
    h('div', { class: 'screen-head' },
      h('h1', { text: '設定' }),
      h('div', { class: 'bar-actions' },
        h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') }),
        h('button', { class: 'btn', text: '回主選單', onClick: () => app.closeSlot() }))),
    h('div', { class: 'panel-grid' },
      h('div', { class: 'panel-col' }, speedSection(app, refresh), autoSection(app, refresh), musicSection(app, refresh), soundSection(app, refresh), strongFxSection(app, refresh), deleteSection(app)),
      h('div', { class: 'panel-col' }, exportSection(app), importSection(app, refresh))));
  return { el };
}
