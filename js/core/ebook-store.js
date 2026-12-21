/* ==========================================================================
   MN SERVIC EBOOK — STOCKAGE LOCAL DES FICHIERS E-BOOK (IndexedDB)
   Permet à l'administrateur d'importer un PDF/EPUB et au client de le
   télécharger depuis sa bibliothèque, sans serveur ni mot de passe.
   Le stockage est limité au navigateur courant ; en cas d'indisponibilité
   (navigation privée, quota, test Node), les fonctions échouent proprement.
   ========================================================================== */
(function (root) {
  'use strict';

  const DB_NAME = 'mn-servic-ebook-files';
  const DB_VERSION = 1;
  const STORE_NAME = 'ebooks';

  let dbPromise = null;

  function isAvailable() {
    try {
      return typeof indexedDB !== 'undefined' && indexedDB !== null;
    } catch (error) {
      return false;
    }
  }

  function openDatabase() {
    if (!isAvailable()) return Promise.reject(new Error('Stockage local des fichiers indisponible.'));
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'bookId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Ouverture du stockage impossible.'));
      request.onblocked = () => reject(new Error('Stockage verrouillé par un autre onglet.'));
    });

    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }

  function withStore(mode, action) {
    return openDatabase().then((db) => new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, mode);
      const store = transaction.objectStore(STORE_NAME);
      let result;
      try {
        result = action(store);
      } catch (error) {
        reject(error);
        return;
      }
      transaction.oncomplete = () => resolve(result && result.__value !== undefined ? result.__value : result);
      transaction.onerror = () => reject(transaction.error || new Error('Opération de stockage impossible.'));
      transaction.onabort = () => reject(transaction.error || new Error('Opération annulée.'));
    }));
  }

  function requestValue(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /** Enregistre (ou remplace) le fichier d'un livre. */
  async function save(bookId, file) {
    const id = String(bookId || '').trim();
    if (!id) throw new Error('Identifiant du livre manquant.');
    if (!file || typeof file !== 'object') throw new Error('Aucun fichier à enregistrer.');
    if (!isAvailable()) throw new Error('Ce navigateur ne permet pas de stocker les fichiers localement.');

    const record = {
      bookId: id,
      name: String(file.name || 'fichier').slice(0, 200),
      type: String(file.type || 'application/octet-stream'),
      size: Number(file.size) || 0,
      updatedAt: new Date().toISOString(),
      blob: file
    };

    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(record);
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(transaction.error || new Error('Enregistrement du fichier impossible.'));
    });

    return { name: record.name, size: record.size, updatedAt: record.updatedAt };
  }

  /** Récupère l'enregistrement complet (blob inclus) ou `null`. */
  async function get(bookId) {
    const id = String(bookId || '').trim();
    if (!id || !isAvailable()) return null;
    const db = await openDatabase();
    const record = await requestValue(db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id));
    return record || null;
  }

  /** Métadonnées seules (sans le blob). */
  async function info(bookId) {
    try {
      const record = await get(bookId);
      if (!record) return null;
      return { bookId: record.bookId, name: record.name, size: record.size, updatedAt: record.updatedAt };
    } catch (error) {
      return null;
    }
  }

  async function has(bookId) {
    try {
      return Boolean(await get(bookId));
    } catch (error) {
      return false;
    }
  }

  async function remove(bookId) {
    const id = String(bookId || '').trim();
    if (!id || !isAvailable()) return false;
    try {
      const db = await openDatabase();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).delete(id);
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  /** Liste des identifiants de livres ayant un fichier stocké. */
  async function list() {
    if (!isAvailable()) return [];
    try {
      const db = await openDatabase();
      const keys = await requestValue(db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAllKeys());
      return Array.isArray(keys) ? keys.map(String) : [];
    } catch (error) {
      return [];
    }
  }

  root.MNEbooks = Object.freeze({
    isAvailable,
    save,
    get,
    info,
    has,
    remove,
    list
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
