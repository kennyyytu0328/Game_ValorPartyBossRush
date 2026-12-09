// Single source of truth for chapter metadata and data-driven chapter text helpers.
import { BOSSES } from './bosses.js';

export const CHAPTER_CATALOG = [
  { id: 1, title: '第一章・迷霧森林' },
  { id: 2, title: '第二章・熔岩地穴' },
  { id: 3, title: '第三章・寒霜雪原' },
  { id: 4, title: '第四章・虛空深淵' },
  { id: 5, title: '第五章・天空神殿' },
  { id: 6, title: '第六章・深海遺跡' },
];

export const CHAPTER_BY_ID = Object.fromEntries(CHAPTER_CATALOG.map((c) => [c.id, c]));

export function chapterTitle(id) {
  return CHAPTER_BY_ID[id]?.title ?? `第${id}章`;
}

// Playable chapters are derived directly from BOSSES so UI never drifts from boss data.
export function playableChapters(bosses = BOSSES) {
  const ids = [...new Set(bosses.map((b) => b.chapter))].sort((a, b) => a - b);
  return ids.map((id) => ({ id, title: chapterTitle(id) }));
}

export function hasChapter(id, bosses = BOSSES) {
  return bosses.some((b) => b.chapter === id);
}

export function latestUnlockedChapter(nodes, fallback = 1) {
  return nodes.reduce(
    (max, n) => (n.status !== 'locked' && n.chapter > max ? n.chapter : max),
    fallback,
  );
}

export function upcomingChapterBanner(bosses = BOSSES) {
  const chapters = playableChapters(bosses);
  const lastId = chapters.length ? chapters[chapters.length - 1].id : 0;
  const next = CHAPTER_BY_ID[lastId + 1];
  return next ? `${next.title}・製作中` : '更多章節・製作中';
}

export function chapterClearMessage(chapterId, bosses = BOSSES) {
  const cur = chapterTitle(chapterId);
  const nextId = chapterId + 1;
  if (hasChapter(nextId, bosses)) {
    return `${cur}通關！${chapterTitle(nextId)}已解鎖！`;
  }
  const next = CHAPTER_BY_ID[nextId];
  const upcoming = next ? `${next.title}製作中` : '更多章節製作中';
  return `${cur}通關！${upcoming}，先回去挑戰三星吧！`;
}
