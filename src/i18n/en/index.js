// English catalog (source text). Add an area: one import + one spread.
import bosses1 from './bosses-1.js';
import bosses2 from './bosses-2.js';
import bosses3 from './bosses-3.js';
import bossesHard from './bosses-hard.js';
import heroes from './heroes.js';
import game from './game.js';
import world from './world.js';
import screens from './screens.js';
import battle from './battle.js';
import coop from './coop.js';
import result from './result.js';

const core = {
  'lang.name.en': 'EN',
  'lang.name.zh-Hant': '中文',
  'settings.language': 'Language / 語言',
};

export default { ...core, ...bosses1, ...bosses2, ...bosses3, ...bossesHard, ...heroes, ...world, ...game, ...screens, ...battle, ...coop, ...result };
