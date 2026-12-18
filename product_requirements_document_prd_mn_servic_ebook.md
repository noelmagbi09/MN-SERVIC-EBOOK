# Product Requirements Document (PRD)
**Nom du Projet :** MN SERVIC EBOOK  
**Version :** 1.0  
**Date :** 18 Novembre 2026  
**Porteur du Projet / Contact :** Noel Magbi  
**Téléphone :** +225 05 46 42 88 48  
**Email :** noelmagbi09@gmail.com  

---

## 1. Vision et Objectif du Produit
**MN SERVIC EBOOK** est une plateforme e-commerce hybride (numérique et physique) dédiée à la vente et à la distribution de livres. L'objectif est de démocratiser l'accès à la lecture et à la formation en Côte d'Ivoire, en Afrique et à l'international, en proposant un catalogue riche et varié (littérature africaine, européenne, dictionnaires, bandes dessinées, ouvrages spécialisés) accessible soit par téléchargement immédiat (PDF, EPUB, MOBI), soit par livraison physique à domicile.

## 2. Public Cible (Personas)
* **Les Étudiants et Apprenants :** Recherchent des dictionnaires, des manuels scolaires, des livres de formation et des ouvrages académiques à moindre coût en format numérique.
* **Les Lecteurs Passionnés (Adultes & Jeunes) :** Intéressés par les romans africains et européens, les bandes dessinées (BD) et la littérature générale, préférant parfois le format papier ou la lecture sur mobile.
* **Les Parents :** Achètent des livres illustrés, des contes et des supports éducatifs pour enfants.
* **Les Chercheurs de Développement Personnel & Bien-être :** Intéressés par les catégories Spiritualité, Santé et Cuisine.

## 3. Fonctionnalités Principales (Scope du Produit)

### 3.1. Catalogue et Catégorisation
Organisation intuitive du catalogue avec filtres multicritères :
* **Par Genre / Thématique :** Enfant, Adulte, Spiritualité, Santé, Cuisine, Formation & Développement personnel, Bandes Dessinées (BD), Dictionnaires & Références.
* **Par Origine / Culture :** Littérature Africaine, Littérature Européenne, Internationale.
* **Par Format disponible :** Numérique (PDF, EPUB, Audio), Physique (Livre broché/relié), ou Pack Hybride.
* **Barre de recherche intelligente :** Recherche par titre, auteur, mot-clé ou ISBN avec auto-complétion.

### 3.2. Fiche Produit Détaillée
* Couverture haute définition, résumé, biographie de l'auteur, nombre de pages, langue.
* **Extrait gratuit :** Possibilité de lire les premières pages (aperçu PDF) avant l'achat.
* **Sélecteur de format :** Choix clair entre la version numérique (téléchargement instantané) et la version physique (avec estimation des frais et délais de livraison).
* Avis et notes des lecteurs vérifiés.

### 3.3. Panier, Paiement et Tunnel d'Achat
* Gestion de panier mixte (achat simultané d'un e-book et d'un livre physique).
* **Moyens de paiement locaux et internationaux :**
  * *Mobile Money (Intégration prioritaire Côte d'Ivoire / Afrique de l'Ouest) :* Orange Money, MTN Mobile Money, Moov Money, Wave.
  * *Cartes Bancaires :* Visa, Mastercard.
  * *Paiement à la livraison (Cash on Delivery) :* Uniquement pour les commandes physiques dans les zones éligibles (ex: Abidjan, Yamoussoukro).

### 3.4. Livraison et Accès aux Produits
* **Produits Numériques :**
  * Téléchargement immédiat depuis la page de confirmation et l'espace client.
  * Envoi automatique d'un lien de téléchargement sécurisé par email (`noelmagbi09@gmail.com` en expéditeur support).
* **Produits Physiques :**
  * Choix de la zone de livraison (Yamoussoukro, Abidjan, Intérieur du pays, International).
  * Suivi du statut de la commande (En préparation, Expédié, Livré).

### 3.5. Espace Client ("Ma Bibliothèque")
* Historique des commandes et factures téléchargeables.
* **Bibliothèque numérique personnelle :** Accès permanent aux e-books achetés pour les re-télécharger (limite de téléchargements paramétrable pour éviter le piratage).
* Liste d'envies (Wishlist).

### 3.6. Tableau de Bord Administrateur (Back-Office)
* Gestion du catalogue (ajout/modification de livres, upload des fichiers PDF/EPUB, gestion des stocks physiques).
* Gestion des commandes (validation des paiements, suivi des livraisons physiques).
* Gestion des promotions et codes promo.
* Tableau de bord analytique (ventes par catégorie, revenus numériques vs physiques).
* Support client intégré (lien direct WhatsApp vers le `05 46 42 88 48`).

## 4. Exigences Non-Fonctionnelles
* **Accessibilité Mobile (Mobile-First) :** L'interface doit être ultra-fluide sur smartphone, car la majorité du trafic proviendra des mobiles.
* **Performance :** Temps de chargement des pages inférieur à 3 secondes, même sur une connexion 3G/4G moyenne.
* **Sécurité des fichiers :** Protection des liens de téléchargement (liens signés expirables) et ajout potentiel d'un filigrane (watermark) avec le nom/email de l'acheteur sur les PDF pour limiter le partage illégal.

## 5. Indicateurs Clés de Performance (KPIs)
* Taux de conversion visiteur -> acheteur.
* Répartition des ventes : Numérique (%) vs Physique (%).
* Panier moyen par client.
* Taux d'abandon de panier lors du paiement Mobile Money.