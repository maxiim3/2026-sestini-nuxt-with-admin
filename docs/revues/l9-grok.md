Je lis le dossier L9, puis j’inspecte en lecture seule les fichiers sécurité, SEO, ISR et concours.

Le dossier fixe le périmètre prod. J’ouvre les neuf fichiers nommés et je cherche les failles qui bloqueraient la bascule.

Les fichiers ciblés montrent déjà des effets de bord sur le double opt-in et le tirage. Je vérifie le schéma, la migration Turso, la session ISR et le consentement.

## 1. Top 5

**1. Le double opt-in part sur un GET (RGPD).** `app/pages/confirmer/[token].vue:30` fait un `useFetch` au chargement. `server/api/public/contests/confirm/[token].get.ts:9` et `server/services/contests.ts:285-295` confirment puis appellent `subscribeEmail` si la case est cochée, sans tester que l’`UPDATE` a modifié une ligne, et sans envoyer le lien de désinscription (lui existe dans `subscribe.post.ts`). Un préfetch Outlook, iMessage ou Slack inscrit ou réactive la personne. **Correctif :** GET en lecture seule, confirmation par POST au clic, `subscribeEmail` seulement si `returning()` n’est pas vide, mail avec URL de désinscription.

**2. Succès affiché alors que l’e-mail ne part pas.** `participate.post.ts:70-83` répond 200 même si l’envoi échoue. `server/utils/mailer.ts:18-22` retourne `{ delivered: false }` sans exception si `NUXT_RESEND_API_KEY` est vide, et écrit le corps (jeton en clair) dans les logs. `draw.post.ts:30-31` compte cet envoi dans `emailsSent`. **Correctif :** si `delivered !== true`, répondre 502 ; ne jamais logger `text` ni l’URL de confirmation.

**3. Tirage non atomique, sans renvoi.** `contests.ts:535-605` lit `drawnAt` hors transaction et met le concours à jour sans `AND drawn_at IS NULL`. Deux clics (`jeux.vue:466`, pas de garde « phase = ended ») écrivent deux séries de codes et envoient deux mails ; seul le dernier code reste en base. Après un échec Resend, `draw.post.ts:15` ne renvoie plus rien. **Correctif :** `UPDATE … WHERE id = ? AND drawn_at IS NULL` dans la transaction ; refuser si `getContestPhase !== 'ended'` ; colonne `winner_email_sent_at` et bouton « renvoyer les échecs ».

**4. Avis Google collé au lot.** `contests.ts:861-878` et `confirmer/[token].vue:122-129` mettent le lien d’avis dans le mail de gain et sur l’écran de confirmation. Le disclaimer ne suffit pas : un avantage (pizza) et une demande d’avis dans le même message exposent la fiche Google. **Correctif :** retirer `GOOGLE_REVIEW_URL` de `buildWinnerEmail`, du mail de confirmation et de `/confirmer`. Demander l’avis dans un envoi séparé, sans code.

**5. Cache qui fige « ce soir » et les pages à jeton.** `nuxt.config.ts:217-219` : Workbox (NetworkFirst, 4 s, 7 jours) inclut `/confirmer`, `/gain` et `/jeu` et ignore `no-store`. `nuxt.config.ts:97-102` : ISR 60 sur `/en/**`, `/es/**`, `/it/**`. Pas de fuite de session admin vue : `/atelier/**` est `ssr: false` (`nuxt.config.ts:67`) et `useUserSession` n’est pas sur les pages ISR. **Correctif :** exclure `/(jeu|confirmer|gain|reglement-jeu)` du precache navigations ; ISR seulement sur les URLs publiques nommées.

## 2. Angles morts

La migration `0002` tourne au premier `readyDb()`. Si le batch casse, tout le site répond 500. SQLite accepte `contest_entries` créé avant `contests`. Avant le trafic : backup Turso, appliquer `0002`, vérifier la ligne `noel-2026`. Les index uniques e-mail / jeton / code sont en place. `seo.ts:126` publie des `openingHoursSpecification` sans `closes` : horaires Google incomplets — mettre `21:00` ou retirer les horaires structurées. Le rate-limit de `participate.post.ts:6-19` est une `Map` par isolate, contournable via `x-forwarded-for` : le quota Resend peut brûler dès le 2 décembre. L’unicité `(contest_id, normalized_email)` peut renvoyer un 500 au lieu de « déjà inscrit ». La modale n’a pas de blocage d’accessibilité (ouverture au clic, focus, Échap, `inert`).

## 3. Verdict

**GO avec correctifs P0.** Ne pas ouvrir la PR vers `preprod` tant que les points 1, 2 et 3 ne sont pas dans la branche. Les points 4 et 5, le rate-limit durable et le backup Turso avant `0002` doivent suivre dans la même PR, avant le 2 décembre.
