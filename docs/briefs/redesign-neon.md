# Brief — Refonte Homepage « Feu Vif » (Gemini 4 Neon)

Tu travailles **exclusivement** dans le worktree :
`/Users/maxi/Dev/sestini/2026-sestini-nuxt-with-admin/.claude/worktrees/redesign-neon`
Branche : `feat/redesign-homepage-neon`.

## Mission
Concevoir et implémenter une **nouvelle homepage** sur Nuxt 4 + Tailwind CSS v4 + Nuxt UI v4 pour **Sestini Pizza** (camion pizza au feu de bois près de Montpellier : Pignan, Vic-la-Gardiole, Villeneuve-lès-Maguelone).
Le visiteur ouvre souvent le site **sur mobile entre 17h30 et 20h30 avec une faim immédiate** : il veut savoir *où est le camion ce soir*, *saliver devant les pizzas*, et *appeler en 1 tap*.
Objectifs prioritaires :
1. **Envie immédiate de commander** (par téléphone ou sur place — ni commande ni paiement en ligne).
2. **Rétention & collecte d'emails** : préparer la passation de janvier (Jérémy ouvre son restaurant et cède le camion à son beau-frère ; il faut bâtir la base client de 0 à N dès maintenant).
3. **Design original « Feu Vif — Ardoise & Terre Cuite »** : ni la prod 2023 sombre/DaisyUI, ni Crema & Nero. Chaleureux, tactile, appétissant, lisible en extérieur.

## Contexte technique (à lire d'abord)
Lis `/tmp/sestini-repomix/neon-context.xml` et `/tmp/sestini-repomix/nuxt-api.xml` (ou `app/composables/useSite.ts`, `app/composables/useLocalized.ts`, `app/utils/format.ts`, `app/assets/css/main.css`, `i18n/locales/fr.json`).

