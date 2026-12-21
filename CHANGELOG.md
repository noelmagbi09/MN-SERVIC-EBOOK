# Journal des modifications

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/)
et le projet respecte le [versionnage sémantique](https://semver.org/lang/fr/).

## [1.3.0] — 2026-12-21

### 📱 Compatibilité multi-écrans
- **Téléphone (320–430 px)** : barre de navigation basse harmonisée (cibles ≥ 44 px), recherche
  pleine largeur, bannière et couvertures fluides, modales en feuilles plein écran avec défilement
  interne (`dvh`), champs à 16 px pour éviter le zoom automatique d'iOS, marges `safe-area-inset`.
- **Tablette (600–1023 px)** : bannière sur deux colonnes dès 860 px, catalogue 2–3 colonnes,
  pied de page sur 2 colonnes, barre de navigation basse et recherche pleine largeur.
- **Ordinateur (≥ 1024 px)** : recherche réintégrée à l'en-tête, en-tête compacté entre 1024 et
  1279 px, catalogue jusqu'à 4 colonnes, butée de largeur à 1240 px sur très grand écran.
- **Back-office** : tableaux transformés en cartes étiquetées (`data-label`) sous 760 px,
  contrôles de stock et boutons d'action agrandis au doigt, indicateurs sur 2 colonnes.
- Corrections : la navigation n'est plus inaccessible entre 768 et 1023 px, libellé « S'inscrire »
  sur téléphone, suppression des doubles barres de défilement dans les formulaires longs.
- `viewport-fit=cover` (encoches), `scroll-padding-top` pour l'en-tête collant, garde-fou
  `overflow-x` et médias fluides.
- Tests : **56 tests front-end**, dont `tests/responsive.test.js` (viewport, navigation, cibles
  tactiles, champs 16 px, modales, tableaux en cartes, safe-area, grilles).

## [1.2.0] — 2026-12-21

### ✨ Espace administrateur complet
- **Tableau de bord** repensé : revenus confirmés, paiements en attente, commandes, panier moyen,
  catalogue, répartition e-book / papier, graphique des six derniers mois et classement des meilleures ventes.
- **Gestion des clients** : liste des comptes avec date d'inscription, commandes et total dépensé,
  fiche détaillée, filtrage des commandes par client, suppression du compte et export CSV.
- **Import réel de fichiers PDF/EPUB** (MOBI, MP3, ZIP également) : glisser-déposer, validation
  d'extension et de taille (≤ 1 Go), stockage dans le navigateur via IndexedDB
  (`js/core/ebook-store.js`) et bouton de téléchargement dans la bibliothèque du client.
- **Gestion des commandes** : détail complet, confirmation ou annulation du paiement
  (avec réintégration du stock papier), mise à jour de la livraison, recherche et filtres par statut.
- **Gestion des stocks** : boutons « + / − », saisie directe et alerte de stock faible / rupture.
- **Exports CSV** des commandes, des clients et de la synthèse des ventes (UTF-8 BOM, séparateur `;`).
- Nouveaux styles autonomes du back-office (cartes, tableaux, graphique, formulaires) adaptés au mobile.
- `js/core/sales.js` : module pur de statistiques, testé unitairement (9 tests supplémentaires).
- Tests front-end : **47 tests** (dont scénarios clients, stocks, paiements, import de fichier et création de livre).

### 🐛 Corrections
- Les écouteurs du back-office ne sont plus doublés lorsque `App.init()` est rejoué.
- La date d'inscription des clients est conservée pour tous les comptes (y compris migrés).
- Le champ de couverture accepte désormais les chemins locaux (`covers/…`) en plus des URL HTTPS.

## [1.1.0] — 2026-12-21

### 🔐 Sécurité
- **Suppression de tous les mots de passe en clair** (`js/books-data.js`, documentation).
  Le mot de passe administrateur est désormais défini au premier lancement puis stocké
  sous forme hachée (PBKDF2-HMAC-SHA256, sel aléatoire, WebCrypto + repli JS pur).
- Sessions réduites à un identifiant + date d'émission (plus aucune donnée de compte
  ni mot de passe dans `localStorage`), expiration après 30 jours.
