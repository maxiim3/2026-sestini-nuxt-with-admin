# Brief de cadrage — Grand Jeu de Noël 2026 (Sestini Pizza)

> **Date** : 28 novembre 2026  
> **Objectif principal** : Récolter un maximum d'avis Google **100 % conformes** et développer le fichier d'abonnés e-mail (en vue de la fidélisation et de la passation/reprise).  
> **Contrainte critique** : Noël est dans **27 jours** (3 semaines pleines de service mercredi–dimanche avant le **dimanche 20 décembre 2026**).

---

## 1. Inventaire de tout ce qui a déjà été commencé

Une grosse partie du travail existe déjà, mais **elle est répartie sur 3 endroits et aucun n'est encore actif en production** — et surtout, **aucune brique ne relie encore le jeu aux avis Google**.

### 1.1 Repo prod Next.js (`sestini-pizza-2023-nextjs-tailwind-vercel`) — PR #88 (Draft)

La **PR #88** (`grand-jeu-de-noel` → `preprod`, ouverte en Draft le 19 octobre 2026, incluant la PR #82 et l'issue #81) est prête côté front, mais inactive tant que `NEXT_PUBLIC_CARNET_URL` n'est pas défini :

- **Configuration (`lib/jeux.ts`)** :
  - `slug`: `"noel-2026"`
  - `titre`: `"Le grand jeu de Noël"` (le mot *« tombola »* a été explicitement banni dans le commit `40374ee` pour éviter le régime juridique des loteries associatives)
  - `accroche`: `"Tout le monde gagne un cadeau !"`
  - `debut` / `fin` (provisoires) : `29 octobre 2026 00:00` → **`20 décembre 2026 23:59`** (heure de Paris)
- **Bandeau flottant (`components/molecule/ContestBanner.client.tsx`)** :
  - Encart fixe en bas d'écran (`fixed inset-x-2 bottom-2 z-50`), évalué côté client (pages Next statiques), fermable avec mémorisation `localStorage` (`jeu-ferme`).
  - Affiche : *« Le grand jeu de Noël — Tout le monde gagne un cadeau ! Gratuit, sans obligation d'achat. »* + bouton **« Je participe »** vers `${NEXT_PUBLIC_CARNET_URL}/jeu/noel-2026?source=site`.
- **Footer (`components/molecule/Footer.tsx`)** :
  - Ajoute 2 liens vers l'app externe : **« Recevoir nos nouvelles par e-mail »** (`/inscription?source=site-footer`) et **« Données personnelles »** (`/donnees-personnelles`).
- **Traces locales vérifiées** (`/Users/maxi/Dev/sestini/sestini-pizza-2023`) : aucun autre brouillon caché lié au jeu de Noël (les dossiers non trackés `app/evenements/`, `app/new-*`, `docs/rfcs/` concernent les tests de landings et une page privatisation/événements ; le stash unique concerne une ancienne fermeture).

### 1.2 L'app compagnon `maxiim3/carnet-clients` — PR #2 (ouverte, non mergée)

