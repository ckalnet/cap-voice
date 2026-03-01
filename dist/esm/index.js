import { registerPlugin } from '@capacitor/core';
const CapVoice = registerPlugin('CapVoice', {
    web: () => import('./web').then((m) => new m.CapVoiceWeb()),
});
export * from './definitions';
export { CapVoice };
//# sourceMappingURL=index.js.map