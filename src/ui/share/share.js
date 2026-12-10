// Share flow: picture + text through the share menu, else text only, else download + clipboard.
const TOAST_FALLBACK = '已下載戰績圖,文字已複製';
const TOAST_FAILED = '分享失敗,已改為下載圖片';

function errorName(err) {
  return err && typeof err === 'object' ? err.name : '';
}

async function downloadAndCopy({ file, text, url }, env, message) {
  env.download(file);
  try {
    await env.copyText(`${text} ${url}`);
  } catch {
    // The picture is already saved; a blocked clipboard only loses the caption.
  }
  env.toast(message);
  return 'downloaded';
}

function sharePayload({ file, text, url }, env) {
  const canFiles = typeof env.canShare === 'function' && env.canShare({ files: [file] });
  return canFiles ? { files: [file], text, url } : { text, url };
}

// fromTap: the share was started by the tap itself, so a NotAllowedError is not about a stale tap
// and another tap would fail the same way.
export async function shareCard(payload, env = browserEnv(), { fromTap = false } = {}) {
  if (typeof env.share !== 'function') return downloadAndCopy(payload, env, TOAST_FALLBACK);
  try {
    await env.share(sharePayload(payload, env));
    return 'shared';
  } catch (err) {
    if (errorName(err) === 'AbortError') return 'cancelled';
    if (errorName(err) === 'NotAllowedError' && !fromTap) return 'needsTap';
    return downloadAndCopy(payload, env, TOAST_FAILED);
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
  setTimeout(() => URL.revokeObjectURL(href), 0);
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