## Périmètre autorisé (STRICT)
Tu ne modifies **QUE** :
- `app/pages/index.vue`
- `app/components/home-neon/*.vue` (6 nouveaux composants)
- `app/assets/css/main.css` (ajouts de variables/classes `neon-*` sans casser les jetons existants de `/la-carte`, `/nous-trouver` ni `/atelier`)
- `app/layouts/default.vue`, `app/components/site/SiteHeader.vue`, `app/components/site/SiteFooter.vue`, `app/components/site/CallBar.vue` (uniquement si besoin d'harmonisation légère tout en préservant `/la-carte` et `/nous-trouver` et tous les tests existants)
- `i18n/locales/fr.json`, `en.json`, `es.json`, `it.json` (ajout d'un namespace `"neon": { ... }` proprement traduit dans les 4 langues)

**INTERDICTIONS ABSOLUES** :
- Ne touche JAMAIS à `app/pages/atelier/**`, `app/layouts/admin.vue`, `app/components/admin/**`, `app/components/print/**`, `server/**`, `database/**`, `shared/**`.
- N'ajoute aucune dépendance npm.
- Zéro données de pizzas/horaires/lieux en dur dans les composants : **100 % des données viennent de `useSite()`, `useContact()`, `useLocalized()` et `i18n`**.
- Toutes les commandes shell via `rtk` (`rtk pnpm typecheck`, `rtk pnpm lint`, etc.).

## Direction artistique « Feu Vif — Ardoise & Terre Cuite »
- **Palette** (définir en variables CSS / `@theme` dans `main.css` sous préfixe `--color-neon-*` ou classes dédiées) :
  - Fond principal **Pâte Farine** `#FAF5EC`
  - Surfaces **Pierre Chaude** `#F1E7D6` & bordures `#E2D5BF`
  - Contraste **Four Nocturne** `#14110F` (héros, barre d'appel, cartes sombres)
  - Texte principal `#14110F` / secondaire `#5B5248` (contraste WCAG AA garanti)
  - Accent conversion **Braise Terracotta** `#C84323` (hover `#AD3417`) — réservé aux actions Appeler / Commander / S'inscrire
  - Statut ouverture **Basilic Frais** `#2F7D4A`
  - Accents **Ambre Flamme** `#E89B2D` (étoiles, « Ce soir », Pizza du Moment)
- **Typographie** :
  - Titres & noms de pizzas : `"Fraunces Variable", ui-serif, Georgia, serif` (déjà importé via `@fontsource-variable/fraunces` dans `main.css` !)
  - UI, prix tabulaires (`tabular-nums`), horaires, filtres : `"Inter Variable", ui-sans-serif, system-ui, sans-serif`
- **Photos disponibles dans `public/images/`** (toutes optimisées et prêtes) :
  - `/images/accueil-four.jpg` (four à bois)
  - `/images/neon/Jeremy-devant-le-feu.jpg` (Jérémy devant le feu)
  - `/images/neon/jeremy-comptoir-coupe-pizza.jpg` (Jérémy au comptoir)
  - `/images/neon/pizza-chorizo-oignons-sur-planche.jpg`
  - `/images/neon/pizza-et-potiron.jpg`
  - `/images/neon/pizza-et-mache.jpg`
  - `/images/neon/pizza-jambon-champ.jpg`
  - Plus les photos éventuelles de `p.imageUrl` venant de `useSite()` (avec fallback sur les visuels `/images/neon/*` selon `p.baseKind` ou index si `p.imageUrl` est null !).

## Architecture en 6 composants (`app/components/home-neon/`)

1. **`NeonHero.vue`**
   - Visuel plein cadre chaleureux (`/images/neon/Jeremy-devant-le-feu.jpg` ou `/images/accueil-four.jpg` avec gradient directionnel lisible, `fetchpriority="high"`).
   - **Pilule statut live** depuis `data.tonight` (`Ouvert ce soir à {city} · dès {time}`, `Ce soir dès {time} à {city}`, ou `Prochain feu : {jour} à {city}` — **jamais d'heure de fermeture**).
   - **Un seul `<h1>`** sur toute la page, typographie Fraunces expressive et percutante.
   - Double CTA : bouton principal Braise `Appeler · 07 88 52 91 78` (`data-track="call_clicked"`, `data-track-placement="hero"`) + bouton secondaire `Voir la carte` (`to="localePath('la-carte')"`).
   - **Dock interactif de la semaine** (Mer → Dim, issu de `data.week.slice(0, 7)`) : par défaut sélectionné sur aujourd'hui (ou prochaine ouverture) ; cliquer sur un jour affiche instantanément le lieu-dit, l'adresse complète et le lien `Itinéraire Google Maps` (`directionsUrl(day.location)` avec `data-track="maps_clicked"`, `data-track-placement="hero-dock"`, `:data-track-city="day.location.city"`).

2. **`NeonFeaturedPizza.vue`**
   - Affiché si `featured` existe (`data.featured.find(f => f.showOnHome)`).
   - Mise en scène asymétrique hautement appétissante : visuel grand format (`/images/neon/pizza-et-mache.jpg` si `featured.pizza.imageUrl` est null), badge *« Édition éphémère · Quantités limitées »*, titre Fraunces, décomposition lisible en 3 lignes (*Base / Au four / À la sortie du four*), prix en grand `tabular-nums`, CTA appel direct (`data-track="call_clicked"`, `data-track-placement="featured"`).

3. **`NeonQuickMenu.vue`**
   - Section « L'Envie du Soir » : onglets filtrables en 1 tap (`Toutes`, `Base tomate`, `Crème fraîche`, `Végétariennes`) sans recharger la page.
   - Affiche 4 à 6 cartes photo appétissantes issues de `data.menu.sections` (avec fallback visuel élégant sur les photos `/images/neon/pizza-*.jpg` si `p.imageUrl` est null, sans dupliquer toujours la même photo).
   - Chaque carte montre nom, base, ingrédients clés, badge végétarien si `p.tags.vegetarian`, prix `tabular-nums`, et mène vers `${localePath('la-carte')}#${p.slug}`.
   - Lien vers toute la carte (`menu.count`).

4. **`NeonEmailClub.vue`**
   - Section chaleureuse « Le Club du Camion » (pas de popup intrusif).
   - Explique clairement la promesse : recevoir les nouvelles cartes de saison, la Pizza du Moment et les infos du camion (dont les nouveautés de la tournée).
   - **Sélection 1 tap du village habituel** (boutons pilules optionnels : `Pignan`, `Vic-la-Gardiole`, `Villeneuve-lès-Maguelone`, valeurs `'pignan'`, `'vic-la-gardiole'`, `'villeneuve-les-maguelone'`).
   - Champ email (`type="email"`, `required`) + champ honeypot caché `website` (`tabindex="-1"`, `autocomplete="off"`, `aria-hidden="true"`).
   - Soumission via `$fetch('/api/public/subscribe', { method: 'POST', body: { email, preferredCity, source: 'home_club', website } })`.
   - États UI clairs : chargement, succès (`subscribed` / `reactivated`), déjà inscrit (`already_subscribed`), erreur.
   - Mention anti-spam & désinscription en 1 clic. Tracking `data-track="newsletter_subscribed"` sur le bouton submit.

5. **`NeonCraftAndReviews.vue`**
   - Grille Bento mêlant la photo `/images/neon/jeremy-comptoir-coupe-pizza.jpg`, 3 engagements concrets (Pâte maturée 24–72h, Cuisson au feu de bois, Produits DOP & producteurs de l'Hérault) et 3 avis clients 5★ soignés (avec note globale et lien Google).

6. **`NeonOrderAndPwa.vue`**
   - Parcours « Commander en 3 gestes » (1. Choisissez sur la carte → 2. Appelez dès 18h ou passez au camion → 3. Retrait chaud sur place, CB ou espèces, rappel pas de chèque/TR).
   - Encart discret « Garder le camion dans votre poche » pour installer la PWA (`useNuxtApp().$pwa` : affiche le bouton Installer si `$pwa?.showInstallPrompt`, sinon explication rapide iOS/Android).

## Contraintes qualité, SEO & accessibilité
- **Un seul `<h1>`** sur `index.vue`.
- Conserver `usePageSeo` dans `app/pages/index.vue`.
- Zéro débordement horizontal sur mobile `390px` et desktop `1440px` (`overflow-x-hidden` maîtrisé, grilles propres).
- Respecter `prefers-reduced-motion`.
- Respecter le style ESLint du dépôt (2 espaces, quotes simples, pas de point-virgule, `@nuxt/eslint` stylistic).

## Critère de fin & vérification
Avant de terminer, exécute dans `.claude/worktrees/redesign-neon` :
1. `rtk pnpm typecheck`
2. `rtk pnpm lint`
3. `rtk pnpm test`
4. `rtk pnpm check:vue`
Corrige toute erreur jusqu'à ce que les 4 commandes passent à 0 erreur.
Termine par un compte-rendu concis (fichiers créés/modifiés, choix design, résultats des 4 commandes).
