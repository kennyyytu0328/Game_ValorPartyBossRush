// The EN / 中文 switch shown on the title and Settings screens.
import { LANGS, getLang, t } from '../i18n/index.js';
import { h } from './dom.js';

export function languageButtons(app) {
  const current = getLang();
  return LANGS.map((lang) => h('button', {
    class: `btn choice${lang === current ? ' active' : ''}`,
    text: t(`lang.name.${lang}`),
    onClick: () => app.setLanguage(lang),
    attrs: { 'aria-pressed': lang === current, lang, 'data-lang': lang },
  }));
}

export function languageToggle(app) {
  return h('div', { class: 'lang-toggle', attrs: { role: 'group', 'aria-label': t('settings.language') } }, ...languageButtons(app));
}
