# 🔐 Politique de sécurité — MN SERVIC EBOOK

## Versions prises en charge

| Version | Support de sécurité |
|---|---|
| 1.1.x | ✅ Suivie |
| < 1.1 | ❌ Non suivie |

## Signaler une vulnérabilité

Merci de **ne pas ouvrir d'issue publique** pour un problème de sécurité.

- Email : **noelmagbi09@gmail.com** (objet : `[SECURITY] MN SERVIC EBOOK`)
- WhatsApp : **+225 05 46 42 88 48**

Merci d'indiquer : la version, la page ou l'endpoint concerné, les étapes de reproduction
et l'impact estimé. Nous accusons réception sous 72 heures ouvrées.

## Ce qui n'est jamais versionné

- Fichiers `.env` (seul `.env.example` est fourni, avec des valeurs vides).
- Clés de paiement (Wave, CinetPay), identifiants SMTP, secret JWT.
- Fichiers e-book téléversés (`backend/uploads/`) et données locales (`backend/data/`).
- Mots de passe : le code ne contient **aucun** identifiant administrateur en clair.

Le script `npm run lint` échoue automatiquement si un motif de secret
(mot de passe en dur, clé AWS, clé privée, ancien mot de passe administrateur)
apparaît dans un fichier du dépôt.

## Mesures en place

### Côté navigateur
- Mots de passe hachés avec **PBKDF2-HMAC-SHA256**, sel aléatoire de 16 octets,
  210 000 itérations (WebCrypto) ou 30 000 itérations en repli JS pur hors contexte sécurisé.
- Aucune donnée de mot de passe écrite dans `localStorage`.
- Session réduite à un identifiant + date d'émission, expiration après 30 jours.
- Limitation à 5 tentatives de connexion par identifiant sur 60 secondes.
- Échappement HTML systématique des données affichées, identifiants validés par expression régulière.
- Modales accessibles avec piège de focus et fermeture par `Échap`.

> ⚠️ **Limite assumée** : dans la version statique, l'authentification et les commandes
> sont locales au navigateur. Un utilisateur techniquement avancé peut modifier son propre
> `localStorage`. Pour toute exploitation réelle multi-appareils, utilisez l'API
> (`backend/`) qui applique bcrypt, JWT et contrôle d'accès côté serveur.

### Côté API
- **bcrypt** (12 tours) pour les mots de passe, **JWT** signé avec `JWT_SECRET` (obligatoire en production).
- Prix recalculés depuis `backend/catalog.json` : un client ne peut pas imposer un montant.
- Téléchargements : jeton signé HMAC-SHA256, expiration (5 minutes par défaut),
  nombre maximal de téléchargements, vérification du propriétaire et du statut de paiement,
  filigrane nominatif apposé sur chaque page PDF.
- Téléversements : administrateur uniquement, 1 Go maximum, extension autorisée,
  contrôle des octets d'en-tête du fichier, nom de fichier neutralisé.
- Webhooks de paiement : signature vérifiée sur le corps brut de la requête.
- `helmet`, CORS par liste blanche, limitation de débit globale et renforcée sur l'authentification.
- Messages d'erreur génériques en production, `X-Request-Id` pour la traçabilité.

### En-têtes HTTP
`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`,
`Permissions-Policy`, `X-Frame-Options` et `Cache-Control` adaptés
(voir `netlify.toml` et `vercel.json`).

## Checklist avant mise en production

- [ ] `NODE_ENV=production` et `JWT_SECRET` de 32 caractères minimum (généré aléatoirement).
- [ ] `CORS_ORIGINS` limité au domaine réel (jamais `*`).
- [ ] HTTPS activé, redirection HTTP → HTTPS.
- [ ] Mot de passe administrateur défini (ou compte ADMIN créé via l'API) puis changé après la recette.
- [ ] `.env` présent uniquement sur le serveur, permissions `600`.
- [ ] Sauvegardes chiffrées des données et des fichiers e-book.
- [ ] Clés de paiement en mode production, webhooks testés avec signature.
- [ ] Journalisation et alertes sur les erreurs 5xx et les tentatives de connexion échouées.
- [ ] `npm audit` sans vulnérabilité de sévérité haute ou critique.
- [ ] Droits d'auteur vérifiés pour chaque ouvrage distribué.
