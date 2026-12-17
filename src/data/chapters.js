// Single source of truth for chapter metadata and data-driven chapter text helpers.
import { BOSSES } from './bosses.js';
import { t } from '../i18n/index.js';
import { attachKey } from '../i18n/data-text.js';

export const CHAPTER_CATALOG = [1, 2, 3, 4, 5, 6, 7].map((id) => attachKey({ id }, 'title', `chapter.${id}.title`));

export const CHAPTER_BY_ID = Object.fromEntries(CHAPTER_CATALOG.map((c) => [c.id, c]));

export function chapterTitle(id) {
  return CHAPTER_BY_ID[id]?.title ?? t('chapter.fallback', { n: id });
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
  return next ? t('chapter.comingSoon', { title: next.title }) : t('chapter.moreComingSoon');
}

export function chapterClearMessage(chapterId, bosses = BOSSES) {
  const cur = chapterTitle(chapterId);
  const nextId = chapterId + 1;
  if (hasChapter(nextId, bosses)) {
    return t('chapter.clearedUnlocked', { cur, next: chapterTitle(nextId) });
  }
  const next = CHAPTER_BY_ID[nextId];
  const upcoming = next ? t('chapter.upcoming', { title: next.title }) : t('chapter.moreUpcoming');
  return t('chapter.clearedUpcoming', { cur, upcoming });
}
