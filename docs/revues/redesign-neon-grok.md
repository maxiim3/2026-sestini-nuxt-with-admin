**Verdict : À CORRIGER.** Le dock du héros peut casser le rendu, et le tracking « inscription » compte des échecs.

**1. Régression — `NeonHero.vue:315`.** `directionsUrl(selectedDay.location)` n’est ni importé ni défini dans le SFC (absent du diff). Dès qu’un jour est ouvert, le lien Itinéraire est évalué au rendu : sans auto-import Nuxt, le dock plante.

**2. Tracking — `NeonEmailClub.vue:161`.** `data-track="newsletter_subscribed"` est sur le bouton : clic, e-mail invalide et erreur API comptent comme une inscription. Les appels exposent `data-track-placement` (`NeonHero.vue:183`, `NeonFeaturedPizza.vue:116`, `NeonOrderAndPwa.vue:95`) alors que `CallBar` garde `data-track-source` : la dimension des appels n’est plus la même.

**3. Accessibilité — onglets.** `NeonHero.vue:231-278` et `NeonQuickMenu.vue:121-147` : `role="tab"` sans `aria-controls`, sans panneau associé (menu), sans flèches clavier. Jours fermés en `text-neon-brume/55` (`NeonHero.vue:247`) : contraste d’environ 3,2:1, sous AA, libellés à 10px (`:252`).

**4. Perf — `NeonHero.vue:107-119`.** Image LCP en 1600px, sans `srcset` ni `sizes`, plus `blur-3xl` et `backdrop-blur` (`:131`, `:207`). `NeonQuickMenu.vue:162-168` charge jusqu’à six images 1600px.

**5. Contenu / i18n — `NeonQuickMenu.vue:54-80` et `:164`.** Sans `imageUrl`, une photo générique (chorizo, etc.) porte l’alt du vrai nom. `NeonCraftAndReviews.vue:111` : `aria-label="5 / 5"` en dur, non traduit, alors que la note affichée est 4,9. L’alt (`:61`) répète la figcaption (`:69`).

**Points forts.** Clés `neon.*` alignées en fr, en, es et it ; un seul `h1` ; `i18n-t` pour le téléphone ; honeypot, validation, `aria-live` ; `fetchpriority`, dimensions, `loading="lazy"`, `motion-reduce` ; `focus-visible` et `rel="noopener"` ; `ClientOnly` sur le statut et la PWA ; CTA en colonne puis en ligne.
