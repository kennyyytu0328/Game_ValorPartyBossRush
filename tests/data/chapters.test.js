import { describe, expect, it } from 'vitest';
import {
  chapterClearMessage,
  chapterTitle,
  latestUnlockedChapter,
  playableChapters,
  upcomingChapterBanner,
} from '../../src/data/chapters.js';

describe('chapters data helpers', () => {
  it('derives playable chapters from boss data in ascending order', () => {
    const chapters = playableChapters();
    expect(chapters.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(chapters[0].title).toBe('第一章・迷霧森林');
    expect(chapters[1].title).toBe('第二章・熔岩地穴');
    expect(chapters[2].title).toBe('第三章・寒霜雪原');
    expect(chapters[3].title).toBe('第四章・虛空深淵');
    expect(chapters[4].title).toBe('第五章・天空神殿');
    expect(chapters[5].title).toBe('第六章・深海遺跡');
    expect(chapters[6].title).toBe('第七章・毒沼');
  });

  it('announces next chapter unlock when next chapter exists, and upcoming when at the last chapter', () => {
    expect(chapterClearMessage(1)).toBe('第一章・迷霧森林通關！第二章・熔岩地穴已解鎖！');
    expect(chapterClearMessage(2)).toBe('第二章・熔岩地穴通關！第三章・寒霜雪原已解鎖！');
    expect(chapterClearMessage(3)).toBe('第三章・寒霜雪原通關！第四章・虛空深淵已解鎖！');
    expect(chapterClearMessage(4)).toBe('第四章・虛空深淵通關！第五章・天空神殿已解鎖！');
    expect(chapterClearMessage(5)).toBe('第五章・天空神殿通關！第六章・深海遺跡已解鎖！');
    expect(chapterClearMessage(6)).toBe('第六章・深海遺跡通關！第七章・毒沼已解鎖！');
    expect(chapterClearMessage(7)).toBe('第七章・毒沼通關！更多章節製作中，先回去挑戰三星吧！');
  });

  it('scales cleanly to arbitrary future chapters without hardcoded strings', () => {
    const tenChapterBosses = Array.from({ length: 10 }, (_, i) => ({ chapter: i + 1 }));
    expect(playableChapters(tenChapterBosses)).toHaveLength(10);
    expect(chapterTitle(10)).toBe('第10章');
    expect(chapterClearMessage(9, tenChapterBosses)).toBe('第9章通關！第10章已解鎖！');
    expect(chapterClearMessage(10, tenChapterBosses)).toBe('第10章通關！更多章節製作中，先回去挑戰三星吧！');
    expect(upcomingChapterBanner(tenChapterBosses)).toBe('更多章節・製作中');
  });

  it('computes upcoming banner for current boss data', () => {
    expect(upcomingChapterBanner()).toBe('更多章節・製作中');
  });

  it('picks the highest unlocked chapter for the map default tab', () => {
    const nodes = [
      { chapter: 1, status: 'cleared' },
      { chapter: 2, status: 'cleared' },
      { chapter: 3, status: 'open' },
      { chapter: 4, status: 'locked' },
    ];
    expect(latestUnlockedChapter(nodes)).toBe(3);
  });
});