- Limitation des tentatives de connexion (5 essais / 60 s par identifiant).
- Échappement HTML systématique de toutes les données affichées ; identifiants validés
  (`sanitizeId`), URL d'images restreintes à HTTPS (`sanitizeImageUrl`) : corrections XSS
  et injections possibles via un titre de livre ou un nom de client.
- En-têtes de sécurité et CSP ajoutés (`netlify.toml`, `vercel.json`).
- Contrôle automatique des secrets dans `npm run lint`.

### ✨ Ajouts
- Modules `js/core/utils.js` (fonctions pures testables) et `js/core/security.js` (hachage).
- `js/ui.js` : modales accessibles (Échap, clic extérieur, piège de focus, restitution du focus,
  verrouillage du défilement, annonces `aria-live`).
- Modale de **première configuration du mot de passe administrateur**.
- Onglet **Favoris** accessible depuis l'en-tête et la navigation mobile.
- Page `offline.html` et service worker revu (stratégies par type de ressource, CDN mis en cache,
  API jamais mise en cache).
- Icônes PWA générées localement (`icons/`), manifeste complété, favicon SVG, métadonnées Open Graph,
  données structurées `BookStore`.
- Serveur de développement zéro dépendance (`tools/serve.js`), générateur d'icônes,
  export du catalogue serveur (`backend/catalog.json`).
- Tests : 36 tests front-end + 19 tests API (`node:test`), workflow GitHub Actions.
- API : routes `auth`, durcissement `books`/`orders`/`payments`/`downloads`,
  liens de téléchargement signés HMAC, filigrane PDF nominatif, webhooks signés,
  limitation de débit, validation des entrées, arrêt propre du serveur.
- Documentation : README réécrit, `SECURITY.md`, `CONTRIBUTING.md`, `LICENSE`, `.gitignore`, `.editorconfig`.

### 🎨 Interface
- Bannière d'accueil repensée : dégradé et halos, titre éditorial, statistiques, suggestions de recherche
  et composition de trois couvertures avec effets de survol discrets.
- Barre de recherche principale bien visible (raccourci Entrée, synchronisée avec les champs du haut
  et du mobile) et bouton de réinitialisation des filtres.
- Couvertures vectorielles générées (`covers/*.svg`) : même cadrage, même netteté, aucune dépendance
  à un CDN d'images, disponibles hors connexion.
- Cartes de livres retravaillées : hiérarchie typographique, prix et formats lisibles, badges,
  révélation « Lire un extrait », légère élévation et zoom de couverture au survol.
- Espacements et largeurs de contenu harmonisés, grille adaptative de 1 à 4 colonnes.

### 🐛 Corrections
- **Le mot de passe administrateur n'est plus réinitialisé** à chaque chargement de l'application.
- Le formulaire de profil ne préremplit plus le mot de passe.
- Le panier ne peut plus dépasser le stock disponible ; les prix sont recalculés depuis le catalogue.
- Les commandes invalides (email, téléphone, âge, adresse de livraison manquante) sont refusées avec un message clair.
- Totaux de commande, frais de livraison et remise hybride calculés de façon identique partout.
- Statistiques du back-office : plus aucune donnée fictive (285 000 FCFA, 24 commandes inventées).
- Statuts de paiement honnêtes : un paiement Mobile Money n'est plus marqué « payé » sans confirmation.
- Le téléchargement d'extrait n'annonce plus un faux « contenu intégral ».
- Le formulaire de recherche mobile fonctionne (debounce, synchronisation avec le champ desktop).
- Suppression du blocage du zoom (`user-scalable=no`) et ajout de libellés accessibles.
- Le service worker ne met plus en cache les réponses de l'API.
- Le mot de passe n'apparaît plus dans la session ni dans les URL.

### 🔧 Modifications
- `backend/package.json` : dépendances mises à jour (Express 4.22, Multer 2, Nodemailer 10,
  bcryptjs 3), suppression des dépendances inutilisées (`@aws-sdk/*`, `uuid`, `prisma` —
  le schéma reste fourni pour la migration PostgreSQL).
- Fichier `lien de lapplication.txt` (chemins locaux Windows) supprimé, remplacé par ce README.

## [1.0.0] — Version initiale

- Catalogue de 12 ouvrages, panier mixte, tunnel de commande, lecteur d'extraits.
- Back-office administrateur et API Express de démonstration.
