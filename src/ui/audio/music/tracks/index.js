// 所有音樂資料的入口:主選單、各章戰鬥曲、勝負短曲、各章環境音。
import { MENU_TRACK } from './menu.js';
import { LOSE_STINGER, WIN_STINGER } from './stingers.js';
import { CHAPTER_1_TRACK } from './chapter-1.js';
import { CHAPTER_2_TRACK } from './chapter-2.js';
import { AMBIENCES } from './ambiences.js';

export const MUSIC_TRACKS = {
  menu: MENU_TRACK,
  battle: { 1: CHAPTER_1_TRACK, 2: CHAPTER_2_TRACK },
  stingers: { win: WIN_STINGER, lose: LOSE_STINGER },
  ambiences: AMBIENCES,
};
