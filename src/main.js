import { createStorage } from './save/storage.js';
import { createApp } from './ui/app.js';

const app = createApp(document.getElementById('app'), { storage: createStorage() });
app.navigate('menu');
