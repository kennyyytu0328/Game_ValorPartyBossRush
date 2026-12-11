import { describe, it, expect, afterEach } from 'vitest';
import { setLang } from '../../src/i18n/index.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { bannerAbility } from '../../src/ui/battle/render.js';

// 瞬發招式橫幅只帶 abilityId 過線,文字由本機語言解出(英文客人配中文房主也看英文)
describe('instant-ability banner text', () => {
  afterEach(() => setLang('zh-Hant'));
  const def = BOSS_BY_ID['goblin-chief'];
  const banner = { abilityId: 'call-goblins', until: 9 };

  it('resolves name and hint from the local language, not the event', () => {
    setLang('en');
    const ability = bannerAbility(def, banner);
    expect(ability.name).toMatch(/^[\x20-\x7e]+$/);
    expect(ability.hint).toMatch(/^[\x20-\x7e]+$/);
    setLang('zh-Hant');
    expect(bannerAbility(def, banner).name).toMatch(/[\u4e00-\u9fff]/);
  });

  it('no banner, or an unknown ability, shows nothing', () => {
    expect(bannerAbility(def, null)).toBeNull();
    expect(bannerAbility(def, { abilityId: 'nope', until: 9 })).toBeNull();
  });
});
