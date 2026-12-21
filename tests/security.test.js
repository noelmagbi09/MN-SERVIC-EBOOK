'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');

const Security = require('../js/core/security.js');

function hex(bytes) {
  return Buffer.from(bytes).toString('hex');
}

test('SHA-256 : vecteurs de référence NIST', () => {
  const vectors = [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'],
    ['a'.repeat(1000), nodeCrypto.createHash('sha256').update('a'.repeat(1000)).digest('hex')]
  ];

  vectors.forEach(([input, expected]) => {
    assert.equal(hex(Security.sha256(input)), expected, `SHA-256 échoué pour "${input.slice(0, 12)}"`);
  });
});

test('HMAC-SHA256 : vecteurs RFC 4231', () => {
  const key = Buffer.from('Jefe');
  const message = 'what do ya want for nothing?';
  assert.equal(
    hex(Security.hmacSha256(new Uint8Array(key), new Uint8Array(Buffer.from(message)))),
    '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'
  );

  const longKey = new Uint8Array(131).fill(0xaa);
  assert.equal(
    hex(Security.hmacSha256(longKey, new Uint8Array(Buffer.from('Test Using Larger Than Block-Size Key - Hash Key First')))),
    '60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54'
  );
});

test('PBKDF2-HMAC-SHA256 : identique à node:crypto', () => {
  const cases = [
    { password: 'AncienMotDePasse@1', salt: 'sel-de-test-abc', iterations: 1 },
    { password: 'motdepasse', salt: 'sel-de-test-abc', iterations: 4096 },
    { password: 'p@ssw0rd-éàü', salt: 'sel-\u0000-binaire', iterations: 1000 }
  ];

  cases.forEach(({ password, salt, iterations }) => {
    const expected = nodeCrypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
    const actual = Security.pbkdf2Sha256Js(
      new Uint8Array(Buffer.from(password)),
      new Uint8Array(Buffer.from(salt)),
      iterations
    );
    assert.equal(hex(actual), expected.toString('hex'),
      `PBKDF2 différent (${iterations} itérations)`);
  });
});

test('Base64 : aller-retour sur des octets arbitraires', () => {
  for (let length = 0; length < 20; length += 1) {
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) bytes[i] = (i * 37 + length) % 256;
    const encoded = Security.bytesToBase64(bytes);
    assert.equal(Buffer.from(Security.base64ToBytes(encoded)).toString('hex'), Buffer.from(bytes).toString('hex'));
  }
});

test('hashPassword / verifyPassword : succès et échecs', async () => {
  const record = await Security.hashPassword('MotDePasse@Test1');
  assert.equal(record.algo, 'PBKDF2-SHA256');
  assert.ok(record.salt.length > 10);
  assert.ok(record.hash.length > 10);
  assert.equal(record.hash.includes('MotDePasse'), false, 'le hash ne doit pas contenir le mot de passe');

  assert.equal(await Security.verifyPassword('MotDePasse@Test1', record), true);
  assert.equal(await Security.verifyPassword('MotDePasse@Test2', record), false);
  assert.equal(await Security.verifyPassword('', record), false);
  assert.equal(await Security.verifyPassword('MotDePasse@Test1', null), false);
});

test('deux hachages du même mot de passe utilisent des sels différents', async () => {
  const [a, b] = await Promise.all([
    Security.hashPassword('mot-de-passe-unique'),
    Security.hashPassword('mot-de-passe-unique')
  ]);
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.hash, b.hash);
  assert.equal(await Security.verifyPassword('mot-de-passe-unique', a), true);
  assert.equal(await Security.verifyPassword('mot-de-passe-unique', b), true);
});

test('migration des anciens comptes en clair', async () => {
  const legacy = { id: 'usr_1', email: 'a@b.ci', password: 'AncienMotDePasse1' };
  const migrated = await Security.migrateLegacyUser(legacy);
  assert.equal('password' in migrated, false);
  assert.ok(migrated.hash);
  assert.equal(await Security.verifyPassword('AncienMotDePasse1', migrated), true);
  assert.equal(await Security.verifyPassword('mauvais', migrated), false);
});

test('constantTimeEqual compare octets et chaînes', () => {
  assert.equal(Security.constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true);
  assert.equal(Security.constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4])), false);
  assert.equal(Security.constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3])), false);
});

test('randomHex produit des valeurs de la bonne longueur', () => {
  assert.match(Security.randomHex(16), /^[0-9a-f]{32}$/);
  assert.notEqual(Security.randomHex(16), Security.randomHex(16));
});
