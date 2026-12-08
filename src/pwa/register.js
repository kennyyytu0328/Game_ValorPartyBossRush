// Registers the offline service worker on the published site.
// Skipped for the single-file build (file:), browsers without service workers, and the local dev server
// unless the URL asks for it with ?sw=1 (so cached files never hide local edits).
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

export function registerServiceWorker({ location = globalThis.location, navigator = globalThis.navigator } = {}) {
  if (!location || (location.protocol !== 'http:' && location.protocol !== 'https:')) return false;
  if (!navigator?.serviceWorker) return false;
  const params = new URLSearchParams(location.search ?? '');
  if (LOCAL_HOSTS.has(location.hostname) && params.get('sw') !== '1') return false;
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // Offline play is a bonus: a failed registration must never stop the game.
  });
  return true;
}
