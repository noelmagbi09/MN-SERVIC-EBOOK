'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.BCRYPT_ROUNDS = '4';
process.env.JWT_SECRET = 'secret-de-test-uniquement-32-caracteres-minimum';
process.env.DOWNLOAD_TOKEN_SECRET = 'secret-download-test';

const security = require('../lib/security');

test('hachage et vérification bcrypt', async () => {
  const hash = await security.hashPassword('MotDePasse@Test1');
  assert.match(hash, /^\$2[aby]\$/);
  assert.equal(hash.includes('MotDePasse'), false);

  assert.equal(await security.verifyPassword('MotDePasse@Test1', hash), true);
  assert.equal(await security.verifyPassword('MotDePasse@Test2', hash), false);
  assert.equal(await security.verifyPassword('', hash), false);
  assert.equal(await security.verifyPassword('MotDePasse@Test1', null), false);
});

test('mot de passe trop court refusé', async () => {
  await assert.rejects(() => security.hashPassword('abc'), /au moins 8 caractères/);
});

test('jeton JWT : signature et altération', () => {
  const token = security.signAccessToken({ id: 'usr_1', role: 'ADMIN', email: 'admin@mnservic.ci' });
  const payload = security.verifyAccessToken(token);
  assert.ok(payload);
  assert.equal(payload.sub, 'usr_1');
  assert.equal(payload.role, 'ADMIN');

  const tampered = `${token.slice(0, -3)}abc`;
  assert.equal(security.verifyAccessToken(tampered), null);
  assert.equal(security.verifyAccessToken('nawak'), null);
});

test('jeton de téléchargement signé : valide, altéré, expiré', () => {
  const token = security.signDownloadToken({ orderId: 'ord_1', bookId: 'mne-bk-001', userId: 'usr_1' }, 60);
  const payload = security.verifyDownloadToken(token);
  assert.ok(payload);
  assert.equal(payload.orderId, 'ord_1');
  assert.equal(payload.bookId, 'mne-bk-001');

  const [encoded, signature] = token.split('.');
  const forged = `${Buffer.from(JSON.stringify({ orderId: 'ord_2', bookId: 'mne-bk-999', userId: 'usr_1', exp: 9999999999 })).toString('base64url')}.${signature}`;
  assert.equal(security.verifyDownloadToken(forged), null, 'charge utile modifiée refusée');
  assert.equal(security.verifyDownloadToken(`${encoded}.${signature.slice(0, -2)}xx`), null);
  assert.equal(security.verifyDownloadToken('abc'), null);
  assert.equal(security.verifyDownloadToken(null), null);

  // Jeton forcément expiré : la fonction borne la durée minimale à 30 s,
  // on fabrique donc un jeton dont l'expiration est passée.
  const expiredPayload = Buffer.from(JSON.stringify({
    orderId: 'ord_1', bookId: 'mne-bk-001', userId: 'usr_1', exp: Math.floor(Date.now() / 1000) - 10
  })).toString('base64url');
  const crypto = require('node:crypto');
  const signature2 = crypto.createHmac('sha256', process.env.DOWNLOAD_TOKEN_SECRET)
    .update(expiredPayload).digest('base64url');
  assert.equal(security.verifyDownloadToken(`${expiredPayload}.${signature2}`), null);
});

test('signature de webhook', () => {
  const body = Buffer.from(JSON.stringify({ transaction_id: 'TX1', status: 'success' }));
  const signature = security.signWebhookPayload(body, 'secret-webhook');
  assert.equal(security.verifyWebhookSignature(body, signature, 'secret-webhook'), true);
  assert.equal(security.verifyWebhookSignature(body, signature, 'mauvais-secret'), false);
  assert.equal(security.verifyWebhookSignature(body, '', 'secret-webhook'), false);

  const modified = Buffer.from(JSON.stringify({ transaction_id: 'TX1', status: 'failed' }));
  assert.equal(security.verifyWebhookSignature(modified, signature, 'secret-webhook'), false);
});
