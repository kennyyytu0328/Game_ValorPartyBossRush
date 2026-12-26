import { createStorage } from './save/storage.js';
import { createApp } from './ui/app.js';
import { createAudio } from './ui/audio/engine.js';
import { createMusicDirector } from './ui/audio/music/director.js';
import { createSequencer } from './ui/audio/music/sequencer.js';
import { MUSIC_TRACKS } from './ui/audio/music/tracks/index.js';
import { loadLangPref, setLang } from './i18n/index.js';
import { applyDocumentLang } from './ui/document-lang.js';
import { installFitScale } from './ui/fit-scale.js';
import { registerServiceWorker } from './pwa/register.js';

setLang(loadLangPref());
applyDocumentLang();
installFitScale();

const audio = createAudio();
const music = createMusicDirector({ audio, tracks: MUSIC_TRACKS, createSequencer });
const unlockAudio = () => audio.unlock();
document.addEventListener('click', unlockAudio, { passive: true });
document.addEventListener('touchend', unlockAudio, { passive: true });

const app = createApp(document.getElementById('app'), { storage: createStorage(), audio, music });
const joinCode = new URLSearchParams(globalThis.location?.search ?? '').get('join');
if (joinCode) {
  app.navigate('coop', { joinCode });
} else {
  app.navigate('menu');
}
registerServiceWorker();
