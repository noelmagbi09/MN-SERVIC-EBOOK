// ==============================================================================
// CATALOGUE DES LIVRES & COMPTE ADMINISTRATEUR SÉCURISÉ - MN SERVIC EBOOK
// Monnaie : Francs CFA (XOF)
// ==============================================================================

// Profil de l'Administrateur (aucun mot de passe n'est stocké dans le code).
// Le mot de passe est défini par l'administrateur au premier lancement puis
// conservé uniquement sous forme hachée (PBKDF2-HMAC-SHA256, sel aléatoire).
const DEFAULT_ADMIN = Object.freeze({
  id: "usr_admin_01",
  fullName: "Noel Magbi",
  email: "noelmagbi09@gmail.com",
  phone: "+225 05 46 42 88 48",
  age: 35,
  role: "admin"
});

// Image de secours si une couverture est absente ou invalide
const FALLBACK_COVER = "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80";

const INITIAL_BOOKS = [
  {
    id: "mne-bk-001",
    title: "Les Soleils des Indépendances",
    author: "Ahmadou Kourouma",
    category: "africaine",
    categoryName: "Littérature Africaine",
    origin: "Africaine",
    description: "Chef-d'œuvre incontournable de la littérature ivoirienne et africaine. Fama Doumbouya, prince déchu de la lignée des Horodougou, se retrouve confronté à la désillusion des indépendances et aux bouleversements de la société moderne.",
    isbn: "978-2-02-000552-4",
    publisher: "Éditions du Seuil",
    publicationYear: 1970,
    pages: 208,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 3000,
    digitalFileName: "Les_Soleils_des_Independances_Kourouma.pdf",
    digitalFileSizeFormatted: "14.2 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 6500,
    stockQuantity: 24,
    rating: 4.9,
    reviewsCount: 88,
    isBestseller: true,
    isFeatured: true,
    excerpt: `Il y avait une semaine qu’avait fini dans la capitale Koné Ibrahima, de race malinké, ou disons-le en français : était mort de sa belle mort un certain Koné Ibrahima. Les obsèques s'étaient déroulées avec tout le faste coutumier des Malinkés de la capitale. 

Fama Doumbouya, vrai prince du Horodougou, héritier légitime de la chefferie, assistait aux funérailles comme un mendiant parmi les mendiants. Qu'était-il devenu dans cette République bâtie sur les cendres de ses aïeux ? Les Soleils des Indépendances avaient brillé pour les bâtards et les opportunistes, reléguant les nobles à la poussière.

Pourtant, en Fama coulait encore le sang fier des conquérants. Et cette terre d'ébène saurait un jour reconnaître ses vrais fils.`
  },
  {
    id: "mne-bk-002",
    title: "L'Étrange Destin de Wangrin",
    author: "Amadou Hampâté Bâ",
    category: "africaine",
    categoryName: "Littérature Africaine",
    origin: "Africaine",
    description: "Grand Prix littéraire d'Afrique Noire. L'histoire truculente, mystérieuse et fascinante d'un interprète colonial doué d'une intelligence diabolique et initié aux secrets de la géomancie bambara.",
    isbn: "978-2-264-01309-5",
    publisher: "10/18",
    publicationYear: 1973,
    pages: 384,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 2800,
    digitalFileName: "L_Etrange_Destin_de_Wangrin.epub",
    digitalFileSizeFormatted: "8.5 Mo",
    digitalFormat: "EPUB",
    isPhysical: true,
    physicalPrice: 7000,
    stockQuantity: 18,
    rating: 4.8,
    reviewsCount: 64,
    isBestseller: true,
    isFeatured: true,
    excerpt: `En Afrique, un vieillard qui meurt est une bibliothèque qui brûle. Mais Wangrin, lui, avait décidé que sa propre histoire survivrait à toutes les flammes. 

Wangrin appartenait à la grande race des ruseurs bienfaisants. Né sous le signe du dieu Gongoloma-Sooké, dieu étrange qui rit quand tout le monde pleure et pleure quand tout le monde se réjouit, il avait appris dès l'enfance que la parole était l'arme suprême des sages et des audacieux.`
  },
  {
    id: "mne-bk-003",
    title: "Aya de Yopougon (Tome 1)",
    author: "Marguerite Abouet & Clément Oubrerie",
    category: "bd",
    categoryName: "Bandes Dessinées & Jeunesse",
    origin: "Africaine",
    description: "La bande dessinée ivoirienne la plus célèbre au monde ! À la fin des années 1970 à Abidjan, dans le quartier populaire et vibrant de Yopougon (Yop City), suivez les aventures d'Aya, 19 ans, et de ses amies Adjoua et Bintou.",
    isbn: "978-2-07-057311-0",
    publisher: "Gallimard BD",
    publicationYear: 2005,
    pages: 112,
    language: "Français / Nouchi",
    cover: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 3500,
    digitalFileName: "Aya_de_Yopougon_Tome1_HD.pdf",
    digitalFileSizeFormatted: "145.0 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 8500,
    stockQuantity: 30,
    rating: 4.9,
    reviewsCount: 142,
    isBestseller: true,
    isFeatured: true,
    excerpt: `Bienvenue à Yopougon, ou Yop City pour les intimes ! Ici, la vie bat au rythme de la joie, de la musique congolaise et du bon garba bien pimenté. 

Tandis que mes copines Bintou et Adjoua ne pensent qu'à chasser les 'génito' et à danser au maquis 'Ça va chauffer', moi, Aya, j'ai une idée bien fixe : devenir médecin ! Parce qu'en Côte d'Ivoire, une femme instruite peut changer le destin de toute une famille.`
  },
  {
    id: "mne-bk-004",
    title: "Guide Complet des Plantes Médicinales de Côte d'Ivoire",
    author: "Dr. Koffi Kouakou & Pr. Marie Bamba",
    category: "sante",
    categoryName: "Santé & Bien-être",
    origin: "Africaine",
    description: "Une encyclopédie pratique et scientifique sur les vertus thérapeutiques des plantes tropicales ivoiriennes : Kinkeliba, Moringa, feuille de Corossol, Djeka, et racines traditionnelles.",
    isbn: "978-2-956-11234-8",
    publisher: "Éditions Bio-Afrique",
    publicationYear: 2024,
    pages: 256,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 4000,
    digitalFileName: "Encyclopedie_Plantes_Medicinales_CI_2024.pdf",
    digitalFileSizeFormatted: "88.4 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 10000,
    stockQuantity: 15,
    rating: 4.9,
    reviewsCount: 53,
    isBestseller: false,
    isFeatured: true,
    excerpt: `La pharmacopée africaine regorge de trésors encore trop peu documentés. En Côte d'Ivoire, de la forêt dense du sud aux savanes baoulées et sénoufos du nord, la nature a pourvu à la santé de nos ancêtres pendant des millénaires.

Le Moringa oleifera, surnommé 'l'arbre de vie', contient sept fois plus de vitamine C que l'orange et quatre fois plus de calcium que le lait. Ce guide détaille les posologies, les modes d'infusion et les précautions indispensables.`
  },
  {
    id: "mne-bk-005",
    title: "Les Secrets de la Gastronomie Ivoirienne",
    author: "Chef Aya Konan",
    category: "cuisine",
    categoryName: "Cuisine & Saveurs",
    origin: "Africaine",
    description: "Plus de 70 recettes authentiques illustrées pas-à-pas : Garba au thon frais façon Treichville, Alloco et sauce pimentée, Sauce Graine onctueuse, Gouagouassou, Kédjénou de poulet en canari de terre cuite.",
    isbn: "978-2-841-77890-1",
    publisher: "Saveurs d'Abidjan",
    publicationYear: 2025,
    pages: 180,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 3500,
    digitalFileName: "Livre_Recettes_Gastronomie_Ivoirienne_HD.pdf",
    digitalFileSizeFormatted: "120.0 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 9000,
    stockQuantity: 20,
    rating: 4.9,
    reviewsCount: 76,
    isBestseller: true,
    isFeatured: true,
    excerpt: `La cuisine ivoirienne est un hymne à la convivialité, au partage et à la générosité. 

Pour réussir le véritable Kédjénou de poulet de brousse, le secret réside dans le récipient : un canari en terre cuite hermétiquement fermé par une feuille de bananier ficelée. Aucun ajout d'eau n'est toléré ! C'est le jus même de la viande et la vapeur des oignons, des tomates fraîches et du piment qui composeront cette sauce sublime.`
  },
  {
    id: "mne-bk-006",
    title: "Entreprendre et Réussir en Afrique : Le Guide Pratique",
    author: "Noel Magbi",
    category: "dev-perso",
    categoryName: "Formation & Entrepreneuriat",
    origin: "Africaine",
    description: "Le manuel de référence pour créer et développer un business rentable en Côte d'Ivoire et dans la sous-région : financements, vente mobile, logistique locale, et gestion de trésorerie.",
    isbn: "978-2-901-44589-3",
    publisher: "MN Publishing",
    publicationYear: 2026,
    pages: 220,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 4500,
    digitalFileName: "Entreprendre_et_Reussir_en_Afrique_Noel_Magbi.pdf",
    digitalFileSizeFormatted: "22.3 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 12000,
    stockQuantity: 40,
    rating: 5.0,
    reviewsCount: 110,
    isBestseller: true,
    isFeatured: true,
    excerpt: `L'Afrique n'est pas le futur du monde des affaires : elle en est le présent le plus dynamique. Entreprendre à Abidjan, Yamoussoukro, Dakar ou Cotonou exige une compréhension intime des réalités du terrain.

Les trois piliers du succès entrepreneurial local :
1. Résoudre un besoin vital et quotidien de la population.
2. Adopter le Mobile Money comme colonne vertébrale des flux financiers.
3. Bâtir une relation de confiance inébranlable avec sa clientèle.`
  },
  {
    id: "mne-bk-007",
    title: "Le Petit Prince",
    author: "Antoine de Saint-Exupéry",
    category: "europeenne",
    categoryName: "Littérature Européenne",
    origin: "Européenne",
    description: "Le conte philosophique universel le plus traduit au monde. Une méditation poétique sur l'amour, l'amitié, le sens de l'existence et l'enfance éternelle.",
    isbn: "978-2-07-061275-8",
    publisher: "Gallimard",
    publicationYear: 1943,
    pages: 96,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1532012164546-f432f2e3777f?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 2000,
    digitalFileName: "Le_Petit_Prince_Saint_Exupery.epub",
    digitalFileSizeFormatted: "5.1 Mo",
    digitalFormat: "EPUB",
    isPhysical: true,
    physicalPrice: 5000,
    stockQuantity: 25,
    rating: 4.9,
    reviewsCount: 205,
    isBestseller: true,
    isFeatured: false,
    excerpt: `Lorsque j'avais six ans j'ai vu, une fois, une magnifique image, dans un livre sur la Forêt Vierge qui s'appelait 'Histoires Vécues'. Ça représentait un serpent boa qui avalait un fauve. 

On ne voit bien qu'avec le cœur. L'essentiel est invisible pour les yeux. C'est le temps que tu as perdu pour ta rose qui fait ta rose si importante.`
  },
  {
    id: "mne-bk-008",
    title: "L'Étranger",
    author: "Albert Camus",
    category: "europeenne",
    categoryName: "Littérature Européenne",
    origin: "Européenne",
    description: "Le roman culte d'Albert Camus, prix Nobel de littérature. Meursault, un homme apparemment impassible face au monde, se retrouve pris dans l'engrenage absurde de la justice des hommes.",
    isbn: "978-2-07-036002-4",
    publisher: "Folio",
    publicationYear: 1942,
    pages: 186,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1495640388908-05fa85288e61?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 2500,
    digitalFileName: "L_Etranger_Albert_Camus.pdf",
    digitalFileSizeFormatted: "4.8 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 6000,
    stockQuantity: 12,
    rating: 4.7,
    reviewsCount: 95,
    isBestseller: false,
    isFeatured: false,
    excerpt: `Aujourd'hui, maman est morte. Ou peut-être hier, je ne sais pas. J'ai reçu un télégramme de l'asile : 'Mère décédée. Enterrement demain. Sentiments distingués.' Cela ne veut rien dire. C'était peut-être hier.

Le soleil était le même qu'au jour où j'avais enterré maman et, comme alors, le front me faisait mal surtout et toutes ses veines battaient ensemble sous la peau.`
  },
  {
    id: "mne-bk-009",
    title: "Dictionnaire Pratique Français - Dioula & Baoulé",
    author: "Institut de Linguistique Appliquée d'Abidjan",
    category: "dictionnaire",
    categoryName: "Dictionnaires & Références",
    origin: "Africaine",
    description: "Ouvrage de référence pédagogique indispensable pour les élèves, fonctionnaires, commerçants et passionnés de langues nationales ivoiriennes. Plus de 12 000 entrées avec phonétique et expressions courantes.",
    isbn: "978-2-845-09871-3",
    publisher: "Presses Universitaires de Côte d'Ivoire",
    publicationYear: 2023,
    pages: 450,
    language: "Français / Dioula / Baoulé",
    cover: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 5000,
    digitalFileName: "Dictionnaire_Francais_Dioula_Baoule_Complet.pdf",
    digitalFileSizeFormatted: "75.0 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 14000,
    stockQuantity: 10,
    rating: 4.8,
    reviewsCount: 38,
    isBestseller: false,
    isFeatured: true,
    excerpt: `La Côte d'Ivoire compte plus de soixante groupes ethniques unis par une volonté fraternelle de dialogue. La maîtrise du Dioula et du Baoulé constitue une clé culturelle et économique inestimable.

Salutations courantes en Baoulé :
- N'djolé : Bonjour (le matin)
- Kôkô : Bienvenue
- Mo ni ba : Merci beaucoup

Salutations en Dioula :
- I ni sôgôma : Bonjour
- I sambé sambé : Bonne fête
- Barika : Bénédiction / Merci`
  },
  {
    id: "mne-bk-010",
    title: "Prières et Méditations pour la Paix du Cœur",
    author: "Pasteur Emmanuel Brou",
    category: "spiritualite",
    categoryName: "Spiritualité & Foi",
    origin: "Africaine",
    description: "365 jours de réflexions spirituelles, d'enseignements bibliques et de prières de délivrance pour surmonter les épreuves, fortifier sa famille et marcher dans la victoire divine.",
    isbn: "978-2-911-33214-5",
    publisher: "Éditions Grâce & Foi",
    publicationYear: 2024,
    pages: 310,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1504052434569-70ad5836ab65?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 3000,
    digitalFileName: "Prieres_et_Meditations_365_Jours.pdf",
    digitalFileSizeFormatted: "18.2 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 7500,
    stockQuantity: 35,
    rating: 5.0,
    reviewsCount: 89,
    isBestseller: true,
    isFeatured: false,
    excerpt: `L'Éternel est mon berger, je ne manquerai de rien. Dans le tourbillon de la vie moderne, où l'anxiété et les soucis financiers menacent la sérénité des foyers, la prière demeure le roc inébranlable.

Que ce jour soit pour vous une source de paix inaltérable. Déposez vos fardeaux au pied de la Croix et marchez dans la confiance d'une destinée glorieuse.`
  },
  {
    id: "mne-bk-011",
    title: "Une si longue lettre",
    author: "Mariama Bâ",
    category: "africaine",
    categoryName: "Littérature Africaine",
    origin: "Africaine",
    description: "Un monument de la littérature féminine africaine. À travers une confession épistolaire poignante, Ramatoulaye livre son combat pour la dignité, l'indépendance et la vérité.",
    isbn: "978-2-842-61245-0",
    publisher: "Le Serpent à Plumes",
    publicationYear: 1979,
    pages: 160,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 2500,
    digitalFileName: "Une_si_longue_lettre_Mariama_Ba.pdf",
    digitalFileSizeFormatted: "6.4 Mo",
    digitalFormat: "PDF",
    isPhysical: true,
    physicalPrice: 6000,
    stockQuantity: 14,
    rating: 4.9,
    reviewsCount: 112,
    isBestseller: true,
    isFeatured: true,
    excerpt: `Aïssatou, j'ai reçu ton mot. En guise de réponse, j'ouvre ce cahier, point d'appui dans mon désarroi : notre longue pratique m'a appris que la confidence noie la douleur.

Modou est mort. Comment te raconter ? On ne prend pas rendez-vous avec le destin. Le destin empoigne qui il veut, quand il veut.`
  },
  {
    id: "mne-bk-012",
    title: "Tout s'effondre (Things Fall Apart)",
    author: "Chinua Achebe",
    category: "africaine",
    categoryName: "Littérature Africaine",
    origin: "Africaine",
    description: "Le chef-d'œuvre fondateur de la littérature africaine moderne. L'épopée d'Okonkwo, fier guerrier Igbo dont le monde séculaire est bouleversé par l'arrivée des missionnaires et colonisateurs britanniques.",
    isbn: "978-2-264-06041-9",
    publisher: "Actes Sud",
    publicationYear: 1958,
    pages: 224,
    language: "Français",
    cover: "https://images.unsplash.com/photo-1476275466078-4007374efbbe?w=600&auto=format&fit=crop&q=80",
    isDigital: true,
    digitalPrice: 3000,
    digitalFileName: "Tout_s_effondre_Chinua_Achebe.mobi",
    digitalFileSizeFormatted: "7.9 Mo",
    digitalFormat: "MOBI",
    isPhysical: true,
    physicalPrice: 6500,
    stockQuantity: 19,
    rating: 4.8,
    reviewsCount: 97,
    isBestseller: false,
    isFeatured: false,
    excerpt: `Okonkwo était bien connu dans les neuf villages et même au-delà. Sa renommée reposait sur de solides accomplissements personnels. Jeune homme de dix-huit ans, il avait déjà fait honneur à son village en terrassant Amalinze le Chat. 

L'homme blanc est très intelligent. Il est venu doucement et en paix avec sa religion. Nous avons ri de sa folie et lui avons permis de rester. Maintenant, il a conquis nos frères, et notre clan ne peut plus agir comme un seul homme.`
  }
];

const CATEGORIES = [
  { id: "all", name: "Tous les livres", icon: "book-open" },
  { id: "africaine", name: "Littérature Africaine", icon: "globe" },
  { id: "europeenne", name: "Littérature Européenne", icon: "compass" },
  { id: "bd", name: "BD & Jeunesse", icon: "smile" },
  { id: "dev-perso", name: "Formation & Entrepreneuriat", icon: "trending-up" },
  { id: "sante", name: "Santé & Bien-être", icon: "heart" },
  { id: "cuisine", name: "Cuisine & Saveurs", icon: "coffee" },
  { id: "spiritualite", name: "Spiritualité & Foi", icon: "sun" },
  { id: "dictionnaire", name: "Dictionnaires & Référence", icon: "bookmark" }
];
