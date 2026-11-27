# Rattrapage avant migration : ce que le site Next a reçu depuis le 23 octobre 2026

Préparé le 27 novembre 2026.

- **Point de départ** : dernier commit du projet Nuxt, `2df9c9c` (23 oct. 2026, 18 h 15, bilan de la bêta).
- **Source comparée** : `../sestini-pizza-2023` (site Next.js en production), branche `main`, du commit `e8fe6ed` au commit `51f1bce`.
- **Commits concernés** : 13 commits hors fusions, entre le 10 et le 27 novembre 2026.

Légende : ✅ déjà présent dans Nuxt · 🟡 en partie présent ou à vérifier · ❌ absent de Nuxt · 📝 contenu à saisir dans l'atelier

## Synthèse

| # | Changement côté Next | Commits | État Nuxt | Action |
|---|---|---|---|---|
| 1 | Une page SEO par emplacement (`/[city]`) | `af8fdbc` | ❌ | À porter : c'est le plus gros chantier |
| 2 | JSON-LD : `closes`, fourchette de prix des seules pizzas actives, logo 512 px | `a95209f` | 🟡 | Ajouter `closes`, vérifier la fourchette de prix |
| 3 | Image Open Graph 1200×630 | `917843d` | ✅ | `usePageSeo` gère déjà 1200×630 ; vérifier le visuel dans `public/og/` |
| 4 | Meta description de l'accueil raccourcie | `c1289c8` | 🟡 | Reprendre le texte et vérifier la longueur (moins de 160 caractères) |
| 5 | Un seul H1 sur l'accueil | `a869ac7` | ✅ | Un seul `<h1>` dans `app/pages/index.vue` |
| 6 | Suivi `call_clicked` sur tous les liens `tel:` | `ed0135f`, `86730fa`, `3c6bfdc` | ✅ | En-tête, pied de page, barre d'appel et accueil le suivent déjà |
| 7 | Suivi des itinéraires unifié | `3c6bfdc` | ✅ | `directions_clicked` présent sur `nous-trouver` ; à vérifier sur les futures pages ville |
| 8 | « Où est le camion ce soir » en haut des pages | `11770ac` | ✅ | `TonightPill` dans `SiteHeader` et `SiteNotice` dans le layout |
| 9 | Filtres Spéciales et Suppléments fiables sur mobile | `26443a1` | 🟡 | Tester les filtres de `la-carte.vue` sur mobile |
| 10 | Pizzas du moment : Tartufo seule (Sud-Ouest retirée le 26/11) | `e8fe6ed`, `1095c2a` | 📝 | Mettre à jour dans l'atelier, pas dans le code |
| 11 | Carte : Pesto d'Inverno retirée, pesto retiré du supplément légumes | `51f1bce` | 📝 | Même chose ; le seed `legacy.json` contient encore l'ancienne carte |

## Détail

### 1. Pages par emplacement (❌ à porter)

Côté Next : `app/[city]/page.tsx` (222 lignes) et `lib/seo.ts` (`getAllCityPages`, `getCityPageBySlug`, `getCityPageJsonLd`, `buildCityDescription`, `buildCityFaq`).

- Pages générées au build (`generateStaticParams`, `dynamicParams = false`), une par ville où passe le camion ; le slug vient de `citySlug(location.city)`.
- Chaque page contient : un titre et une description propres à la ville, une URL canonique `/<slug>`, un Open Graph, les jours et horaires, un bouton d'appel (`PhoneLink`), un bouton d'itinéraire (`directionsUrl`), une FAQ et un JSON-LD `Restaurant` avec `@id` `…/<slug>#restaurant`.
- Le sitemap (`public/sitemap-0.xml`) liste ces pages, et la section « Ce soir » de l'accueil pointe vers elles.

Côté Nuxt, il faut :
- une page `app/pages/[ville].vue` alimentée par les emplacements en base (`shared/domain/schedule.ts`, `server/services/catalog.ts`) ;
- une fonction de JSON-LD par ville dans `server/services/seo.ts`, sur le modèle de l'existant ;
- les pages ville dans `@nuxtjs/sitemap` (`nuxt.config.ts`, clé `sitemap`) et en pré-rendu ;
- **garder les mêmes slugs que Next** pour ne pas casser les URL déjà indexées ;
- décider de la langue : les pages ville existent en français seulement côté Next, alors que Nuxt est multilingue.

### 2. JSON-LD (🟡)

- `closes` a été remis dans `openingHoursSpecification` côté Next, avec 21 h mer./jeu. et 22 h ven./sam./dim. Le commentaire du code indique que le product owner doit le confirmer. Côté Nuxt, `server/services/seo.ts` (ligne 46) n'émet que `opens`.
- La fourchette de prix ne tient compte que des pizzas actives. À vérifier côté Nuxt (`server/services/seo.ts`, ligne 27).
- Le logo est passé à `/logo-512.png` ; Nuxt utilise `/icons/icon-512.png`, ce qui convient.

### 3 à 8. SEO et mesure déjà couverts

Rien à porter, sauf à vérifier :
- que l'image OG de Nuxt est un vrai visuel 1200×630 (Next utilise `public/sestini-pizza-og-1200x630.png`) ;
- le texte de la meta description de l'accueil (voir `c1289c8` dans `lib/seo.ts`, `DEFAULT_DESCRIPTION`) ;
- que les événements PostHog portent les mêmes noms et propriétés (`call_clicked` + `placement`), pour que les séries continuent après la bascule ; Next envoie aussi `home_call_clicked` sur l'accueil.

### 10 et 11. Contenu de la carte (📝)

Le contenu est géré en base dans Nuxt. Ce sont donc des saisies dans l'atelier, mais le seed doit aussi être à jour pour une base neuve.

- **Pizza du moment** : La Tartufo, 19,50 €. Crème de champignons ; Mozzarella Fior di Latte, chiffonnade de jambon cuit à la truffe ; après cuisson : burrata à la truffe, mâche, filet d'huile d'olive artisanale à la truffe.
- **La Sud-Ouest** (magret de canard) : retirée le 26/11/2026.
- **La Pesto d'Inverno** : retirée de la carte le 27/11/2026.
- **Supplément légumes** : devient « Légumes, Crème de potimarron, Amandes effilées » (sans crème de pesto).
- `server/database/seed/legacy.json` contient encore Pesto d'Inverno, Sud-Ouest et « Crème de pesto ».

## Travaux non commités côté Next (à trancher)

Ces dossiers sont dans le répertoire de travail de `sestini-pizza-2023`, mais ne sont pas dans Git :
- `app/evenements/` (page de 17,7 ko) et `components/molecule/EventActionLink.client.tsx` : une page événements ou privatisation. Nuxt n'a que l'affiche à imprimer `PrintEvenement`, pas de page publique.
- `app/(new-landings)/`, `app/new/` et `app/new-1/` à `app/new-7/` : des essais de pages d'accueil.

Il faut décider s'ils font partie de la migration ou s'ils sont abandonnés.

## Ordre proposé

1. Mettre à jour le contenu (atelier + seed) : rapide, sans risque.
2. Porter les pages par emplacement, avec les mêmes slugs et le sitemap.
3. Compléter le JSON-LD (`closes` après accord, fourchette de prix).
4. Vérifier l'OG, la meta description, les filtres mobiles et les noms d'événements PostHog.
5. Trancher le sort de la page événements.
6. Avant la bascule : relancer cette comparaison sur les commits Next postérieurs à `51f1bce`.
