# ⚙️ API MN SERVIC EBOOK

API REST Node.js / Express qui accompagne la boutique. Elle gère les comptes, le catalogue,
les commandes, les paiements Mobile Money et les téléchargements protégés.

- Node.js **20+** (testée sur Node 22)
- Stockage JSON atomique en développement (`DATA_DIR`), schéma Prisma/SQL fourni pour PostgreSQL
- Aucune dépendance au front-end : le site statique fonctionne sans elle, l'API est optionnelle

```bash
cp .env.example .env     # puis renseignez JWT_SECRET, ADMIN_SETUP_TOKEN, CORS_ORIGINS…
npm install
npm start                # http://localhost:5000
npm test                 # tests node:test
```

---

## Variables d'environnement

| Variable | Défaut | Rôle |
|---|---|---|
| `NODE_ENV` | `development` | `production` active les contrôles stricts |
| `PORT` | `5000` | Port d'écoute |
| `JWT_SECRET` | — | **Obligatoire** : 32 caractères minimum, sinon le serveur refuse de démarrer en production |
| `JWT_EXPIRES_IN` | `7d` | Durée de vie des jetons |
| `ADMIN_EMAIL` | `noelmagbi09@gmail.com` | Adresse qui peut recevoir le rôle `ADMIN` (une seule fois) |
| `ADMIN_SETUP_TOKEN` | — | **Obligatoire en production** : jeton exigé dans l'en-tête `X-Admin-Setup-Token` pour créer le compte ADMIN |
| `CORS_ORIGINS` | `http://localhost:4173` | Liste d'origines autorisées, séparées par des virgules |
| `DATA_DIR` | `./data` | Répertoire des fichiers JSON (comptes, commandes) |
| `UPLOAD_DIR` | `./uploads` | Répertoire des e-books (jamais servi publiquement) |
| `PUBLIC_BASE_URL` | `http://localhost:5000` | Base des liens de téléchargement signés |
| `TRUST_PROXY` | `false` | `1`/`true` derrière un reverse proxy (IP réelles pour la limitation de débit) |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | `60000` / `240` | Limitation globale par IP |
| `AUTH_RATE_LIMIT_MAX` | `20` | Tentatives d'authentification par fenêtre de 10 minutes |
| `DOWNLOAD_TOKEN_TTL` | `300` | Durée de validité d'un lien de téléchargement (secondes) |
| `DOWNLOAD_MAX_USES` | `5` | Nombre de téléchargements par lien |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | — | Envoi des e-books par email (sinon l'envoi est signalé comme non configuré) |
| `WAVE_API_KEY` / `WAVE_WEBHOOK_SECRET` | — | Paiement Wave et vérification du webhook (HMAC) |
| `CINETPAY_API_KEY` / `CINETPAY_SITE_ID` / `CINETPAY_SECRET` | — | Paiement CinetPay (`x-token` sur le webhook) |
| `SUPPORT_PHONE` / `SUPPORT_WHATSAPP` | `+2250546428848` | Contacts affichés dans les instructions de paiement |

Générer un secret :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Authentification

1. `POST /api/auth/register` crée un compte (`CLIENT`).
2. Le **premier** compte créé avec `ADMIN_EMAIL` devient `ADMIN`, à condition de fournir
   l'en-tête `X-Admin-Setup-Token: <ADMIN_SETUP_TOKEN>`. En production, sans
   `ADMIN_SETUP_TOKEN`, la création de l'administrateur est refusée (403).
3. `POST /api/auth/login` renvoie un jeton JWT à envoyer ensuite via
   `Authorization: Bearer <jeton>`.

Mots de passe : 8 caractères minimum, une minuscule, une majuscule, un chiffre ;
hachés avec bcrypt (12 tours). Les messages d'erreur de connexion ne distinguent jamais
« compte inconnu » et « mot de passe incorrect ».

---

## Routes

### Santé et catalogue

| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/api/health` | public | État, uptime et avertissements de configuration |
| `GET` | `/api/books` | public | `?search=&category=&format=&limit=&offset=` |
| `GET` | `/api/books/:id` | public | Fiche complète |
| `POST` | `/api/books` | admin | Création (les prix viennent du serveur) |
| `PATCH` | `/api/books/:id` | admin | Mise à jour |
| `DELETE` | `/api/books/:id` | admin | Retrait d'un livre créé via l'API (le catalogue statique reste immuable) |
| `POST` | `/api/books/:id/upload-ebook` | admin | `multipart/form-data`, champ `ebookFile` (≤ 1 Go, PDF/EPUB/MOBI/MP3/ZIP, signature vérifiée) |

### Commandes

| Méthode | Route | Accès | Description |
|---|---|---|---|
| `POST` | `/api/orders` | public / connecté | Commande invité ou authentifiée |
| `GET` | `/api/orders` | connecté | Ses commandes (toutes pour l'admin) |
| `GET` | `/api/orders/:id` | propriétaire / admin | Détail |
| `PATCH` | `/api/orders/:id/payment` | admin | `paymentStatus` : `PENDING`, `PAID`, `FAILED`, `REFUNDED` |
| `PATCH` | `/api/orders/:id/shipping` | admin | Statut de livraison |
| `POST` | `/api/orders/:id/send-ebook` | admin | Envoi des e-books par email |

Exemple :

```bash
curl -X POST http://localhost:5000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{
    "items": [
      { "bookId": "mne-bk-001", "format": "DIGITAL", "quantity": 1 },
      { "bookId": "mne-bk-003", "format": "PHYSICAL", "quantity": 1 }
    ],
    "customer": { "name": "Aïcha Traoré", "email": "aicha@example.com", "phone": "0708091011", "age": 29 },
    "paymentMethod": "WAVE",
    "shippingCity": "Abidjan",
    "shippingAddress": "Cocody Angré"
  }'
