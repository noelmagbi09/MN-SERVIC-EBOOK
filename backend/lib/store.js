'use strict';

/**
 * Persistance légère par fichiers JSON (sans base de données).
 * Permet de faire tourner l'API immédiatement ; le schéma Prisma reste la
 * cible de production (voir prisma/schema.prisma et database/schema.sql).
 *
 * Les écritures sont atomiques (fichier temporaire + rename) et sérialisées.
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('./config');

const cache = new Map();
let writeQueue = Promise.resolve();

function ensureDataDir() {
  fs.mkdirSync(config.dataDir, { recursive: true });
}

function filePath(name) {
  return path.join(config.dataDir, `${name}.json`);
}

function loadRaw(name, fallback) {
  if (cache.has(name)) return cache.get(name);
  ensureDataDir();
  const file = filePath(name);
  let value = fallback;
  if (fs.existsSync(file)) {
    try {
      value = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (error) {
      console.error(`[store] Fichier ${name}.json illisible, réinitialisation.`, error.message);
      value = fallback;
    }
  }
  cache.set(name, value);
  return value;
}

function persist(name, value) {
  ensureDataDir();
  const file = filePath(name);
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeQueue = writeQueue.then(() => new Promise((resolve, reject) => {
    try {
      fs.writeFileSync(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
      fs.renameSync(temp, file);
      resolve();
    } catch (error) {
      try { fs.unlinkSync(temp); } catch (cleanupError) { /* ignoré */ }
      reject(error);
    }
  }));
  return writeQueue;
}

function all(name, fallback = []) {
  const value = loadRaw(name, fallback);
  return Array.isArray(value) ? value : fallback;
}

function save(name, value) {
  cache.set(name, value);
  return persist(name, value);
}

function find(name, predicate) {
  return all(name).find(predicate) || null;
}

function findById(name, id) {
  return find(name, (item) => item.id === id);
}

function insert(name, item) {
  const items = all(name);
  const record = Object.assign({ id: item.id || crypto.randomUUID() }, item);
  items.push(record);
  save(name, items);
  return record;
}

function update(name, id, patch) {
  const items = all(name);
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;
  items[index] = Object.assign({}, items[index], patch);
  save(name, items);
  return items[index];
}

function remove(name, id) {
  const items = all(name);
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return false;
  items.splice(index, 1);
  save(name, items);
  return true;
}

function resetCache() {
  cache.clear();
}

const users = {
  all: () => all('users'),
  findByEmail: (email) => find('users', (user) => user.email === String(email || '').toLowerCase()),
  findById: (id) => findById('users', id),
  create: (user) => insert('users', user),
  update: (id, patch) => update('users', id, patch),
  count: () => all('users').length
};

const orders = {
  all: () => all('orders'),
  findById: (id) => findById('orders', id),
  findByUserId: (userId) => all('orders').filter((order) => order.userId === userId),
  create: (order) => insert('orders', order),
  update: (id, patch) => update('orders', id, patch),
  count: () => all('orders').length
};

const downloads = {
  all: () => all('downloads'),
  findByToken: (token) => find('downloads', (entry) => entry.token === token),
  create: (entry) => insert('downloads', entry),
  update: (id, patch) => update('downloads', id, patch)
};

const audit = {
  record: (entry) => insert('audit', Object.assign({ at: new Date().toISOString() }, entry)),
  all: () => all('audit')
};

module.exports = {
  users,
  orders,
  downloads,
  audit,
  all,
  save,
  find,
  findById,
  insert,
  update,
  remove,
  resetCache
};
