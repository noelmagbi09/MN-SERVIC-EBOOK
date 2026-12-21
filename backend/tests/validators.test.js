'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const validators = require('../lib/validators');

test('validation email', () => {
  assert.equal(validators.isEmail('client@mnservic.ci'), true);
  assert.equal(validators.isEmail('a.b+c@gmail.com'), true);
  assert.equal(validators.isEmail('client@'), false);
  assert.equal(validators.isEmail('client..x@gmail.com'), false);
  assert.equal(validators.isEmail(`${'a'.repeat(200)}@x.ci`), false);
});

test('téléphones ivoiriens', () => {
  assert.equal(validators.isPhoneCI('+225 05 46 42 88 48'), true);
  assert.equal(validators.isPhoneCI('0546428848'), true);
  assert.equal(validators.isPhoneCI('0708091011'), true);
  assert.equal(validators.isPhoneCI('0946428848'), false);
  assert.equal(validators.isPhoneCI('054642884'), false);
  assert.equal(validators.normalizePhoneCI('2250546428848'), '0546428848');
  assert.equal(validators.formatPhoneCI('0546428848'), '+225 05 46 42 88 48');
});

test('force du mot de passe', () => {
  assert.equal(validators.isStrongPassword('MotDePasse1'), true);
  assert.equal(validators.isStrongPassword('motdepasse1'), false);
  assert.equal(validators.isStrongPassword('MotDePasse'), false);
  assert.equal(validators.isStrongPassword('Mot1'), false);
});

test('text() nettoie et borne', () => {
  assert.equal(validators.text('  Noel Magbi  ', { min: 2, max: 50 }), 'Noel Magbi');
  assert.equal(validators.text('a', { min: 2, max: 50 }), null);
  assert.equal(validators.text('x'.repeat(60), { min: 1, max: 50 }), null);
  assert.equal(validators.text('a\u0000b', { min: 1, max: 10 }), 'ab');
  assert.equal(validators.text(null, { min: 0, max: 10 }), null);
});

test('integer() et oneOf()', () => {
  assert.equal(validators.integer('25'), 25);
  assert.equal(validators.integer(25.6), 26);
  assert.equal(validators.integer('abc'), null);
  assert.equal(validators.integer(-1, { min: 0 }), null);
  assert.equal(validators.integer(500, { min: 0, max: 100 }), null);

  assert.equal(validators.oneOf('wave', ['WAVE', 'CARD']), 'WAVE');
  assert.equal(validators.oneOf('bitcoin', ['WAVE'], null), null);
  assert.equal(validators.oneOf(undefined, ['WAVE'], 'WAVE'), 'WAVE');
});

test('normalizeOrigin() renvoie un libellé lisible', () => {
  assert.equal(validators.normalizeOrigin('africaine'), 'Africaine');
  assert.equal(validators.normalizeOrigin('EUROPEENNE'), 'Européenne');
  assert.equal(validators.normalizeOrigin('Internationale'), 'Internationale');
  assert.equal(validators.normalizeOrigin('européene'), 'Européenne');
  assert.equal(validators.normalizeOrigin('', 'Européenne'), 'Européenne');
  assert.equal(validators.normalizeOrigin('inconnue'), 'Africaine');
  assert.equal(validators.normalizeOrigin(null), 'Africaine');
});
