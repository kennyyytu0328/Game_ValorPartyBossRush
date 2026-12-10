import { t } from '../../i18n/index.js';
// Share flow: picture + text through the share menu, else text only, else download + clipboard.
// Each toast has a version for when the clipboard write worked and one for when it did not.
// Read when shown, so a language switch changes them.
const toastFallback = () => ({ copied: t('share.toast.fallbackCopied'), notCopied: t('share.toast.fallback') });
const toastFailed = () => ({ copied: t('share.toast.failedCopied'), notCopied: t('share.toast.failed') });
// Safari can still be saving the file when the click returns; revoking the link early breaks the download.
const REVOKE_DELAY_MS = 60_000;

function errorName(err) {
  return err && typeof err === 'object' ? err.name : '';
}

async function downloadAndCopy({ file, text, url }, env, messages) {
  env.download(file);
  let copied = true;
  try {
    await env.copyText(`${text} ${url}`);
  } catch {
    // The picture is already saved; a blocked clipboard only loses the caption.
    copied = false;
  }
  env.toast(copied ? messages.copied : messages.notCopied);
  return 'downloaded';
}

function sharePayload({ file, text, url }, env) {
  const canFiles = typeof env.canShare === 'function' && env.canShare({ files: [file] });
  return canFiles ? { files: [file], text, url } : { text, url };
}

// fromTap: the share was started by the tap itself, so a NotAllowedError is not about a stale tap
// and another tap would fail the same way.
export async function shareCard(payload, env = browserEnv(), { fromTap = false } = {}) {
  if (typeof env.share !== 'function') return downloadAndCopy(payload, env, toastFallback());
  try {
    await env.share(sharePayload(payload, env));
    return 'shared';
  } catch (err) {
    if (errorName(err) === 'AbortError') return 'cancelled';
    if (errorName(err) === 'NotAllowedError' && !fromTap) return 'needsTap';
    return downloadAndCopy(payload, env, toastFailed());
  }
}

function downloadFile(file) {
  const href = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = href;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), REVOKE_DELAY_MS);
}

export function browserEnv({ toast = () => {} } = {}) {
  const nav = globalThis.navigator;
  return {
    share: typeof nav?.share === 'function' ? (data) => nav.share(data) : undefined,
    canShare: typeof nav?.canShare === 'function' ? (data) => nav.canShare(data) : undefined,
    download: downloadFile,
    copyText: (text) => (nav?.clipboard ? nav.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'))),
    toast,
  };
}
