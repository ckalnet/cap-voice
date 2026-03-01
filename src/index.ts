import { registerPlugin } from '@capacitor/core';

import type { CapVoicePlugin } from './definitions';

const CapVoice = registerPlugin<CapVoicePlugin>('CapVoice', {
  web: () => import('./web').then((m) => new m.CapVoiceWeb()),
});

export * from './definitions';
export { CapVoice };
