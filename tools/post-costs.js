#!/usr/bin/env node
// Post costs into the trip's expenses letterbox without knowing the passphrase.
// The costs are encrypted to the public `inboxKey` in trip.json; only a device
// unlocked with the family passphrase can open them, add them and clear the box.
//
//   node tools/post-costs.js trip.json costs.json   # rewrites trip.json in place
//
// costs.json: [ { "k": "2026-12-16|fl16b", "amt": 3853.85, "cur": "AUD", "cat": "transport" },
//               { "day": "2026-12-20", "text": "Tuk-tuk", "amt": 900, "cur": "LKR", "cat": "transport" } ]
const fs = require('fs');
const { webcrypto } = require('crypto');
const subtle = webcrypto.subtle;
const b64 = (u8) => Buffer.from(u8).toString('base64');

(async () => {
  const [tripPath, costsPath] = process.argv.slice(2);
  if (!tripPath || !costsPath) { console.error('usage: post-costs.js trip.json costs.json'); process.exit(2); }
  const trip = JSON.parse(fs.readFileSync(tripPath, 'utf8'));
  const costs = JSON.parse(fs.readFileSync(costsPath, 'utf8'));
  if (!trip.inboxKey) { console.error('No inboxKey yet: open the site once on a device with expenses unlocked.'); process.exit(1); }
  const pub = await subtle.importKey('jwk', trip.inboxKey, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const eph = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
  const key = await subtle.deriveKey({ name: 'ECDH', public: pub }, eph.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(costs))));
  const epk = await subtle.exportKey('jwk', eph.publicKey);
  const entry = { id: 'L' + Date.now().toString(36) + b64(webcrypto.getRandomValues(new Uint8Array(4))).replace(/[^\w]/g, ''), epk: { kty: epk.kty, crv: epk.crv, x: epk.x, y: epk.y }, iv: b64(iv), ct: b64(ct) };
  trip.inbox = (trip.inbox || []).concat(entry);
  fs.writeFileSync(tripPath, JSON.stringify(trip, null, 2) + '\n');
  console.log('Posted letter', entry.id, 'with', costs.length, 'costs');
})();
