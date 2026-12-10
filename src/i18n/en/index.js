// English catalog (source text). Add an area: one import + one spread.
import bosses1 from './bosses-1.js';
import bosses2 from './bosses-2.js';

const core = {
  'lang.name.en': 'EN',
  'lang.name.zh-Hant': '中文',
  'settings.language': 'Language / 語言',
};

export default { ...core, ...bosses1, ...bosses2 };
