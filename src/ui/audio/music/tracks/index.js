// 所有音樂資料的入口:主選單、各章戰鬥曲、勝負短曲、各章環境音。
import { MENU_TRACK } from './menu.js';
import { LOSE_STINGER, WIN_STINGER } from './stingers.js';

export const MUSIC_TRACKS = {
  menu: MENU_TRACK,
  battle: {},
  stingers: { win: WIN_STINGER, lose: LOSE_STINGER },
  ambiences: {},
};
