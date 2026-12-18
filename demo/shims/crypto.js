'use strict';
const { Buffer } = require('buffer');
function randomBytes(n) {
  const b = Buffer.from(crypto.getRandomValues(new Uint8Array(n)));
  const orig = b.toString.bind(b);
  b.toString = (enc, ...r) => enc === 'base64url'
    ? orig('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : orig(enc, ...r);
  return b;
}
module.exports = {
  randomBytes,
  randomInt: (min, max) => min + (crypto.getRandomValues(new Uint32Array(1))[0] % (max - min)),
  timingSafeEqual: (a, b) => a.length === b.length && a.every((x, i) => x === b[i]),
};
