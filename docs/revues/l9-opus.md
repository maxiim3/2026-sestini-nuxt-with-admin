# Revue croisée L9 — Claude Opus 5.5

**TL;DR**
- Verdict : **GO avec correctifs P0**. Le socle SEO, l'accessibilité et l'ISR sont sains. Les risques sont tous dans le moteur du jeu.
- 3 P0 : tirage non atomique, double opt-in validé par un simple GET, tirage possible avant la clôture.
- Les e-mails de gain (Resend en série, sans renvoi) doivent être corrigés avant le tirage du 21 déc., mais ils ne bloquent pas la PR preprod.

## 1) Top 5 problèmes

| # | Prio | Fichier:ligne | Problème | Correction |
|---|---|---|---|---|
| 1 | P0 | `server/services/contests.ts:535` et `:592` | Tirage non atomique : un double clic ou deux onglets lancent deux tirages. Deux jeux de codes sont générés et envoyés par e-mail, et le dernier écrase le premier : des gagnants reçoivent des codes invalides. | Ouvrir la transaction par `UPDATE contests SET status='drawn', drawn_at=? WHERE id=? AND drawn_at IS NULL RETURNING`. Si rien n'est retourné, renvoyer `alreadyDrawn`. Écrire les codes ensuite. |
| 2 | P0 | `app/pages/confirmer/[token].vue:511` + `server/api/public/contests/confirm/[token].get.ts` | La confirmation se fait par GET, en SSR. Les antivirus de messagerie (Outlook Safe Links, passerelles pro) ouvrent le lien eux-mêmes et confirment à la place de la personne. Le double opt-in ne prouve plus rien, et la case newsletter est cochée en base sans action humaine. | La page affiche un bouton « Confirmer », qui appelle un `POST /confirm` côté client. |
| 3 | P0 | `server/services/contests.ts:531` (`drawAdminContest`) + `app/pages/atelier/jeux.vue:471` | Aucune garde de phase : on peut tirer pendant que le jeu est ouvert. Les inscrits encore en attente qui confirment après le tirage n'ont aucun lot, alors que le jeu est annoncé « 100 % gagnant ». | Côté serveur, refuser le tirage si `getContestPhase !== 'ended'` (409). Côté interface, désactiver le bouton tant que la phase n'est pas `ended`. |
| 4 | P1 (avant le 21/12) | `server/api/admin/contests/[slug]/draw.post.ts:17-31` | Envoi en série dans une seule requête : la limite Resend (2 req/s) et le timeout Vercel feront échouer des envois. Les échecs ne sont jamais renvoyés (`alreadyDrawn` saute l'envoi). De plus, `emailsSent++` compte aussi `delivered:false`, c'est-à-dire l'absence de clé Resend. | Utiliser `resend.batch.send` par paquets de 100, ajouter une colonne `prize_emailed_at` et une route « renvoyer les échecs ». |
| 5 | P1 | `server/services/contests.ts:174` + `participate.post.ts:6-16` | Bombardement d'e-mails : chaque POST sur une adresse non confirmée envoie un nouveau mail et invalide le lien précédent. Le seul frein est une limite en mémoire par instance. | Ne pas renvoyer si le dernier envoi date de moins de 10 min. Plafonner à 3 envois par adresse. Garder l'ancien jeton valide jusqu'à expiration. |

## 2) Angles morts de la bascule

- **Migration 0002 :** elle est appliquée au premier appel de `readyDb()` (`server/utils/db-ready.ts:15`). Si plusieurs fonctions démarrent à froid en même temps, la seconde échoue (« table exists ») et renvoie une 500 ponctuelle. → Sauvegarder Turso (`turso db shell .dump`), puis appliquer 0002 à la main avant le déploiement.
- **Seed :** `ensureDefaultContest` crée `noel-2026` en `active` sur la base de prod. C'est voulu, mais le bandeau s'allumera seul le 2/12 à 00:00, avec jusqu'à 60 s de retard dû à l'ISR.
- **Resend :** si `NUXT_RESEND_API_KEY` manque en prod, `server/utils/mailer.ts:19` écrit dans les logs Vercel les liens de confirmation et les codes en clair, sans aucune erreur. → Vérifier la variable et le domaine expéditeur vérifié sur prod et preprod.
- **Liens dans les e-mails :** ils sont construits avec `getRequestURL().origin`. Depuis preprod, ils pointeront vers le domaine preview. Mieux vaut utiliser `getSiteConfig(event).url`.
- **Avis Google :** le P.-S. dans l'e-mail de confirmation est défendable car bien dissocié. Il est plus prudent de le garder seulement dans l'e-mail de gain et sur `/gain`, au moment où la personne récupère son lot.
- **Points sains :** `/atelier/**` en `ssr:false` avec `no-store`, `/jeu`, `/confirmer` et `/gain` en `no-store` hors ISR, robots et sitemap corrects, export CSV protégé contre l'injection de formules, rachat d'un code (`redeem`) atomique.

## 3) Verdict

**GO avec correctifs P0** : il faut corriger les points 1, 2 et 3 avant d'ouvrir la PR preprod (environ 1 h en tout). Les points 4 et 5 doivent être faits avant le tirage du 21 déc.

FINI