```

**Les prix, la remise hybride (−15 %), les frais de livraison (Abidjan 1 500, Yamoussoukro 1 000,
Intérieur 2 500, International 6 000 FCFA) et le stock sont toujours recalculés côté serveur.**
Toute valeur de prix envoyée par le client est ignorée.

### Paiements

| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/api/payments/config` | public | Fournisseurs réellement configurés |
| `POST` | `/api/payments/initialize` | public / connecté | Wave, CinetPay, paiement à la livraison |
| `GET` | `/api/payments/status/:orderNumber` | public | Statut de la commande |
| `POST` | `/api/payments/webhook/wave` | signé | HMAC `Wave-Signature` |
| `POST` | `/api/payments/webhook/cinetpay` | signé | En-tête `x-token` |

Sans clé marchande, l'API répond `202` avec `mode: "manual"`, une référence de transaction et
des instructions de paiement : la commande reste `PENDING` et l'administrateur confirme
manuellement. Aucun paiement n'est jamais marqué « payé » sur simple déclaration du client.

### Téléchargements

| Méthode | Route | Accès | Description |
|---|---|---|---|
| `POST` | `/api/downloads/generate-token` | propriétaire (paiement confirmé) | `{ orderId, bookId }` → lien signé HMAC, TTL 5 min, 5 usages |
| `GET` | `/api/downloads/file/:token` | lien signé | PDF filigrané au nom de l'acheteur |
| `GET` | `/api/downloads/order/:orderId` | propriétaire / admin | E-books achetés et téléchargements disponibles |

---

## Codes de réponse

| Code | Signification |
|---|---|
| `200` / `201` | Succès |
| `202` | Paiement en attente de confirmation manuelle |
| `400` | Données invalides (message détaillé par champ) |
| `401` | Jeton absent, expiré ou invalide |
| `402` | Paiement non confirmé : téléchargement impossible |
| `403` | Rôle insuffisant, origine non autorisée ou jeton d'installation manquant |
| `404` | Ressource inconnue |
| `409` | Conflit (fichier e-book non téléversé, stock insuffisant) |
| `429` | Trop de requêtes (en-têtes `X-RateLimit-*` et `Retry-After`) |
| `503` | Fournisseur de paiement non configuré (webhook ou paiement indisponible) |
| `500` | Erreur interne (aucun détail technique renvoyé) |

Chaque réponse porte un en-tête `X-Request-Id`, également présent dans les journaux serveur.

---

## Sécurité

- `helmet` (CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`…),
  HSTS en production.
- CORS sur liste blanche (`CORS_ORIGINS`).
- Limitation de débit globale et renforcée sur l'authentification.
- Corps JSON limité à 1 Mo ; webhooks lus en corps brut pour vérifier la signature.
- Téléversements : extension autorisée, type MIME, signature binaire, taille maximale,
  nom de fichier assaini, stockage hors du dossier public.
- Arrêt propre sur `SIGTERM`/`SIGINT` (fermeture des connexions).

Signaler une vulnérabilité : voir [`../SECURITY.md`](../SECURITY.md).
