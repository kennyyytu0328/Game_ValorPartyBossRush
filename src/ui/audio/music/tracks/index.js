// 所有音樂資料的入口:主選單、各章戰鬥曲、勝負短曲、各章環境音。
import { MENU_TRACK } from './menu.js';
import { LOSE_STINGER, WIN_STINGER } from './stingers.js';
import { CHAPTER_1_TRACK } from './chapter-1.js';
import { CHAPTER_2_TRACK } from './chapter-2.js';
import { CHAPTER_3_TRACK } from './chapter-3.js';
import { CHAPTER_4_TRACK } from './chapter-4.js';
import { CHAPTER_5_TRACK } from './chapter-5.js';
import { CHAPTER_6_TRACK } from './chapter-6.js';
import { CHAPTER_7_TRACK } from './chapter-7.js';
import { AMBIENCES } from './ambiences.js';

export const MUSIC_TRACKS = {
  menu: MENU_TRACK,
  battle: { 1: CHAPTER_1_TRACK, 2: CHAPTER_2_TRACK, 3: CHAPTER_3_TRACK, 4: CHAPTER_4_TRACK, 5: CHAPTER_5_TRACK, 6: CHAPTER_6_TRACK, 7: CHAPTER_7_TRACK },
  stingers: { win: WIN_STINGER, lose: LOSE_STINGER },
  ambiences: AMBIENCES,
};
