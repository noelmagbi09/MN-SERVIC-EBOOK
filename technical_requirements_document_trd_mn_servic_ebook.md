# Technical Requirements Document (TRD)
**Nom du Projet :** MN SERVIC EBOOK  
**Version :** 1.0  
**Date :** 18 Novembre 2026  
**Contact Technique / Admin :** Noel Magbi (`noelmagbi09@gmail.com` | `+225 05 46 42 88 48`)  

---

## 1. Architecture Système Globale
L'application adoptera une architecture **Client-Serveur moderne (Decoupled / Headless ou Fullstack Monolithique Modulaire)** permettant de déployer rapidement une Progressive Web App (PWA) accessible sur navigateur et installable sur mobile (Android/iOS), avec la possibilité d'évoluer vers des applications natives.

* **Frontend :** Web App Responsive & PWA (Mobile-First).
* **Backend :** API RESTful sécurisée gérant la logique métier, les paiements et la distribution sécurisée des fichiers.
* **Stockage :** Base de données relationnelle pour les données structurées + Stockage Objet (Cloud Storage) privé pour les fichiers e-books.

## 2. Stack Technologique Recommandée

### 2.1. Frontend
* **Framework :** Next.js (React) ou Nuxt.js (Vue) — *Recommandé pour le SEO (référencement naturel des livres sur Google) et la rapidité.*
* **Styling :** Tailwind CSS pour un design moderne, léger et adaptable à tous les écrans.
* **Lecteur d'extraits :** `PDF.js` intégré pour permettre la lecture d'extraits directement dans le navigateur sans téléchargement.

### 2.2. Backend
* **Environnement / Framework :** Node.js (NestJS ou Express) ou Python (Django / FastAPI) ou PHP (Laravel). *Laravel ou NestJS sont fortement recommandés pour la rapidité de développement e-commerce.*
* **Authentification :** JWT (JSON Web Tokens) + OAuth2 (Connexion rapide via Google).

### 2.3. Base de Données & Stockage
* **Base de données principale :** PostgreSQL ou MySQL (gestion des utilisateurs, commandes, catalogue, stocks).
* **Cache :** Redis (mise en cache du catalogue et gestion des sessions/paniers).
* **Stockage des fichiers (E-books & Images) :** AWS S3, Google Cloud Storage ou Cloudflare R2.
  * *Bucket Public :* Couvertures de livres et extraits gratuits.
  * *Bucket Privé :* Fichiers complets (PDF, EPUB, MOBI) accessibles uniquement via des URLs pré-signées temporaires.

## 3. Intégrations Tiers (APIs)

### 3.1. Passerelles de Paiement (Critique)
Pour couvrir le marché ivoirien, africain et international, intégration d'un agrégateur de paiement multi-canaux :
* **Agrégateurs locaux recommandés :** CinetPay, PayDunya, FedaPay ou KKiaPay (supportent nativement Wave, Orange Money, MTN Moov, et Cartes Visa/Mastercard).
* **International (Optionnel en phase 2) :** Stripe ou PayPal.
* **Webhooks :** Mise en place de endpoints sécurisés pour recevoir les notifications de confirmation de paiement en temps réel et déclencher automatiquement la livraison numérique.

### 3.2. Notifications et Communication
* **Emails transactionnels :** Resend, SendGrid ou Amazon SES (envoi des reçus, liens de téléchargement, suivi de livraison).
* **Support Client & Notifications WhatsApp :** API WhatsApp Business ou lien direct `wa.me/2250546428848` pour l'assistance rapide et la confirmation des livraisons physiques.

## 4. Modèle de Données Simplifié (Schéma Base de Données)

* **`Users` :** `id`, `full_name`, `email`, `phone`, `password_hash`, `role` (client, admin), `created_at`
* **`Categories` :** `id`, `name` (Enfant, Santé, Africain, BD, etc.), `slug`, `parent_id` (pour sous-catégories)
* **`Books` :** `id`, `title`, `author`, `description`, `origin` (Africain, Européen, etc.), `category_id`, `cover_url`, `preview_pdf_url`, `is_digital`, `digital_price`, `digital_file_key`, `is_physical`, `physical_price`, `stock_quantity`
* **`Orders` :** `id`, `user_id`, `total_amount`, `payment_method` (Wave, OM, Carte, Cash), `payment_status` (pending, paid, failed), `transaction_ref`, `shipping_address`, `shipping_status`
* **`OrderItems` :** `id`, `order_id`, `book_id`, `format` (PDF, EPUB, PHYSICAL), `quantity`, `unit_price`
* **`DigitalDownloads` :** `id`, `user_id`, `book_id`, `order_id`, `download_count`, `last_downloaded_at`

## 5. Sécurité et Protection Anti-Piratage (DRM Léger)
1. **URLs Pré-signées (Signed URLs) :** Lorsqu'un client clique sur "Télécharger", le backend génère un lien temporaire valide pendant 5 minutes maximum. Le fichier réel n'est jamais exposé publiquement.
2. **Tatouage Numérique (Watermarking PDF) :** Utilisation d'une librairie (ex: `pdf-lib` en Node.js ou `PyPDF` en Python) lors de la génération du téléchargement pour inscrire discrètement en bas de page : *"Propriété de [Nom du client] - [Email] - Commande #[ID]"*. Cela décourage la redistribution illégale sur les réseaux sociaux.
3. **Sécurité des Transactions :** Validation systématique des montants côté serveur et vérification des signatures cryptographiques des webhooks de paiement.

## 6. Déploiement et Infrastructure (DevOps)
* **Hébergement Frontend :** Vercel ou Netlify (déploiement continu, CDN global pour une rapidité maximale en Afrique et en Europe).
* **Hébergement Backend & BDD :** Railway, Render, DigitalOcean ou AWS (avec sauvegardes automatiques quotidiennes de la base de données).
* **Nom de domaine & SSL :** Configuration HTTPS obligatoire (certificat SSL Let's Encrypt).

## 7. Feuille de Route Technique (Phases de Développement)
* **Phase 1 (Semaines 1-3) :** Setup architecture, base de données, authentification, catalogue et interface admin d'ajout de livres.
* **Phase 2 (Semaines 4-5) :** Intégration du panier, tunnel de commande hybride, et connexion aux APIs Mobile Money (Wave/Orange/MTN) + Cartes.
* **Phase 3 (Semaine 6) :** Système de téléchargement sécurisé (URLs signées + Watermarking PDF) et gestion des statuts de livraison physique.
* **Phase 4 (Semaine 7) :** Tests de charge, tests de paiement en environnement Sandbox puis Production, et lancement officiel.