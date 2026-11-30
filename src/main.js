import { createStorage } from './save/storage.js';
import { createApp } from './ui/app.js';
import { createAudio } from './ui/audio/engine.js';

const audio = createAudio();
const unlockAudio = () => audio.unlock();
document.addEventListener('click', unlockAudio, { passive: true });
document.addEventListener('touchend', unlockAudio, { passive: true });

const app = createApp(document.getElementById('app'), { storage: createStorage(), audio });
app.navigate('menu');
