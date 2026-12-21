/* ==========================================================================
   MN SERVIC EBOOK - SÉCURITÉ DES MOTS DE PASSE (navigateur + Node.js)
   PBKDF2-HMAC-SHA256 avec sel aléatoire. Aucun mot de passe en clair.
   Utilise WebCrypto quand disponible (https / localhost), sinon une
   implémentation JS pure afin de fonctionner aussi en file://.
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MNESecurity = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ALGO = 'PBKDF2-SHA256';
  const PBKDF2_ITERATIONS = 210000; // WebCrypto (rapide)
  const PBKDF2_FALLBACK_ITERATIONS = 30000; // JS pur (compatible file://)
  const SALT_BYTES = 16;
  const KEY_BYTES = 32;

  /* ------------------------------ SHA-256 (JS pur) ------------------------ */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function rotr(value, shift) {
    return ((value >>> shift) | (value << (32 - shift))) >>> 0;
  }

  function toBytes(input) {
    if (input instanceof Uint8Array) return input;
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (Array.isArray(input)) return Uint8Array.from(input);
    if (typeof input === 'string') return new TextEncoder().encode(input);
    throw new TypeError('Type de données non supporté pour SHA-256');
  }

  function sha256(input) {
    const message = toBytes(input);
    const length = message.length;
    const paddedLength = (((length + 8) >> 6) + 1) << 6;
    const padded = new Uint8Array(paddedLength);
    padded.set(message);
    padded[length] = 0x80;

    const view = new DataView(padded.buffer);
    const bitLengthHigh = Math.floor(length / 0x20000000);
    const bitLengthLow = (length << 3) >>> 0;
    view.setUint32(paddedLength - 8, bitLengthHigh);
    view.setUint32(paddedLength - 4, bitLengthLow);

    const H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    const W = new Uint32Array(64);

    for (let offset = 0; offset < paddedLength; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        W[i] = view.getUint32(offset + i * 4);
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }

      let a = H[0];
      let b = H[1];
      let c = H[2];
      let d = H[3];
      let e = H[4];
      let f = H[5];
      let g = H[6];
      let h = H[7];

      for (let i = 0; i < 64; i += 1) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      H[0] = (H[0] + a) >>> 0;
      H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0;
      H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0;
      H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0;
      H[7] = (H[7] + h) >>> 0;
    }

    const digest = new Uint8Array(32);
    const digestView = new DataView(digest.buffer);
    for (let i = 0; i < 8; i += 1) {
      digestView.setUint32(i * 4, H[i]);
    }
    return digest;
  }

  function concatBytes(...chunks) {
    const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const output = new Uint8Array(total);
    let offset = 0;
    chunks.forEach((chunk) => {
      output.set(chunk, offset);
      offset += chunk.length;
    });
    return output;
  }

  function hmacSha256(key, message) {
    const normalizedKey = key.length > 64 ? sha256(key) : key;
    const block = new Uint8Array(64);
    block.set(normalizedKey);
    const inner = new Uint8Array(64);
    const outer = new Uint8Array(64);
    for (let i = 0; i < 64; i += 1) {
      inner[i] = block[i] ^ 0x36;
      outer[i] = block[i] ^ 0x5c;
    }
    return sha256(concatBytes(outer, sha256(concatBytes(inner, message))));
  }

  /** PBKDF2-HMAC-SHA256 première fonction (dkLen <= 32 octets). */
  function pbkdf2Sha256Js(password, salt, iterations) {
    const block = concatBytes(salt, new Uint8Array([0, 0, 0, 1]));
    let u = hmacSha256(password, block);
    const output = u.slice();
    for (let i = 1; i < iterations; i += 1) {
      u = hmacSha256(password, u);
      for (let j = 0; j < output.length; j += 1) {
        output[j] ^= u[j];
      }
    }
    return output;
  }

  /* --------------------------------- Base64 ------------------------------ */
  const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function bytesToBase64(bytes) {
    let output = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      output += B64_CHARS[b0 >> 2];
      output += B64_CHARS[((b0 & 0x03) << 4) | ((b1 === undefined ? 0 : b1) >> 4)];
      output += b1 === undefined ? '=' : B64_CHARS[((b1 & 0x0f) << 2) | ((b2 === undefined ? 0 : b2) >> 6)];
      output += b2 === undefined ? '=' : B64_CHARS[b2 & 0x3f];
    }
    return output;
  }

  function base64ToBytes(input) {
    const cleaned = String(input || '').replace(/[^A-Za-z0-9+/=]/g, '');
    const output = [];
    for (let i = 0; i < cleaned.length; i += 4) {
      const c0 = B64_CHARS.indexOf(cleaned[i]);
      const c1 = B64_CHARS.indexOf(cleaned[i + 1]);
      const c2 = B64_CHARS.indexOf(cleaned[i + 2]);
      const c3 = B64_CHARS.indexOf(cleaned[i + 3]);
      if (c0 < 0 || c1 < 0) break;
      output.push((c0 << 2) | (c1 >> 4));
      if (c2 >= 0) output.push(((c1 & 0x0f) << 4) | (c2 >> 2));
      if (c3 >= 0) output.push(((c2 & 0x03) << 6) | c3);
    }
    return Uint8Array.from(output);
  }

  /* ------------------------------ Crypto helpers ------------------------- */
  function getCrypto() {
    if (typeof globalThis !== 'undefined' && globalThis.crypto) return globalThis.crypto;
    return null;
  }

  function hasWebCrypto() {
    const cryptoObj = getCrypto();
    return Boolean(cryptoObj && cryptoObj.subtle && typeof cryptoObj.subtle.deriveBits === 'function');
  }

  function randomBytes(length) {
    const bytes = new Uint8Array(length);
    const cryptoObj = getCrypto();
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      cryptoObj.getRandomValues(bytes);
      return bytes;
    }
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
    return bytes;
  }

  function randomHex(length = 16) {
    return Array.from(randomBytes(length), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function constantTimeEqual(a, b) {
    const left = toBytes(a);
    const right = toBytes(b);
    if (left.length !== right.length) return false;
    let difference = 0;
    for (let i = 0; i < left.length; i += 1) {
      difference |= left[i] ^ right[i];
    }
    return difference === 0;
  }

  /** Dérive la clé PBKDF2 (WebCrypto si possible, sinon JS pur). */
  async function derivePasswordKey(password, saltBytes, iterations) {
    const passwordBytes = new TextEncoder().encode(String(password));
    if (hasWebCrypto()) {
      try {
        const key = await getCrypto().subtle.importKey(
          'raw', passwordBytes, { name: 'PBKDF2' }, false, ['deriveBits']
        );
        const bits = await getCrypto().subtle.deriveBits(
          { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
          key,
          KEY_BYTES * 8
        );
        return new Uint8Array(bits);
      } catch (error) {
        // Certains navigateurs refusent WebCrypto hors contexte sécurisé : repli JS.
      }
    }
    return pbkdf2Sha256Js(passwordBytes, saltBytes, iterations);
  }

  /**
   * Hache un mot de passe.
   * @returns {Promise<{algo:string, iterations:number, salt:string, hash:string, createdAt:string}>}
   */
  async function hashPassword(password) {
    if (typeof password !== 'string' || password.length === 0) {
      throw new TypeError('Mot de passe invalide');
    }
    const salt = randomBytes(SALT_BYTES);
    const iterations = hasWebCrypto() ? PBKDF2_ITERATIONS : PBKDF2_FALLBACK_ITERATIONS;
    const derived = await derivePasswordKey(password, salt, iterations);
    return {
      algo: ALGO,
      iterations,
      salt: bytesToBase64(salt),
      hash: bytesToBase64(derived),
      createdAt: new Date().toISOString()
    };
  }

  function needsRehash(record) {
    if (!record || record.algo !== ALGO || !record.salt || !record.hash) return true;
    return Number(record.iterations) < PBKDF2_FALLBACK_ITERATIONS;
  }

  /**
   * Vérifie un mot de passe contre un enregistrement haché.
   * @returns {Promise<boolean>}
   */
  async function verifyPassword(password, record) {
    if (!record || typeof password !== 'string') return false;
    if (!record.hash || !record.salt) return false;
    try {
      const salt = base64ToBytes(record.salt);
      const iterations = Number(record.iterations) || PBKDF2_FALLBACK_ITERATIONS;
      const derived = await derivePasswordKey(password, salt, iterations);
      return constantTimeEqual(derived, base64ToBytes(record.hash));
    } catch (error) {
      return false;
    }
  }

  /**
   * Migre un ancien compte (mot de passe en clair) vers un enregistrement haché.
   * @returns {Promise<object>} utilisateur sans champ `password`.
   */
  async function migrateLegacyUser(user) {
    if (!user) return user;
    const legacyPassword = typeof user.password === 'string' ? user.password : null;
    if (!legacyPassword) return dropPlainPassword(user);
    const hashed = await hashPassword(legacyPassword);
    return dropPlainPassword(Object.assign({}, user, hashed));
  }

  function dropPlainPassword(user) {
    if (!user) return user;
    const clone = Object.assign({}, user);
    delete clone.password;
    return clone;
  }

  return Object.freeze({
    ALGO,
    PBKDF2_ITERATIONS,
    PBKDF2_FALLBACK_ITERATIONS,
    hasWebCrypto,
    hashPassword,
    verifyPassword,
    needsRehash,
    migrateLegacyUser,
    dropPlainPassword,
    randomHex,
    constantTimeEqual,
    // Exportés pour les tests unitaires
    sha256,
    hmacSha256,
    pbkdf2Sha256Js,
    bytesToBase64,
    base64ToBytes
  });
});
