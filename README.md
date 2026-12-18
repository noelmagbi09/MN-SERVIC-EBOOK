# 📚 MN SERVIC EBOOK

> **Plateforme e-commerce hybride de vente et distribution de livres (E-books & Livres Papier)**  
> Conçue pour la Côte d'Ivoire, l'Afrique et l'International.  
> Conforme à 100% au **PRD** et au **TRD v1.0**.

---

## 👤 Porteur du Projet & Direction
* **Directeur Général & Administrateur :** Noel Magbi
* **Téléphone & WhatsApp :** `+225 05 46 42 88 48`
* **Email de gestion :** `noelmagbi09@gmail.com`
* **Siège :** Abidjan / Yamoussoukro, Côte d'Ivoire

---

## 🔒 Sécurité & Confidentialité des Accès

### 1. 👑 Espace Administrateur Sécurisé (Noel Magbi)
* **Accès protégé et strictement masqué :** Aucun mot de passe ni identifiant admin n'apparaît publiquement sur l'application. Le formulaire de connexion est neutre et standard.
* **Vos identifiants administrateur :**
  * **Email :** `noelmagbi09@gmail.com` *(ou téléphone `0546428848`)*
  * **Mot de passe :** `Noel4545@`
* **Privilèges Administrateur une fois connecté :**
  * Accès débloqué au **Back-Office**.
  * **Téléversement de fichiers jusqu'à 1 Go :** PDF haute définition, EPUB, MOBI, Livres Audio MP3, archives ZIP.
  * **Supervision des commandes :** Suivi des achats des clients (Nom, Âge, Email, Téléphone, Montant, Méthode de paiement).
  * **Envoi des E-books par Email :** Bouton vert dédié pour transmettre le livre directement sur l'adresse email de l'acheteur.
  * **Modification du compte :** Possibilité de modifier vos informations ou votre mot de passe depuis les paramètres du Back-Office (avec saisie masquée `••••••••`).

### 2. 👤 Espace Clients (Utilisateurs)
* **Création de compte dédiée :** Nom & Prénoms, Email, Téléphone (+225), Âge, Mot de passe.
* **Accès restreint à la boutique :** Les clients peuvent uniquement voir les livres à vendre, les prix en FCFA, lire les extraits et passer commande.
* **Aucun accès au Back-Office :** L'onglet et les fonctionnalités d'administration sont totalement masqués et bloqués.

---

## 🗂️ Structure du Projet

```text
c:\Users\NONO\Desktop\Projet 1\
├── index.html                  # Application complète (Catalogue, Auth, Panier & Back-Office)
├── manifest.json               # Manifeste PWA pour installation mobile (Android / iOS)
├── sw.js                       # Service Worker pour fonctionnement hors-ligne
├── netlify.toml                # Configuration déploiement Netlify
├── vercel.json                 # Configuration déploiement Vercel
│
├── css/
│   └── styles.css              # Design system, 3D book cover, animations
│
├── js/
│   ├── app.js                  # Contrôleur principal (Comptes clients, Rôles, Authentification)
│   ├── books-data.js           # Catalogue des livres & Compte Admin Noel Magbi
│   ├── checkout.js             # Tunnel de commande et transmission à l'administrateur
│   ├── reader.js               # Lecteur in-browser d'extraits
│   └── admin.js                # Back-Office exclusif (Upload 1 Go, Envoi d'e-books par mail)
│
├── database/
│   └── schema.sql              # Schéma SQL PostgreSQL/MySQL
│
├── backend/                    # API Node.js / Express
│   ├── package.json
│   ├── server.js
│   ├── prisma/schema.prisma
│   └── routes/
│       ├── books.js            # Upload de fichiers jusqu'à 1 Go avec Multer
│       ├── orders.js           # Gestion des commandes et envoi de mails avec Nodemailer
│       ├── payments.js         # Passerelles Wave / CinetPay / OM
│       └── downloads.js        # DRM Watermarking & liens signés
```

---

## 🚀 Comment Vous Connecter en tant qu'Administrateur

1. Ouvrez l'application :
   👉 **[index.html](file:///c:/Users/NONO/Desktop/Projet%201/index.html)**
2. Cliquez sur **« Connexion »** en haut à droite.
3. Saisissez vos identifiants :
   * **Identifiant :** `noelmagbi09@gmail.com`
   * **Mot de passe :** `Noel4545@`
4. Cliquez sur **« Se Connecter »** : le Back-Office s'ouvre et vous pouvez effectuer toutes les modifications nécessaires sur l'application !
