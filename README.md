# 📚 MN SERVIC EBOOK

> **Librairie hybride : e-books & livres papier en Côte d'Ivoire et en Afrique.**
> Application web progressive (PWA) + API REST Node.js, pensée pour le Mobile Money
> (Wave, Orange Money, MTN MoMo, Moov Money), la carte bancaire et le paiement à la livraison.

[![CI](https://github.com/noelmagbi09/MN-SERVIC-EBOOK/actions/workflows/ci.yml/badge.svg)](https://github.com/noelmagbi09/MN-SERVIC-EBOOK/actions/workflows/ci.yml)
[![Démo](https://img.shields.io/badge/d%C3%A9mo-en%20ligne-047857)](https://noelmagbi09.github.io/MN-SERVIC-EBOOK/)
![PWA](https://img.shields.io/badge/PWA-installable-047857)
![Tests](https://img.shields.io/badge/tests-node%3A%20test-brightgreen)
![Langue](https://img.shields.io/badge/langue-fran%C3%A7ais-blue)
![Devise](https://img.shields.io/badge/devise-XOF%20(FCFA)-f59e0b)

---

> 🌍 **Démo en ligne :** <https://noelmagbi09.github.io/MN-SERVIC-EBOOK/>
> (GitHub Pages, déploiement automatique à chaque fusion sur `main`).

---

## 👤 Direction du projet

| | |
|---|---|
| **Directeur Général** | Noel Magbi |
| **Téléphone / WhatsApp** | +225 05 46 42 88 48 |
| **Email** | noelmagbi09@gmail.com |
| **Siège** | Abidjan / Yamoussoukro, Côte d'Ivoire |

> 🔐 **Aucun mot de passe n'est présent dans ce dépôt.**
> Le mot de passe administrateur est choisi au premier lancement puis stocké
> uniquement sous forme hachée (PBKDF2-HMAC-SHA256, sel aléatoire) dans le navigateur.
> Voir [SECURITY.md](SECURITY.md).

---

## ✨ Fonctionnalités

### Boutique client
- Catalogue de 12 ouvrages (littérature africaine, européenne, BD, santé, cuisine, formation, dictionnaires, spiritualité).
- Couvertures vectorielles locales (`covers/*.svg`) : nettes à toutes les tailles, uniformes et disponibles hors connexion.
- Bannière d'accueil avec recherche instantanée, suggestions et composition de couvertures animée au survol.
- Recherche instantanée (titre, auteur, ISBN) et filtres par catégorie, origine et format.
- Fiche produit complète : couverture 3D, résumé, notes, ISBN, éditeur, nombre de pages.
- **Extrait gratuit** consultable dans un lecteur intégré (thème clair / sépia / sombre, taille de police).
- Panier mixte e-book + papier, pack hybride **−15 %**, contrôle du stock en temps réel.
- Liste d'envies (favoris), « Ma bibliothèque » avec extraits téléchargeables.
- Tunnel de commande : coordonnées validées (email, téléphone ivoirien, âge), zones de livraison Abidjan / Yamoussoukro / Intérieur / International.
- Paiements Wave, Orange Money, MTN MoMo, Moov Money, carte bancaire ou à la livraison.
- Reçu de commande, notification WhatsApp à l'administrateur.

### Back-office administrateur (protégé)
- **Tableau de bord** : revenus confirmés, paiements en attente, nombre de commandes, panier moyen,
  catalogue, répartition e-book / papier, graphique des ventes des 6 derniers mois et meilleures ventes.
  Tous les chiffres proviennent des **commandes réelles** enregistrées (aucune donnée fictive).
- **Livres** : ajout, modification et suppression avec recherche, filtre « stock faible »,
  prix numériques et papier en FCFA, couverture, description et extrait.
- **Import de fichiers PDF/EPUB** (aussi MOBI, MP3, ZIP) jusqu'à 1 Go : contrôle d'extension et de taille,
  glisser-déposer, stockage dans le navigateur (IndexedDB) et téléchargement depuis la bibliothèque du client.
- **Clients** : liste des comptes (inscription, coordonnées, commandes, total dépensé), fiche détaillée,
  filtrage des commandes par client, suppression du compte et export CSV.
- **Commandes** : recherche, filtre par statut, détail complet (articles, livraison, remise),
  confirmation du paiement, annulation avec réintégration du stock, mise à jour de la livraison
  et envoi de l'e-book par email (message prérempli, fichier à joindre).
- **Stocks** : boutons « + / − » et saisie directe, alerte automatique en cas de stock faible ou de rupture.
- **Exports CSV** (commandes, clients, synthèse des ventes) compatibles Excel (séparateur `;`, UTF-8 BOM).
- Modification du profil et du mot de passe administrateur (saisie actuelle + nouveau, stockage haché).

### Compatibilité téléphone, tablette et ordinateur
- **Téléphone (320–430 px)** : une seule colonne, barre de navigation basse avec cibles ≥ 44 px,
  recherche pleine largeur, modales transformées en feuilles plein écran, champs à 16 px
  (pas de zoom automatique iOS), marges protégées par les encoches (`safe-area-inset`).
- **Tablette (600–1023 px)** : bannière sur deux colonnes dès 860 px, catalogue sur 2 à 3 colonnes,
  pied de page sur 2 colonnes, navigation et recherche adaptées.
- **Ordinateur (≥ 1024 px)** : en-tête complet (recherche intégrée + onglets de navigation),
  catalogue jusqu'à 4 colonnes, largeur de contenu maîtrisée jusqu'aux grands écrans.
- **Back-office** : les tableaux deviennent des cartes étiquetées sur téléphone, les contrôles de stock
  et les actions restent accessibles au doigt.
- Vérifications automatisées : `tests/responsive.test.js` (garde-fous de mise en page).

### Technique
- PWA installable, service worker avec stratégies de cache par type de ressource et page hors-ligne.
- Accessibilité : navigation clavier, piège de focus dans les modales, `aria-*`, lien d'évitement, contrastes revus, respect de `prefers-reduced-motion`.
- Sécurité front-end : échappement HTML systématique, identifiants validés, validation des données saisies, limitation des tentatives de connexion.
- API Node.js : JWT, bcrypt, limitation de débit, validation stricte, liens de téléchargement signés (HMAC), filigrane PDF par acheteur, webhooks de paiement vérifiés.
- 58 tests automatisés (`node:test` : 38 front-end dont un parcours complet dans jsdom, 20 API), CI GitHub Actions, contrôle qualité sans dépendance.

---

## 🔗 Deux modes de fonctionnement

| | **Démo autonome** (par défaut) | **Mode API** |
|---|---|---|
| Comptes, panier, commandes | `localStorage` du navigateur | API REST (`/api/auth`, `/api/orders`) |
| Prix et stocks | Catalogue local (`js/books-data.js`) recalculé à chaque commande | Recalculés **et vérifiés** côté serveur |
| Paiements | Instruction affichée, statut « en attente » | Wave / CinetPay, ou confirmation manuelle par l'admin |
| E-books | Extraits publics seulement | Liens signés + filigrane nominatif |
| Public visé | Démonstration, présentation commerciale, mode hors-ligne | Production multi-appareils |

La boutique statique **fonctionne seule** : c'est volontaire, pour qu'elle reste démontrable
sans serveur ni base de données. L'API est fournie à côté, prête à être branchée (voir la feuille
de route). Aucun prix envoyé par le navigateur n'est utilisé côté serveur : même en mode API,
les montants sont recalculés depuis `backend/catalog.json`.

Rien n'est partagé entre les deux modes : un compte créé dans le navigateur n'existe pas côté API.
Pour tester la boutique avec l'API, supprimez les clés `mne_*` du `localStorage` et branchez
les appels REST (feuille de route) ou utilisez l'API directement (`curl`, Postman).

---

## 🗂️ Structure du dépôt

```text
MN-SERVIC-EBOOK/
├── index.html                  # Application (catalogue, compte, panier, back-office)
├── offline.html                # Page affichée hors connexion
├── manifest.json               # Manifeste PWA
├── sw.js                       # Service worker (cache + hors-ligne)
├── netlify.toml / vercel.json  # Déploiement, en-têtes de sécurité et de cache
│
├── css/
│   └── styles.css              # Design système, couvertures 3D, accessibilité
├── js/
│   ├── core/utils.js           # Fonctions pures : échappement, FCFA, validation, panier
│   ├── core/security.js        # Hachage PBKDF2 (WebCrypto + repli JS pur)
│   ├── core/sales.js           # Statistiques de vente (revenus, séries, top ventes, stocks)
│   ├── core/ebook-store.js     # Stockage local des fichiers PDF/EPUB (IndexedDB)
│   ├── ui.js                   # Modales accessibles, focus, annonces lecteurs d'écran
│   ├── books-data.js           # Catalogue & profil administrateur (sans mot de passe)
│   ├── app.js                  # Contrôleur : comptes, catalogue, panier, favoris, onglets
│   ├── checkout.js             # Tunnel de commande et calcul des totaux
│   ├── reader.js               # Lecteur d'extraits et filigrane visuel
│   └── admin.js                # Back-office (livres, stocks, clients, commandes, exports)
│
├── backend/                    # API Node.js / Express
│   ├── server.js               # Application Express durcie
│   ├── lib/                    # config, sécurité, stockage JSON, catalogue, mailer
│   ├── middleware/             # authentification JWT, limitation de débit
│   ├── routes/                 # auth, books, orders, payments, downloads
│   ├── tests/                  # Tests node:test
│   ├── catalog.json            # Catalogue serveur généré (prix de référence)
│   ├── prisma/schema.prisma    # Schéma cible pour PostgreSQL (production)
│   └── .env.example            # Variables d'environnement documentées
│
├── database/
│   └── schema.sql              # Schéma SQL PostgreSQL/MySQL
├── covers/                     # Couvertures vectorielles des livres (générées)
├── icons/                      # Icônes PWA générées localement
├── tests/                      # Tests front-end + parcours complet dans jsdom
├── tools/
│   ├── serve.js                # Serveur statique de développement (zéro dépendance)
│   ├── check.js                # Contrôle qualité du dépôt
│   ├── make-covers.js          # Génération des couvertures SVG
│   ├── make-icons.js           # Génération des icônes PNG
│   └── export-catalog.js       # Génère backend/catalog.json depuis le catalogue
├── .github/workflows/ci.yml    # Intégration continue
└── SECURITY.md · CONTRIBUTING.md · CHANGELOG.md
```

---

## 🚀 Démarrage rapide

**Prérequis :** [Node.js](https://nodejs.org) 20 ou supérieur. La boutique n'a **aucune dépendance
d'exécution** ; `npm install` n'est nécessaire que pour lancer les tests (jsdom).

```bash
# 1. Servir la boutique (http://localhost:4173)
npm start

# 2. Ou lancer API + boutique
npm run backend:install
npm run backend:start        # API sur http://localhost:5000
```

> ⚠️ Ouvrez l'application via `http://localhost:4173` (ou un domaine HTTPS), pas en `file://` :
> le service worker, le stockage sécurisé et le mode hors-ligne en dépendent.

### Première connexion administrateur

1. Cliquez sur **Connexion**.
2. Saisissez l'email administrateur `noelmagbi09@gmail.com` (ou le téléphone `05 46 42 88 48`) et un mot de passe quelconque.
3. La fenêtre **« Sécuriser le compte administrateur »** s'ouvre : choisissez votre mot de passe
   (8 caractères minimum, majuscule, minuscule et chiffre) et confirmez.
4. Le back-office s'ouvre immédiatement. Vous pouvez ensuite changer ce mot de passe depuis
   **Paramètres de mon compte administrateur**.

> ℹ️ Ce premier paramétrage est local à l'appareil : il permet de démarrer sans jamais
> publier d'identifiant dans le code. Pour une authentification multi-appareils, utilisez
> l'API : `POST /api/auth/register` avec l'email administrateur **et** l'en-tête
> `X-Admin-Setup-Token` (valeur de `ADMIN_SETUP_TOKEN`), puis `/api/auth/login`.
> Le rôle ADMIN ne peut être créé qu'une seule fois et jamais sans ce jeton en production.

---

## 🧪 Scripts disponibles

| Commande | Description |
|---|---|
| `npm start` | Sert la boutique sur le port `4173` |
| `npm install` | Installe la seule dépendance de test (jsdom) |
| `npm test` | Tests front-end (utilitaires, hachage, catalogue, parcours complet jsdom) |
| `npm run lint` | Contrôle qualité : syntaxe, JSON, ressources, secrets |
| `npm run check` | `lint` + `test` |
| `npm run catalog` | Régénère `backend/catalog.json` depuis le catalogue |
| `npm run icons` | Régénère les icônes PWA |
| `npm run covers` | Régénère les couvertures des livres (`covers/*.svg`) |
| `npm run backend:start` | Démarre l'API Express |
| `npm run test:backend` | Tests de l'API (catalogue, sécurité, validation) |
| `npm run test:all` | Tests front-end puis API |

---

## 🔌 API REST

Base : `http://localhost:5000` — documentation détaillée dans [`backend/README.md`](backend/README.md).

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| `GET` | `/api/health` | public | État du service |
| `POST` | `/api/auth/register` | public | Création de compte (l'email admin devient ADMIN une seule fois, avec `X-Admin-Setup-Token`) |
| `POST` | `/api/auth/login` | public | Connexion (JWT) |
| `GET` | `/api/auth/me` | connecté | Profil courant |
| `PATCH` | `/api/auth/me` | connecté | Mise à jour du profil |
| `POST` | `/api/auth/change-password` | connecté | Changement de mot de passe |
| `GET` | `/api/books` | public | Catalogue (recherche, pagination) |
| `GET` | `/api/books/:id` | public | Fiche d'un livre |
| `POST` | `/api/books` | admin | Créer un livre |
| `POST` | `/api/books/:id/upload-ebook` | admin | Téléverser le fichier (≤ 1 Go) |
| `POST` | `/api/orders` | public / connecté | Commander (prix recalculés côté serveur) |
| `GET` | `/api/orders` | connecté | Commandes (les siennes, ou toutes pour l'admin) |
| `PATCH` | `/api/orders/:id/payment` | admin | Confirmer un paiement |
| `PATCH` | `/api/orders/:id/shipping` | admin | Statut de livraison |
| `POST` | `/api/orders/:id/send-ebook` | admin | Envoi de l'e-book par email |
| `POST` | `/api/downloads/generate-token` | connecté | Lien signé (paiement confirmé requis) |
| `GET` | `/api/downloads/file/:token` | lien signé | Téléchargement avec filigrane |
| `POST` | `/api/payments/initialize` | selon commande | Paiement Wave / CinetPay / à la livraison |
| `POST` | `/api/payments/webhook/:provider` | signé | Notification de paiement |

---

## 🔒 Sécurité

- **Aucun secret versionné** : `.env` ignoré par Git, contrôle automatique dans `npm run lint`.
- **Mots de passe** : PBKDF2-HMAC-SHA256 (210 000 itérations) côté navigateur, bcrypt (12 tours) côté API.
- **Sessions** : jeton JWT signé, durée de vie limitée, aucune donnée sensible dans le stockage local.
- **Téléchargements** : liens signés HMAC, expiration courte, nombre de téléchargements limité, filigrane nominatif dans les PDF.
- **Paiements** : le montant est toujours recalculé côté serveur à partir du catalogue ; les webhooks doivent être signés.
- **Front-end** : échappement HTML systématique, identifiants validés, en-têtes CSP, `X-Content-Type-Options`, `Referrer-Policy`.
- **API** : helmet, CORS restreint, limitation de débit, validation des entrées, messages d'erreur non révélateurs, `X-Request-Id`.

Détails, checklist de production et procédure de signalement : [SECURITY.md](SECURITY.md).

---

## ☁️ Déploiement

### Front-end (statique)
1. Poussez le dépôt sur GitHub. La branche `main` est déjà publiée par **GitHub Pages**
   (Settings → Pages → Deploy from a branch → `main` / dossier `/`).
2. **Netlify** : « New site from Git » → build command vide → publish directory `.` (`netlify.toml` fourni).
   **Vercel** : importez le dépôt, framework « Other », aucune commande de build (`vercel.json` fourni).
3. Vérifiez que `index.html`, `manifest.json`, `sw.js` et `icons/` sont bien servis en HTTPS.

### API
Déployez `backend/` sur Render, Railway, Fly.io ou un VPS Node.js 20+ :

```bash
cd backend
cp .env.example .env      # renseignez JWT_SECRET, CORS_ORIGINS, SMTP, clés de paiement
npm ci
npm start
```

Variables minimales en production : `NODE_ENV=production`, `JWT_SECRET` (32+ caractères),
`CORS_ORIGINS` (votre domaine), `ADMIN_SETUP_TOKEN` (obligatoire : sans lui, aucun compte
administrateur ne peut être créé), `SMTP_*` pour l'envoi des e-books, `WAVE_*` / `CINETPAY_*`
pour les paiements. Tableau complet : [`backend/README.md`](backend/README.md#variables-denvironnement).

---

## 🧭 Feuille de route

- [ ] Brancher la boutique statique sur l'API (remplacer le stockage local par les appels REST).
- [ ] Intégration complète Wave / CinetPay avec environnements sandbox puis production.
- [ ] Migration du stockage JSON vers PostgreSQL (schéma Prisma/SQL fourni).
- [ ] Lecteur PDF.js pour les extraits et les ouvrages achetés.
- [ ] Codes promo, factures PDF, tableau de bord analytique avancé.
- [ ] Tests end-to-end (Playwright) et monitoring.

---

## 📄 Licence

Projet propriétaire — © 2026 MN SERVIC EBOOK. Tous droits réservés.
Voir [LICENSE](LICENSE).
