'use strict';

var core = require('@capacitor/core');

const CapVoice = core.registerPlugin('CapVoice', {
    web: () => Promise.resolve().then(function () { return web; }).then((m) => new m.CapVoiceWeb()),
});

class CapVoiceWeb extends core.WebPlugin {
    async echo(options) {
        console.log('ECHO', options);
        return options;
    }
}

var web = /*#__PURE__*/Object.freeze({
    __proto__: null,
    CapVoiceWeb: CapVoiceWeb
});

exports.CapVoice = CapVoice;
//# sourceMappingURL=plugin.cjs.js.map
