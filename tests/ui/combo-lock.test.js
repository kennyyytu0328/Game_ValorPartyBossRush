import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { activeComboModel, rosterComboTagModel } from '../../src/ui/view-models.js';
import { battleCombos } from '../../src/ui/battle/render.js';
import { FIXTURE_COMBO_ID, installFixtureCombo, grantFixtureComboFrom } from '../combo-fixture.js';

describe('鎖住的守護連攜在畫面上', () => {
  let undo;
  beforeEach(() => {
    const remove = installFixtureCombo();
    const restore = grantFixtureComboFrom('stone-golem');
    undo = () => { restore(); remove(); };
  });
  afterEach(() => undo());
  const pair = ['shield-knight', 'dawn-priest'];

  it('隊伍湊齊鎖住的連攜:顯示鎖頭與在哪裡解鎖', () => {
    const model = activeComboModel(pair, []);
    expect(model.items).toContainEqual({ locked: true, text: '🔒 測試聖壁:打贏森林石巨人後開放' });
  });
  it('解鎖後和一般連攜一樣顯示', () => {
    const model = activeComboModel(pair, [FIXTURE_COMBO_ID]);
    expect(model.items).toContainEqual({ locked: false, text: '【測試聖壁】(聖盾騎士 ＋ 晨光祭司)：測試用的守護連攜' });
    expect(model.title).toBe('✨ 連攜絕招已啟動！');
  });
  it('沒有湊齊任何連攜時是 null', () => {
    expect(activeComboModel(['shield-knight'], [])).toBeNull();
  });
  it('戰鬥中鎖住的連攜沒有按鈕,解鎖後有', () => {
    const heroes = pair.map((id) => ({ id }));
    expect(battleCombos({ heroes, unlockedCombos: [] }).map((c) => c.id)).not.toContain(FIXTURE_COMBO_ID);
    expect(battleCombos({ heroes, unlockedCombos: [FIXTURE_COMBO_ID] }).map((c) => c.id)).toContain(FIXTURE_COMBO_ID);
  });
  it('名單標籤:只有鎖住的連攜時顯示 ⚡連攜🔒;其他情況照舊', () => {
    expect(rosterComboTagModel('shield-knight', [], [])).toMatchObject({ text: '⚡連攜🔒' });
    expect(rosterComboTagModel('shield-knight', ['dawn-priest'], [])).toMatchObject({ text: '⚡連攜🔒' });
    expect(rosterComboTagModel('shield-knight', [], [FIXTURE_COMBO_ID])).toMatchObject({ text: '⚡連攜' });
    expect(rosterComboTagModel('shield-knight', ['dawn-priest'], [FIXTURE_COMBO_ID])).toMatchObject({ text: '⚡可連攜!' });
    expect(rosterComboTagModel('dawn-priest', ['shield-knight'], [])).toMatchObject({ text: '⚡連攜' });
    expect(rosterComboTagModel('star-mage', ['flame-swordsman'], [])).toMatchObject({ text: '⚡可連攜!' });
    expect(rosterComboTagModel('shield-knight', ['shield-knight'], [FIXTURE_COMBO_ID])).toMatchObject({ text: '⚡連攜' });
  });
});
