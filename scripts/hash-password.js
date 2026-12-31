'use strict';
/**
 * Membuat hash password admin (scrypt) untuk ADMIN_PASSWORD_HASH.
 * Pemakaian:  node scripts/hash-password.js "passwordAnda"
 * Hasil:      ADMIN_PASSWORD_HASH=scrypt:<saltHex>:<keyHex>
 */
const crypto = require('crypto');

const password = process.argv[2];
if (!password) {
    console.error('Pemakaian: node scripts/hash-password.js "passwordAnda"');
    process.exit(1);
}
if (password.length < 12) {
    console.error('Password minimal 12 karakter.');
    process.exit(1);
}
const salt = crypto.randomBytes(16);
const key = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
console.log('ADMIN_PASSWORD_HASH=scrypt:' + salt.toString('hex') + ':' + key.toString('hex'));
