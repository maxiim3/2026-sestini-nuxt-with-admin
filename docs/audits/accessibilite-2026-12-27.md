# Audit d'accessibilité WCAG 2.2 AA : Mich Pizza (issue #41)

> **État au moment de l'audit ; correctifs appliqués ensuite sur la branche `autonomie/2026-12-27` :**
>
> - **Corrigé** : n° 1, 2, 3, 5, 6, 7, 9, 10, 11, 15, 18, 19, 20, 21. Des tests clavier, noms et débordement sont dans `test/e2e/accessibility.spec.ts` (sans axe).
> - **Partiel** : n° 12 (focus conservé ; retrait d'une pizza toujours sans confirmation), n° 17 (contour de focus rétabli ; bord du champ inchangé).
> - **Ouvert** : n° 4, 8, 13 (libellés des boutons sans traduction), 14, 16.

- **Date** : 27 décembre 2026
- **Code audité** : `autonomie/2026-12-27`, commit `f5c9067`
- **Environnement** : build de production d'une copie du commit, servi en local avec une base neuve ; Google Chrome sans interface
- **Outils** : axe-core (WCAG A/AA et bonnes pratiques), Lighthouse, Playwright pour le clavier, le zoom et les contrastes sur image

## En bref

- **Bloquant : 0. Élevé : 5. Moyen : 10. Mineur : 6.**
- **Site public** : bonne base. Lighthouse Accessibilité : **100/100** sur les 6 pages mesurées (objectif du CDC : 95).
- Ce score ne voit pas les vrais défauts publics : focus clavier presque invisible sur fond crème, messages de formulaire non annoncés, éléments cachés sous les barres fixes.
- **Atelier** : c'est là qu'il reste le plus à faire (contrastes, commandes sans nom, horaires coupés sur téléphone).
- À corriger d'abord : n° 1 à 5, puis 6, 7 et 11 (une à deux lignes chacun).

## Tableau récapitulatif

Taille : S = moins d'une demi-journée, M = environ une journée, L = plusieurs jours.

| N° | Impact | Où | Problème | Critère | Taille |
|---|---|---|---|---|---|
| 1 | Élevé | Public, sections crème | Contour de focus à 1,72:1 | 1.4.11, 2.4.7 | S |
| 2 | Élevé | Atelier, horaires (téléphone) | Heure de fermeture coupée, inaccessible au défilement | 1.4.10 | S |
| 3 | Élevé | Atelier, 5 écrans | Interrupteurs, listes et boutons sans nom | 4.1.2 | S |
| 4 | Élevé | Atelier, presque tous les écrans | Textes entre 1,78:1 et 2,83:1 | 1.4.3 | M |
| 5 | Élevé | Accueil et connexion | Erreurs et confirmations non annoncées | 4.1.3, 3.3.1 | S |
| 6 | Moyen | `/la-carte` | Bandeau d'annonce caché sous les filtres, mais atteignable au clavier | 2.4.11 | S |
| 7 | Moyen | Public, mobile | La barre d'appel recouvre l'élément qui a le focus | 2.4.11 | S |
| 8 | Moyen | Atelier, réglages | Erreur non reliée au champ | 3.3.1, 4.1.3 | M |
| 9 | Moyen | Atelier | Contour de focus de 1,27:1 à 1,71:1 | 1.4.11 | S |
| 10 | Moyen | En-tête, pied de page, annonce | Liens de 15 à 20 px de haut, trop rapprochés | 2.5.8 | S |
| 11 | Moyen | Atelier, carte (téléphone) | Défilement horizontal de toute la page | 1.4.10 | S |
| 12 | Moyen | Atelier, carte et connexion | Focus perdu après l'action | 2.4.3 | S |
| 13 | Moyen | Annonce en EN | Boutons restés en français | 3.1.2 | M |
| 14 | Moyen | Pied de page | Changer la valeur de la langue change de page sans prévenir | 3.2.2 | S |
| 15 | Moyen | Atelier | Ni zone `main` ni lien d'évitement | 1.3.1, 2.4.1 | S |
| 16 | Mineur | Connexion | Aide à 3,91:1, erreur de lien à 4,45:1 | 1.4.3 | S |
| 17 | Mineur | Accueil, newsletter | Bord du champ à 2,11:1 | 1.4.11 | S |
| 18 | Mineur | Tout le site | Changement de page non annoncé | Bonne pratique | S |
| 19 | Mineur | Fenêtre d'annonce | Texte alternatif identique au titre | 1.1.1 | S |
| 20 | Mineur | Pied de page | « Design and Development » lu avec l'accent français | 3.1.2 | S |
| 21 | Mineur | Atelier, carte | 15 boutons « Modifier » identiques | 2.4.6 | S |

## Élevé

### 1. Focus clavier presque invisible sur fond crème

- **Pages** : accueil (« Où nous trouver », newsletter), `/nous-trouver`, `/la-carte`, `/faq`, pages ville, fenêtre d'annonce.
- **Preuve** : contour `#e5b964` sur `#fcf7ee` = **1,72:1** (3:1 demandé). Sur fond noir il est à 10,41:1, donc correct.
- **Code** : [main.css:130](../../app/assets/css/main.css#L130)
- **Correctif** : ajouter après la règle `.bg-prod-primary :focus-visible { outline-color: var(--color-prod-secondary); }`, soit 7,80:1. Faire de même dans la fenêtre d'annonce ([WelcomeModal.vue:247](../../app/components/site/WelcomeModal.vue#L247)), dont la classe de fond est différente. La couleur a été vérifiée par injection sur `/nous-trouver`.
- **Taille** : S

### 2. Horaires de l'atelier coupés sur téléphone

- **Page** : `/atelier/horaires`, semaine type.
- **Preuve** : contenu de 473 px dans un bloc de 254 px (écran de 320), 294 px (360) et 324 px (390), en `overflow-hidden`. Le champ « Fermeture » est tronqué et rien ne permet de le faire défiler.
- **Code** : [ScheduleWeekGrid.vue:40](../../app/components/admin/ScheduleWeekGrid.vue#L40)
- **Correctif** : ajouter `grid-cols-1` à la grille. Testé par injection à 390 px : plus aucun débordement.
- **Taille** : S

### 3. Commandes de l'atelier sans nom

Un lecteur d'écran annonce seulement « interrupteur, activé » ou « bouton ».

| Écran | Élément | Code | Nom à donner |
|---|---|---|---|
| Réglages | 3 interrupteurs « Modules visibles » | [reglages.vue:297](../../app/pages/atelier/reglages.vue#L297) | `:aria-label="f.label"` |
| Horaires | 5 listes de lieu | [ScheduleWeekGrid.vue:56](../../app/components/admin/ScheduleWeekGrid.vue#L56) | « Lieu du mardi », etc. |
| Carte | Choix de la carte | [carte.vue:150](../../app/pages/atelier/carte.vue#L150) | « Carte affichée » |
| Ingrédients | Filtre par type | [ingredients.vue:165](../../app/pages/atelier/ingredients.vue#L165) | « Filtrer par type » |
| IA et MCP | Boutons copier | [ia.vue:136](../../app/pages/atelier/ia.vue#L136), [153](../../app/pages/atelier/ia.vue#L153), [165](../../app/pages/atelier/ia.vue#L165) | « Copier le jeton », « Copier la commande », « Copier la configuration » |

- **À compléter en même temps** : les champs « Ouverture » et « Fermeture » portent le même nom chaque jour ; y ajouter le jour ([ScheduleWeekGrid.vue:70](../../app/components/admin/ScheduleWeekGrid.vue#L70)). La recherche d'ingrédients n'a qu'un texte indicatif comme nom.
- **Preuve** : axe `button-name`, niveau critique. Le premier bouton copier (jeton créé) a été vu dans le code, pas à l'écran.
- **Taille** : S

### 4. Contrastes insuffisants dans l'atelier

| Élément | Couleurs | Mesure | Demandé |
|---|---|---|---|
| Boutons principaux, onglet actif | blanc sur `#d08b1f` | 2,83:1 | 4,5:1 |
| « Nouvelle pizza » | `#d08b1f` sur `#faf3e9` | 2,57:1 | 4,5:1 |
| Badges verts (« En ligne », « végé ») | `#00c950` sur `#e6faee` | 2,03:1 | 4,5:1 |
| Badges jaunes (allergènes) | `#f0b100` sur `#fef7e6` | 1,78:1 | 4,5:1 |
| Textes `text-stone-400` (« Fermé », allergènes) | `#a6a09b` sur blanc | 2,58:1 | 4,5:1 |
| Onglets inactifs | `#79716b` sur `#f5f5f4` | 4,38:1 | 4,5:1 |

- **Code** : [app.config.ts:4](../../app/app.config.ts#L4) pour la couleur principale ; `text-stone-400` dans [carte.vue:248](../../app/pages/atelier/carte.vue#L248), [ingredients.vue:259](../../app/pages/atelier/ingredients.vue#L259), [vue-ensemble.vue:174](../../app/pages/atelier/vue-ensemble.vue#L174), [SchedulePreview.vue:28](../../app/components/admin/SchedulePreview.vue#L28), [ScheduleWeekGrid.vue:51](../../app/components/admin/ScheduleWeekGrid.vue#L51), [horaires.vue:584](../../app/pages/atelier/horaires.vue#L584).
- **Correctif** :
  - dans `main.css`, `--ui-primary: var(--color-braise-700)` (6,51:1 avec le blanc ; `braise-600` ne suffit pas, 4,23:1) ;
  - `--ui-success` et `--ui-warning` sur leur teinte 800 ;
  - remplacer `text-stone-400` par `text-stone-600` pour les textes ;
  - foncer les onglets inactifs.
- **Test** : ces trois premiers réglages, injectés sur 5 écrans, suppriment toutes les alertes axe, sauf les onglets inactifs.
- **Attention** : la couleur des boutons change visiblement (ocre plus brun).
- **Taille** : M, avec la relecture visuelle

### 5. Messages de formulaire non annoncés

- **Pages** : newsletter de l'accueil et `/atelier/connexion`.
- **Preuve** : après envoi, le texte apparaît sans `role` ni `aria-live`, et le champ n'a ni `aria-invalid` ni `aria-describedby`. À la connexion, une adresse comme `x@y` affiche « Validation Error », en anglais.
- **Code** : [ProdFinalCta.vue:125](../../app/components/home/ProdFinalCta.vue#L125), [connexion.vue:60](../../app/pages/atelier/connexion.vue#L60), [connexion.vue:83](../../app/pages/atelier/connexion.vue#L83), [connexion.vue:101](../../app/pages/atelier/connexion.vue#L101)
- **Correctif** : `role="alert"` sur les erreurs, `role="status"` sur un conteneur toujours présent pour les réussites ; relier l'erreur au champ ; remplacer « Validation Error » par « Adresse e-mail invalide ».
- **Taille** : S

## Moyen

### 6. Bandeau d'annonce caché sous les filtres

- **Page** : `/la-carte`, après défilement.
- **Preuve** : le bandeau et la barre de filtres partagent `z-30` ; la barre, placée plus loin dans la page, passe devant. « En savoir plus » et « Fermer le bandeau » reçoivent le focus sans être visibles.
- **Code** : [la-carte.vue:131](../../app/pages/la-carte.vue#L131), [WelcomeModal.vue:199](../../app/components/site/WelcomeModal.vue#L199)
- **Correctif** : masquer le bandeau (`v-show`) quand les filtres sont collés, ou le placer dans le flux de cette page. Augmenter seulement le `z-index` cacherait les filtres.
- **Taille** : S

### 7. La barre d'appel mobile recouvre le focus

- **Page** : toutes les pages avec le gabarit public, à 390 px.
- **Preuve** : en tabulant, le choix de la langue reçoit le focus entièrement sous la barre ; les cartes de jours de l'accueil en grande partie.
- **Code** : [CallBar.vue:27](../../app/components/site/CallBar.vue#L27), [main.css:125](../../app/assets/css/main.css#L125)
- **Correctif** : `scroll-padding-bottom: 6rem` sur `html` sous 768 px. Testé par injection : le choix de la langue redevient visible.
- **Taille** : S

### 8. Réglages : erreur loin du champ

- **Preuve** : avec le téléphone « 07 88 », le message s'affiche en bas du formulaire et « Publier » se désactive. Le champ garde `aria-invalid="false"`, sans description. Une seule erreur est montrée à la fois.
- **Code** : [reglages.vue:178](../../app/pages/atelier/reglages.vue#L178), [reglages.vue:306](../../app/pages/atelier/reglages.vue#L306)
- **Correctif** : passer l'erreur à `UFormField` (`:error`), qui la relie au champ, et mettre `role="status"` sur le résumé.
- **Taille** : M

### 9. Focus peu visible dans l'atelier

- **Preuve** : contour Nuxt UI à 25 % d'opacité : 1,27:1 (menu, boutons principaux) et 1,71:1 (boutons neutres). Les champs ont en plus un bord ocre à 2,83:1.
- **Code** : thème par défaut de Nuxt UI, à surcharger dans [main.css:130](../../app/assets/css/main.css#L130)
- **Correctif** : contour plein `braise-700` pour l'atelier, dans une règle prioritaire sur les classes utilitaires. Vérifier aussi les fenêtres, affichées hors du gabarit.
- **Taille** : S

### 10. Cibles tactiles trop petites

- **Preuve** : axe `target-size` sur toutes les pages publiques sauf la 404. Téléphone de l'en-tête : 90 × 16 px, collé aux icônes. Liens du pied de page : 15 à 20 px de haut. Même défaut pour le téléphone de la fenêtre d'annonce.
- **Code** : [SocialLinks.vue:66](../../app/components/site/SocialLinks.vue#L66), [SiteFooter.vue:80](../../app/components/site/SiteFooter.vue#L80), [98](../../app/components/site/SiteFooter.vue#L98), [114](../../app/components/site/SiteFooter.vue#L114)
- **Correctif** : `inline-flex min-h-6 items-center` sur ces liens (24 px).
- **Taille** : S

### 11. Carte de l'atelier plus large que l'écran

- **Preuve** : contenu de 443 px sur des écrans de 320, 360 et 390 px. « Nouvelle pizza » sort de l'écran. À 320 px, le titre « La carte » est réduit à « La ».
- **Code** : [carte.vue:176](../../app/pages/atelier/carte.vue#L176)
- **Correctif** : `flex-wrap gap-2` sur l'en-tête de section et sur son groupe de boutons ; libellé court pour « Préparer une nouvelle carte » sur mobile.
- **Taille** : S

### 12. Focus perdu après une action

- **Preuve** : après « Retirer de la carte », le focus revient au début de la page ; la pizza est retirée sans confirmation. Après l'envoi du lien de connexion, le formulaire disparaît avec le focus.
- **Code** : [carte.vue:87](../../app/pages/atelier/carte.vue#L87), [connexion.vue:101](../../app/pages/atelier/connexion.vue#L101)
- **Correctif** : placer le focus sur la ligne suivante ou le titre de section, et sur « Vérifiez votre boîte mail ». Utiliser `AdminConfirm` avant le retrait.
- **Taille** : S

### 13. Boutons de l'annonce en français sur la page anglaise

- **Preuve** : sur `/en`, titre et texte en anglais, mais boutons « Voir la carte » et « Nous trouver ».
- **Code** : [WelcomeModal.vue:402](../../app/components/site/WelcomeModal.vue#L402) ; les libellés n'ont pas de traduction en base.
- **Correctif** : ajouter la traduction des boutons (schéma, atelier, affichage). En attendant, `lang="fr"` sur le libellé hors français.
- **Taille** : M

### 14. Choix de la langue

- **Preuve** : la page change dès l'événement `change`. Avec un clavier sous Windows, une flèche peut suffire. **Déduit du code, non reproduit sous Windows.**
- **Code** : [SiteFooter.vue:173](../../app/components/site/SiteFooter.vue#L173)
- **Correctif** : quatre liens avec `lang` et `hreflang`, ou un bouton « Valider ».
- **Taille** : S

### 15. Structure de l'atelier

- **Preuve** : aucune zone `main` (connexion comprise), aucun lien d'évitement. Il faut 18 tabulations avant de quitter le menu latéral. Les titres offrent déjà un autre moyen de navigation, ce qui limite la gravité.
- **Code** : [admin.vue:107](../../app/layouts/admin.vue#L107), [connexion.vue:43](../../app/pages/atelier/connexion.vue#L43)
- **Correctif** : entourer `<slot />` de `<main id="contenu" class="contents">` et ajouter le lien d'évitement ; `main` à la connexion.
- **Taille** : S

## Mineur

- **16. Connexion** : aide en `farine-200/45` à 3,91:1 → `/60` (5,98:1). Erreur de lien à 4,45:1 → rouge un peu plus clair. [connexion.vue:96](../../app/pages/atelier/connexion.vue#L96), [connexion.vue:62](../../app/pages/atelier/connexion.vue#L62). **S**
- **17. Newsletter** : bord du champ à 2,11:1, et contour de focus supprimé au profit d'un simple changement de bord. Foncer le bord, retirer `focus:outline-none`. [ProdFinalCta.vue:114](../../app/components/home/ProdFinalCta.vue#L114). **S**
- **18. Navigation** : aucun `NuxtRouteAnnouncer`, donc un changement de page interne n'est pas annoncé. L'ajouter dans [app.vue:1](../../app/app.vue#L1). **S**
- **19. Image d'annonce** : `alt` identique au titre, lu deux fois. Mettre `alt=""` ou un vrai champ de description. [WelcomeModal.vue:379](../../app/components/site/WelcomeModal.vue#L379). **S**
- **20. Pied de page** : traduire « Design and Development » ou ajouter `lang="en"`. [SiteFooter.vue:139](../../app/components/site/SiteFooter.vue#L139). **S**
- **21. Boutons répétés** : « Modifier » et « Retirer de la carte » sans le nom de la pizza ; l'ajouter dans `aria-label`. [carte.vue:266](../../app/pages/atelier/carte.vue#L266). **S**

## Ce qui est conforme

- **Fenêtre d'annonce** : focus placé sur « Fermer », piège au clavier correct, Échap ferme, focus rendu au bouton d'origine, arrière-plan inactif.
- **Animation d'intro** : « Passer » disponible, Échap fonctionne, aucune animation infinie. Avec `prefers-reduced-motion`, l'état final s'affiche directement.
- **Photo de l'accueil** : titre au moins à 12,99:1, texte à 8,13:1, bouton « Appeler » à 5,57:1.
- **Zoom et 320 px** : aucun débordement sur les 10 pages publiques testées, y compris avec l'espacement de texte WCAG 1.4.12.
- **Lien d'évitement** public, ordre de tabulation, un seul `h1`, langue de page, questions de la FAQ au clavier.
- **Éditeurs de l'atelier** : champs étiquetés, focus piégé puis rendu (vérifié sur les pizzas), notifications annoncées.
- **Mode sombre du système** : sans effet, l'atelier reste clair comme prévu.

## Non vérifié

- **Lecteurs d'écran réels** (VoiceOver, TalkBack) : à faire à la main, l'issue les demande.
- Safari, Firefox, Windows et téléphones réels ; le mobile a été simulé dans Chrome.
- Contenu de la carte OpenStreetMap : le réseau externe était coupé. Elle a bien un titre.
- Avis Google : aucun avis en local. À relire : note portée par un `span` sans rôle, texte tronqué à 4 lignes.
- Fermeture en cours, pizza du moment active, concours, `/savoir-faire`, `/montpellier-et-alentours`, mentions légales, pages d'impression et bouton de partage.
- ES et IT : zoom de l'accueil seulement.
- Atelier : fenêtres d'horaires, d'ingrédients, de médias et import Excel non ouverts.
- Pas de test e2e axe ajouté : l'audit ne modifie pas le code. À prévoir avec les correctifs.

## Ordre conseillé

1. **Lot rapide, public** : n° 1, 5, 6, 7, 10.
2. **Lot rapide, atelier** : n° 2, 3, 9, 11, 12, 15.
3. **Avec validation visuelle** : n° 4.
4. **Ensuite** : n° 8, 13, 14, puis les mineurs et un test axe dans `test/e2e`.
