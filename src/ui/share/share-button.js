// Win-screen share button. The card is drawn as soon as the screen opens, so a tap can open the
// share menu right away (iPhone Safari only allows it shortly after a tap).
import { h } from '../dom.js';
import { GAME_URL, buildShareCardModel, shareText } from './card-model.js';
import { renderShareCard } from './card-draw.js';
import { browserEnv, shareCard } from './share.js';

const LABEL = { idle: '📤 分享戰績', busy: '產生中…', tap: '點一下分享' };
// Only reached if even the download fallback throws.
const SHARE_ERROR = '分享失敗,請再試一次';
const RENDER_ERROR = '戰績圖產生失敗,請稍後再試';
const DEFAULT_DEPS = { renderShareCard, shareCard };

export function createShareButton(app, input, deps = DEFAULT_DEPS) {
  const model = buildShareCardModel(input);
  const ctrl = new AbortController();
  let file = null;
  let waiting = false;
  let sharing = false;

  const el = h('button', { class: 'btn', text: LABEL.idle, onClick: onTap });
  const setLabel = (text, disabled) => { el.textContent = text; el.disabled = disabled; };

  async function doShare(fromTap) {
    sharing = true;
    el.disabled = true;
    const env = deps.env ?? browserEnv({ toast: (msg) => app.toast(msg) });
    let outcome = 'failed';
    try {
      outcome = await deps.shareCard({ file, text: shareText(model), url: GAME_URL }, env, { fromTap });
    } catch {
      app.toast(SHARE_ERROR);
    }
    sharing = false;
    if (ctrl.signal.aborted) return;
    setLabel(outcome === 'needsTap' ? LABEL.tap : LABEL.idle, false);
  }

  function onTap() {
    if (sharing || waiting || ctrl.signal.aborted) return;
    if (file) {
      doShare(true);
      return;
    }
    waiting = true;
    setLabel(LABEL.busy, true);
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
    if (waiting) app.toast(RENDER_ERROR);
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
