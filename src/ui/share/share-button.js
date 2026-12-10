// Win-screen share button. The card is drawn as soon as the screen opens, so a tap can open the
// share menu right away (iPhone Safari only allows it shortly after a tap).
import { t } from '../../i18n/index.js';
import { h } from '../dom.js';
import { GAME_URL, buildShareCardModel, shareText } from './card-model.js';
import { renderShareCard } from './card-draw.js';
import { browserEnv, shareCard } from './share.js';

const LABEL_KEY = { idle: 'share.btn.idle', busy: 'share.btn.busy', tap: 'share.btn.tap' };
const label = (name) => t(LABEL_KEY[name]);
const DEFAULT_DEPS = { renderShareCard, shareCard };

export function createShareButton(app, input, deps = DEFAULT_DEPS) {
  const model = buildShareCardModel(input);
  const ctrl = new AbortController();
  let file = null;
  let waiting = false;
  let sharing = false;

  const el = h('button', { class: 'btn', text: label('idle'), onClick: onTap });
  const setLabel = (text, disabled) => { el.textContent = text; el.disabled = disabled; };

  async function doShare(fromTap) {
    sharing = true;
    el.disabled = true;
    const env = deps.env ?? browserEnv({ toast: (msg) => app.toast(msg) });
    let outcome = 'failed';
    try {
      outcome = await deps.shareCard({ file, text: shareText(model), url: GAME_URL }, env, { fromTap });
    } catch {
      app.toast(t('share.err.share'));
    }
    sharing = false;
    if (ctrl.signal.aborted) return;
    setLabel(outcome === 'needsTap' ? label('tap') : label('idle'), false);
  }

  function onTap() {
    if (sharing || waiting || ctrl.signal.aborted) return;
    if (file) {
      doShare(true);
      return;
    }
    waiting = true;
    setLabel(label('busy'), true);
  }

  deps.renderShareCard(model, { signal: ctrl.signal }).then((made) => {
    if (ctrl.signal.aborted) return;
    file = made;
    if (waiting) {
      waiting = false;
      doShare(false);
    }
  }, () => {
    // Cancelled by leaving the screen: nothing to do. Any other failure: no picture, so no button.
    if (ctrl.signal.aborted) return;
    if (waiting) app.toast(t('share.err.render'));
    el.remove();
  });

  return {
    el,
    dispose: () => {
      ctrl.abort();
      file = null;
    },
  };
}
