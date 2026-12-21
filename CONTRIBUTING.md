# 🤝 Contribuer à MN SERVIC EBOOK

Merci de votre intérêt pour le projet. Ce dépôt est propriétaire, mais les
contributions validées par la direction sont les bienvenues.

## Mise en route

```bash
git clone <url-du-depot>
cd MN-SERVIC-EBOOK
npm start                 # boutique sur http://localhost:4173
npm run check             # lint + tests
```

Pour l'API :

```bash
npm run backend:install
cd backend && cp .env.example .env
npm run dev               # nodemon sur http://localhost:5000
```

## Organisation du code

- `js/core/` : modules **sans dépendance au DOM**, testables avec Node.js.
- `js/app.js` : contrôleur principal (état, panier, comptes, onglets).
- `js/admin.js`, `js/checkout.js`, `js/reader.js` : modules d'interface autonomes.
- `backend/lib/` : configuration, sécurité, stockage, catalogue, emails.
- `backend/routes/` : un routeur par domaine fonctionnel.

## Règles de développement

1. **Français** pour les commentaires, les messages utilisateur et la documentation.
2. **Toujours échapper** les données affichées : `escapeHtml()` pour le texte et les attributs,
   jamais de concaténation directe dans `innerHTML`. Les gestionnaires `onclick` ne reçoivent
   que des identifiants validés (`sanitizeId`).
3. **Valider côté serveur** tout ce qui vient du client (prix, quantités, coordonnées) :
   le front-end ne fait que du confort d'usage.
4. **Aucun secret** dans le code, les tests ou les documents.
5. **Accessibilité** : libellés associés aux champs, contrastes suffisants, navigation clavier,
   `aria-*` cohérents, pas de blocage du zoom.
6. **Tests** : toute fonction pure ajoutée dans `js/core/` ou `backend/lib/` doit être couverte.
7. **Compatibilité** : les navigateurs récents (Chrome, Edge, Firefox, Safari) et Node.js 20+.

## Avant d'ouvrir une pull request

```bash
npm run check                  # lint + tests front-end
npm test --prefix backend      # tests de l'API
```

- [ ] `npm run check` passe sans erreur.
- [ ] Les tests backend passent.
- [ ] Aucun secret ni fichier `.env` ajouté.
- [ ] Les captures d'écran ou descriptions sont fournies pour tout changement visuel.
- [ ] Le `CHANGELOG.md` est mis à jour pour les changements notables.

## Convention de commit

```text
type(portée): description courte à l'impératif

feat(checkout): valider le numéro de téléphone ivoirien
fix(admin): ne plus préremplir le mot de passe administrateur
docs(security): documenter la politique de divulgation
```

Types : `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`.
