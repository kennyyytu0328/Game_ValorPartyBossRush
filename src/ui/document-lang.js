// Mirrors the current language onto the page chrome (html lang, tab title, rotate-device overlay).
import { getLang, t } from '../i18n/index.js';

export function applyDocumentLang() {
  if (typeof document === 'undefined') return;
  if (document.documentElement) document.documentElement.lang = getLang();
  document.title = t('app.title');
  const overlay = document.getElementById?.('portrait-overlay');
  if (overlay) overlay.textContent = t('app.rotateDevice');
}
