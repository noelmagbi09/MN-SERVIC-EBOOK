/* @datacloud.settings
{
  "version": 1,
  "service": "BIG_QUERY",
  "connectionInfo": {
    "billingProjectId": "INHERIT"
  },
  "dialect": "GOOGLE_SQL"
}
*/

-- ==============================================================================
-- PROJET : MN SERVIC EBOOK
-- BASE DE DONNÉES RELATIONNELLE (PostgreSQL / MySQL)
-- Schéma mis à jour : Rôle Admin/Client, Âge utilisateur, Uploads jusqu'à 1 Go
-- ==============================================================================

-- 1. Table des Utilisateurs & Administrateurs
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(191) UNIQUE NOT NULL,
    phone VARCHAR(30) UNIQUE,
    age INT CHECK (age >= 10 AND age <= 120),
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) DEFAULT 'client' CHECK (role IN ('client', 'admin')),
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Compte Administrateur par défaut : Noel Magbi (noelmagbi09@gmail.com | +225 05 46 42 88 48)

-- 2. Table des Catégories de Livres
CREATE TABLE categories (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    parent_id VARCHAR(36) REFERENCES categories(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Table des Livres (Hybride : Numérique & Physique)
CREATE TABLE books (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(280) UNIQUE NOT NULL,
    author VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    isbn VARCHAR(20),
    publisher VARCHAR(150),
    publication_year INT,
    language VARCHAR(50) DEFAULT 'Français',
    page_count INT,
    
    -- Catégorisation & Origine
    category_id VARCHAR(36) REFERENCES categories(id) ON DELETE RESTRICT,
    origin VARCHAR(50) DEFAULT 'Africaine' CHECK (origin IN ('Africaine', 'Européenne', 'Internationale')),
    tags TEXT[],
    
    -- Médias
    cover_url TEXT NOT NULL,
    preview_pdf_url TEXT,
    
    -- Fichier e-book (Jusqu'à 1 Go supporté : PDF, EPUB, MOBI, AUDIO MP3)
    is_digital BOOLEAN DEFAULT TRUE,
    digital_price NUMERIC(10, 2) DEFAULT 0,
    digital_file_url TEXT,
    digital_file_name VARCHAR(255),
    digital_file_size_bytes BIGINT, -- Supporte jusqu'à 1 Go (1 073 741 824 octets)
    digital_format VARCHAR(20) DEFAULT 'PDF' CHECK (digital_format IN ('PDF', 'EPUB', 'MOBI', 'AUDIO')),
    
    -- Format Physique (Papier)
    is_physical BOOLEAN DEFAULT FALSE,
    physical_price NUMERIC(10, 2) DEFAULT 0,
    stock_quantity INT DEFAULT 0,
    weight_grams INT DEFAULT 300,
    
    -- Métriques
    rating_avg NUMERIC(3, 2) DEFAULT 5.0,
    rating_count INT DEFAULT 0,
    is_featured BOOLEAN DEFAULT FALSE,
    is_bestseller BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Table des Commandes
CREATE TABLE orders (
    id VARCHAR(36) PRIMARY KEY,
    order_number VARCHAR(30) UNIQUE NOT NULL,
    user_id VARCHAR(36) REFERENCES users(id) ON DELETE RESTRICT,
    
    subtotal NUMERIC(12, 2) NOT NULL,
    shipping_fee NUMERIC(10, 2) DEFAULT 0,
    total_amount NUMERIC(12, 2) NOT NULL,
    
    payment_method VARCHAR(50) NOT NULL,
    payment_status VARCHAR(30) DEFAULT 'PENDING',
    transaction_ref VARCHAR(100),
    
    -- Suivi envoi E-book par l'administrateur
    ebook_sent_by_email BOOLEAN DEFAULT FALSE,
    ebook_sent_at TIMESTAMP WITH TIME ZONE,
    
    -- Suivi livraison physique
    has_physical_items BOOLEAN DEFAULT FALSE,
    shipping_status VARCHAR(30) DEFAULT 'NONE',
    recipient_name VARCHAR(150),
    recipient_phone VARCHAR(30),
    recipient_email VARCHAR(191),
    shipping_city VARCHAR(100),
    shipping_address TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Table des Lignes de Commande
CREATE TABLE order_items (
    id VARCHAR(36) PRIMARY KEY,
    order_id VARCHAR(36) REFERENCES orders(id) ON DELETE CASCADE,
    book_id VARCHAR(36) REFERENCES books(id) ON DELETE RESTRICT,
    format VARCHAR(20) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price NUMERIC(10, 2) NOT NULL,
    total_price NUMERIC(12, 2) NOT NULL
);
