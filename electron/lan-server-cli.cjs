'use strict';

const { startLanServer } = require('./lan-server.cjs');

const instance = startLanServer({
  port: Number(process.env.SYNERGI_PORT || 47820),
  onEvent: (event) => {
    console.log('[Synergi LAN]', event.type, event.payload?.name || event.payload?.title || event.payload?.deviceName || '');
  },
});

const info = instance.getInfo();
console.log('');
console.log('  SYNERGi Shift LAN Companion Server');
console.log(`  URL : ${info.companionUrl}`);
console.log(`  PIN : ${info.pin}`);
console.log(`  Dir : ${info.downloadDir}`);
console.log('');