**Découverte majeure** : toute la logique serveur du jeu concours existe déjà dans le dépôt privé **`maxiim3/carnet-clients`** (branche `feat/jeux-concours`, PR #2 ouverte le 9–19 octobre 2026, ~12 300 lignes, Deploy Preview Netlify `sestini-jeux-concours`).

Ce qui est déjà implémenté dans `carnet-clients` :
- **Architecture à 0 €/mois visé** : Next.js + Drizzle ORM + PostgreSQL (Neon) + Brevo (300 e-mails/j gratuits) + Netlify/Cloudflare (l'offre gratuite Vercel exclut l'usage commercial).
- **Mécanique « 100 % de gagnants » (`allWin: true`)** déjà codée (`src/lib/prizes.ts`, `src/lib/contests.ts`) :
  - Participation gratuite, sans obligation d'achat, **double opt-in par lien e-mail** (`/confirmer/[token]`).
  - Choix obligatoire de l'emplacement (`pignan`, `vic-la-gardiole`, `villeneuve-les-maguelone`).
  - Anti-fraude intégré : 1 participation par personne tous emplacements confondus, refus des alias `+` et domaines jetables, normalisation des points Gmail.
  - **Lots actuels codés dans `PRIZE_PLAN`** (tirage cryptographique Fisher-Yates indépendant **par emplacement**, soit 3 × le barème) :
    - `1 × Trois pizzas au choix` (`pizzas3`)
    - `1 × Une pizza au choix` (`pizza`)
    - Tous les autres participants confirmés : `1 tampon sur la carte de fidélité` (`stamp1`)
  - **Remise des lots anti-fraude** : chaque gagnant reçoit un e-mail avec sa page `/gain/[code]` (code 8 caractères sans ambiguïté `XXXX-XXXX`, **horloge qui défile en direct** `LiveClock` contre les captures d'écran, date limite `prizeValidUntil`) + écran caisse `/admin/jeux/verifier` pour valider la remise à usage unique.
- **RGPD & légal déjà soignés** :
  - Consentement newsletter **unique, facultatif et décoché par défaut** (`CONSENT_VERSION = "2026-10-v3"`), journalisé dans `consent_events` (texte exact, date, source, IP, user-agent).
  - Espace client sans mot de passe `/preferences/[token]` (modifier ses choix, se désinscrire, supprimer ses données).
  - Modèle de règlement complet (`src/lib/rules-template.ts`) — seul le bloc organisateur `[raison sociale, forme juridique, SIRET, adresse]` reste à renseigner dans l'admin.
  - Mode test intégré (`slug` en `test-*` pour simuler 40 faux participants et tester le tirage sans envoyer de vrais e-mails).
- **Ce qui manque dans `carnet-clients`** :
  1. **Zéro pont vers les avis Google** (ni sur `/confirmer/[token]`, ni sur `/gain/[code]`, ni dans les e-mails).
  2. La PR #2 n'est **pas mergée sur `main`** et l'état de la mise en prod (base Neon, clé Brevo + DNS SPF/DKIM/DMARC, domaine dédié) reste à confirmer.

### 1.3 Second cerveau (`~/brain/vault`) — Kit Avis Google déjà prêt

Un kit complet existe depuis le 10 mai 2026 (`work/projects/sestini-pizza.md` et `work/projects/media/sestini-pizza/google-reviews/fiche-technique-lien-avis-google.md`) :
- **Lien direct officiel d'avis Google** : `https://g.page/r/CStzPiF6WEp3EAE/review`
- **QR code imprimable déjà généré** : `work/projects/media/sestini-pizza/google-reviews/qr-code-avis-google-restaurant.png`
- **Place IDs recensés** :
  - Villeneuve-lès-Maguelone : `ChIJH99bGUWxthIRK3M-IXpYSnc`
  - Pignan : `ChIJUX0i7KCtthIRX05rzm8vYgc`
  - Vic-la-Gardiole : `ChIJeScHr8qzthIRZMxUxcmvaTs`
- La fiche rappelle déjà : *« Ne pas proposer de réduction, cadeau, avantage ou contrepartie en échange d'un avis. »*

### 1.4 Repo Nuxt (`2026-sestini-nuxt-with-admin`, branche `feat/design-prod`)

| Brique Nuxt existante | Fichiers | Réutilisable pour le jeu ? | Limites actuelles |
|---|---|---|---|
| **Collecte e-mails + CSV** | `server/services/subscribers.ts`, `server/api/public/subscribe.post.ts`, `unsubscribe.get.ts`, `app/pages/atelier/abonnes.vue` | Oui pour la newsletter pure (`preferredCity`, `source`, honeypot, rate-limit, Resend `atelier@admin.sestini-pizza.fr`, export CSV) | **Pas de double opt-in**, **pas de séparation consentement jeu vs newsletter** (risque CNIL si utilisé tel quel pour un concours), pas de table `contests`/`entries`, pas de codes gains ni tirage |
| **Formulaire accueil** | `app/components/home/ProdFinalCta.vue` | Oui pour capturer des abonnés en bas de page (`source: 'prod-home'`) | Orienté « actualités / reprise », pas concours |
| **Modale & messages programmés** | `app/components/site/WelcomeModal.vue`, `app/pages/atelier/messages.vue` | **Oui, immédiatement !** Permet de programmer une annonce `kind: 'event'` avec dates Paris, image et CTA externe pointant vers le jeu | Pas encore en prod sur `sestini-pizza.fr` |
| **Avis Google réels** | `server/services/reviews.ts`, `/api/public/reviews`, `app/components/home/ProdGoogleReviews.vue` | Affiche les 5 derniers avis 5★ (cache 10 j) | Ne comporte pas encore de bouton organique « Laisser un avis sur Google » |

> Note : le dépôt voisin `2026-sestini-admin` est un ancien prototype d'admin (ingrédients + auth) sans rapport avec le jeu concours.

---

## 2. Alerte conformité (CRITIQUE) — Google Business Profile & Droit français

### 2.1 Politique Google Business Profile : « Engagement factice » (*Fake engagement*)

> **INTERDICTION ABSOLUE** : Il est strictement interdit par Google d'offrir une récompense, une réduction, un tampon de fidélité, **ou même une simple participation / chance supplémentaire à un jeu-concours ou tirage au sort** en échange d'un avis Google.

Points essentiels vérifiés :
- **Même sans exiger un avis positif** (ex. *« laissez un avis honnête pour participer »* ou *« +1 chance si vous laissez un avis »*), Google considère que **toute mécanique reliant un avis à un gain ou une chance de gain viole sa politique d'engagement factice**.
- **Sanctions Google (automatisées et manuelles, renforcées)** :
  1. Suppression en bloc des avis jugés incités ou suspects.
  2. Blocage temporaire empêchant la fiche de recevoir tout nouvel avis.
  3. Dépublication temporaire de l'historique d'avis existant.
  4. **Bandeau public d'avertissement affiché sur la fiche Google** (*« Des avis suspects ont été supprimés »*), très destructeur pour la confiance locale.
- **Ce qui est 100 % autorisé et recommandé par Google** :
  - **Demander des avis de façon organique** (au camion, sur flyer/boîte à pizza, sur le site, dans un e-mail ou après un parcours) **sans aucune contrepartie**.
  - **Supprimer toute friction** grâce au lien direct (`https://g.page/r/CStzPiF6WEp3EAE/review`) et au QR code.
  - **Dissocier totalement le jeu et l'avis** : la participation au jeu et l'obtention du lot doivent être **100 % indépendantes** du fait de laisser ou non un avis (aucune vérification, aucune case obligatoire, aucun bonus).

### 2.2 Droit français applicable à un jeu-concours commercial local

| Cadre | Règle impérative | Impact concret Sestini Pizza |
|---|---|---|
| **DGCCRF / Code de la conso (art. L.121-20)** | Les loteries publicitaires sont légales si elles ne sont pas déloyales. La gratuité **sans obligation d'achat** est la voie la plus sûre. **Ne jamais utiliser le mot « tombola »** (réservé aux associations). | Conserver l'intitulé **« Le grand jeu de Noël »** et la mention **« Gratuit, sans obligation d'achat »** partout. |
| **Règlement du jeu** | Dépôt huissier non obligatoire depuis 2014, mais **règlement écrit accessible en 1 clic** obligatoire en pratique : identité complète de l'organisateur (raison sociale, forme juridique, **SIRET 14 chiffres**, **adresse du siège**), dates (heure de Paris), modalités, **nature/nombre/valeur commerciale estimée des lots**, modalités de retrait. | Compléter le bloc organisateur manquant (`SARL 10558442XD` apparaît dans le footer mais **le SIRET officiel et l'adresse du siège manquent encore** dans `mentions-legales.vue` et `rules-template.ts`). Ajouter la valeur estimée en € de chaque lot. |
| **RGPD / CNIL** | **Dissociation stricte du consentement** : participer au jeu ne peut PAS conditionner l'inscription à la newsletter. Case newsletter **non pré-cochée**, facultative, sans mise en avant trompeuse. Les e-mails des non-opt-in ne servent **qu'à la gestion du jeu et du lot**, puis doivent être supprimés/anonymisés. Preuve du consentement + lien de désinscription/suppression obligatoire. | **Déjà conforme dans `carnet-clients`**. En revanche, **non conforme tel quel** si on réutilisait directement `newsletter_subscribers` dans Nuxt sans séparer la participation du consentement newsletter. |
| **Loi Évin (si alcool dans les lots)** | Si un lot contient une boisson alcoolisée (vin, bière, champagne…) : mention stricte *« interdit aux mineurs »*, aucune incitation à la consommation excessive, **interdiction de la publicité en ligne intrusive/interstitielle** (donc incompatible avec une modale plein écran ou bannière promo alcool). | **Recommandation ferme : ZÉRO alcool dans les lots.** Rester sur pizzas, tampons fidélité, softs ou produits gourmands sans alcool (ex. huile d'olive artisanale). |

---

## 3. Point stratégique majeur : où doit vivre le jeu en décembre 2026 ?

Nous sommes le **samedi 28 novembre 2026** :
- Le site public **`sestini-pizza.fr` tourne aujourd'hui sur Next.js (`sestini-pizza-2023`)**.
- Le nouveau site Nuxt (`2026-sestini-nuxt-with-admin`, branche `feat/design-prod`) est techniquement prêt au portage visuel, mais **n'a pas encore passé `preprod` → `main` → recette finale → bascule DNS/domaine Vercel**.
- Le calendrier utile du jeu de Noël est **très court** : idéalement du **mercredi 2 décembre** (premier soir de service du mois) au **dimanche 20 décembre 2026** (dernier dimanche avant Noël = **15 soirées de service**), avec attribution des lots le **lundi 21 décembre** et remise des gains jusqu'au **31 janvier ou 28 février 2027** (excellent levier de retour client sur le mois de janvier, plus creux).

**Conclusion architecturale** : il ne faut **pas** conditionner le lancement du jeu de Noël à la bascule complète vers Nuxt. Si le jeu vit sur une URL dédiée (ex. `jeu.sestini-pizza.fr` pointant sur `carnet-clients`), **les QR codes imprimés au camion, les posts réseaux sociaux, le site Next aujourd'hui (PR #88) et le futur site Nuxt demain (`WelcomeModal`) pointent tous vers la même URL sans jamais casser lors de la migration.**

---

## 4. Trois options concrètes de mécanique 2026

### Option A (→ Recommandée) : Jeu 100 % gagnant sur `carnet-clients` + Pont Avis Google 100 % dissocié (Web + Camion/Boîtes)

- **Où ça vit** :
  - Moteur de jeu : **`carnet-clients` (PR #2 mergée & déployée sur Netlify + Neon + Brevo**, idéalement sur le sous-domaine `jeu.sestini-pizza.fr`).
  - Point d'entrée site web : **PR #88 activée immédiatement sur la prod Next.js** (dates ajustées au `2026-12-02` → `2026-12-20`) ; puis, si Nuxt bascule en décembre, simple création d'un message programmé `kind: 'event'` dans `/atelier/messages` pointant vers la même URL.
- **Mécanique de jeu** :
  - On capitalise sur le moteur « 100 % de gagnants » déjà codé et blindé RGPD/anti-fraude :
    - Participation gratuite sans obligation d'achat + double opt-in e-mail + choix du village + case newsletter facultative décochée.
    - Lots par village (sans alcool) : `1 × 3 pizzas`, `1 × 1 pizza`, `1 tampon fidélité` pour tous les autres (ou ajustement à valider avec Jérémy).
    - Remise des lots via `/gain/[code]` (horloge anti-capture) + vérification caisse `/admin/jeux/verifier`.
- **Mécanique Avis Google (100 % conforme Google, sans aucune incitation)** :
  1. **Support physique camion / boîtes à pizza (flyer A6 ou sticker double-bloc)** :
     - **Face / Bloc 1 — Le Grand Jeu de Noël** : *« 100 % gagnant, gratuit et sans obligation d'achat »* → QR code `https://jeu.sestini-pizza.fr/jeu/noel-2026?source=camion` (ou `?source=boite`).
     - **Face / Bloc 2 — Avis Google (visuellement séparé, sans aucun lien avec le jeu)** : *« Vous vous êtes régalé ? Un petit avis aide énormément le camion »* → QR code direct déjà prêt (`https://g.page/r/CStzPiF6WEp3EAE/review`).
  2. **Post-confirmation & post-gain dans `carnet-clients` (+15–20 lignes de JSX)** :
     - Sur `/confirmer/[token]` (**une fois la participation déjà validée**) et sur `/gain/[code]` (**une fois le lot déjà attribué**), ainsi qu'en PS discret de l'e-mail de gain, ajouter un bloc bien séparé :
       > *« Votre participation est validée ! (Sans lien avec le jeu et totalement facultatif) : si vous avez déjà goûté nos pizzas, un petit avis sur Google aide beaucoup notre camion artisanal. »* + bouton **« Laisser un avis sur Google »**.
  3. **Au retrait du lot au camion (janvier)** : moment de satisfaction maximale (« peak-end rule ») lorsque le client récupère sa pizza ou son tampon → chevalet QR avis Google visible au comptoir + mot naturel de Jérémy.
- **Avantages** : 95 % du code et du juridique déjà faits ; lançable en **1 à 2 jours** pour le 2 décembre ; zéro risque Google / CNIL / Loi Évin ; 100 % découplé de la bascule Nuxt ; réutilisable en 2027.
- **Limites** : nécessite de finaliser la mise en prod de `carnet-clients` (Neon + Brevo DNS + Netlify) et de former Jérémy 5 min à `/admin/jeux/verifier`.

---

### Option B : Sprint bascule Nuxt + Jeu léger natif dans `2026-sestini-nuxt-with-admin`

- **Où ça vit** : uniquement dans le repo Nuxt (impose de merger `feat/design-prod` → `preprod` → `main` et de basculer `sestini-pizza.fr` avant ouverture du jeu).
- **Mécanique** :
  - Créer une page `/jeu-noel` + `/reglement-jeu-noel`, utiliser `WelcomeModal.vue` (via `/atelier/messages`) pour la mise en avant et Resend (déjà configuré sur `admin.sestini-pizza.fr`).
  - **Attention CNIL** : il faudrait ajouter une table `contest_entries` dédiée (ou des champs `contest_slug`, `newsletter_opt_in`, `confirmed_at`) pour ne **pas** inscrire de force les participants dans `newsletter_subscribers`.
  - Tirage manuel via export CSV depuis `/atelier/abonnes` (pas de codes gains anti-capture `/gain/[code]` ni d'écran caisse).
  - Même encart avis Google facultatif sur l'écran de confirmation post-inscription + CTA « Laisser un avis » dans `ProdGoogleReviews.vue`.
- **Avantages** : une seule app, une seule base (Turso), un seul fournisseur e-mail (Resend).
- **Inconvénients majeurs** : **risque calendrier élevé** (coupler la bascule complète du site en production + dev concours/double opt-in/RGPD à J-4 de décembre), jette tout le travail déjà codé dans `carnet-clients` (anti-fraude, 100 % gagnant, codes uniques).

---

### Option C : Campagne Avis Google pure au camion (sans jeu concours web) + Collecte e-mail simple

- **Où ça vit** : terrain immédiat (QR code avis Google du vault imprimé en chevalet comptoir + stickers/flyers boîtes à pizza) + ajout d'un bouton organique « Laisser un avis Google » dans la section avis du site (Next aujourd'hui, Nuxt ensuite).
- **Mécanique** :
  - On reporte le jeu concours à **janvier (Épiphanie / reprise)** ou au **printemps** (après la bascule Nuxt sereine).
  - En décembre, on concentre 100 % de l'énergie terrain sur le réflexe avis Google (le kit QR est déjà prêt) et une collecte e-mail simple en pied de site.
- **Avantages** : zéro dev bloquant, zéro logistique de tirage/codes pour Jérémy en plein rush de décembre, 100 % aligné sur l'objectif avis Google, zéro risque juridique.
- **Inconvénients** : beaucoup moins de collecte d'e-mails (pas d'effet « 100 % gagnant » qui motive le scan), et laisse dormir la PR #88 + `carnet-clients`.

---

### Comparatif synthétique des 3 options

| Critère | Option A — `carnet-clients` + Pont Avis (Recommandée) | Option B — Sprint Nuxt natif | Option C — Avis Google pur terrain |
|---|---|---|---|
| **Délai de mise en ligne** | **1–2 jours** (prêt pour le 2 déc.) | 5–10 jours (couplé à la bascule Nuxt) | **Immédiat** (impression seule) |
| **Impact Avis Google (conforme)** | **Fort** (3 points de contact dissociés : flyer + post-confirmation + retrait lot) | Moyen à fort (mais retardé) | **Fort** au camion, faible sur le web |
| **Impact collecte abonnés e-mail** | **Très fort** (« 100 % gagnant » + opt-in propre) | Fort (si prêt à temps) | Faible |
| **Conformité Google / CNIL / DGCCRF** | **Béton** (RGPD, double opt-in, règlement, anti-fraude déjà codés) | À recoder proprement (séparation CNIL) | **Béton** (pas de jeu) |
| **Dépendance bascule Nuxt** | **Aucune** (fonctionne sur Next puis Nuxt) | **Totale (risque critique)** | Aucune |
| **Charge Jérémy au camion** | Faible (vérifier un code en caisse en janvier) | Moyenne (gestion manuelle des gagnants) | Très faible |

---

## 5. Décisions clés à trancher avec Max (et Jérémy)

1. **Choix de l'option & du canal** :
   - Part-on sur l'**Option A** (`carnet-clients` sur Netlify + PR #88 sur Next prod dès cette semaine, sans attendre la bascule Nuxt), l'**Option B** (forcer la bascule Nuxt d'abord) ou l'**Option C** (avis Google terrain pur en décembre, jeu reporté en janvier) ?
2. **État réel de l'infra `carnet-clients`** :
   - La base **Neon**, le compte **Brevo** (et les DNS SPF/DKIM/DMARC sur `sestini-pizza.fr`), et le site **Netlify** `sestini-jeux-concours` sont-ils déjà configurés en prod, ou reste-t-il ces 3 réglages à faire ? Souhaite-t-on un sous-domaine propre (`jeu.sestini-pizza.fr`) ?
3. **Dates exactes du jeu & validité des lots** :
   - **Ouverture** : mardi 1er ou **mercredi 2 décembre 2026** (premier service du mois) ?
   - **Clôture** : **dimanche 20 décembre 2026 à 23h59** (déjà dans PR #88) ?
   - **Attribution / envoi des gains** : lundi 21 décembre 2026 ?
   - **Validité des gains au camion** : jusqu'au **31 janvier 2027** ou **28 février 2027** (selon les congés de Noël de Jérémy) ?
4. **Validation des lots avec Jérémy (zéro alcool recommandé)** :
   - Confirmer le barème actuel de `carnet-clients` (**par village**, soit ×3) : `1 × 3 pizzas`, `1 × 1 pizza`, `1 tampon fidélité` pour tous les autres ?
   - Coût matière estimé des gros lots : 12 pizzas au total (4 par village) — très maîtrisé. Vérifier que Jérémy valide le tampon fidélité universel et la vérification en caisse sur smartphone (`/admin/jeux/verifier`).
5. **Mentions légales de l'organisateur** :
   - Récupérer auprès de Jérémy les informations exactes pour le règlement (et `mentions-legales.vue`) : **raison sociale complète, forme juridique, n° SIRET (14 chiffres) et adresse du siège social**.
6. **Supports physiques camion / boîtes à pizza** :
   - Imprime-t-on un **flyer A6 recto/verso** (Recto = Grand Jeu de Noël QR code ; Verso = Avis Google QR code dissocié) à glisser sur les boîtes + un **chevalet comptoir** dès mercredi 2 ou vendredi 4 décembre ? (Un petit tirage local rapide 250–500 ex. à Montpellier évite les délais de livraison en ligne).

---

## 6. Feuille de route express (si Option A validée)

- **J0 (dimanche 29 nov.)** : Validation des 6 décisions ci-dessus avec Max & Jérémy (SIRET, lots, dates, DNS).
- **J+1 (lundi 30 nov.)** :
  - Ajouter l'encart **avis Google facultatif et dissocié** sur `/confirmer/[token]`, `/gain/[code]` et dans l'e-mail de gain de `carnet-clients` (PR #2).
  - Merger PR #2, vérifier Neon + Brevo + DNS + domaine `jeu.sestini-pizza.fr`, créer le jeu `noel-2026` avec le règlement complété, tester de bout en bout avec `test-noel`.
  - Mettre à jour les dates dans PR #88 (`sestini-pizza-2023`), renseigner `NEXT_PUBLIC_CARNET_URL`, merger `preprod` → `main`.
- **J+2 (mardi 1er déc.)** : Préparer et imprimer localement les flyers/stickers double-bloc (QR Jeu + QR Avis Google séparé) + chevalet comptoir.
- **J+3 (mercredi 2 déc., 18h)** : **Ouverture officielle** du Grand Jeu de Noël sur le site, les réseaux sociaux et au camion.
- **21 décembre 2026** : Attribution des lots dans `/admin/jeux`, envoi des e-mails gagnants (avec lien `/gain/[code]` et PS avis Google facultatif), et relais sur Instagram/Facebook.
