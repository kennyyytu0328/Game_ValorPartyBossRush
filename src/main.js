import { createStorage } from './save/storage.js';
import { createApp } from './ui/app.js';
import { createAudio } from './ui/audio/engine.js';
import { registerServiceWorker } from './pwa/register.js';

const audio = createAudio();
const unlockAudio = () => audio.unlock();
document.addEventListener('click', unlockAudio, { passive: true });
document.addEventListener('touchend', unlockAudio, { passive: true });

const app = createApp(document.getElementById('app'), { storage: createStorage(), audio });
const joinCode = new URLSearchParams(globalThis.location?.search ?? '').get('join');
if (joinCode) {
  app.navigate('coop', { joinCode });
} else {
  app.navigate('menu');
}
registerServiceWorker();
