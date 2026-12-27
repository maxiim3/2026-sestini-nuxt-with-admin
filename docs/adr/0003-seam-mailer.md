# ADR-0003 — E-mails : les services envoient, derrière un seul Mailer

- **Statut** : Accepté
- **Date** : 2026-12-27
- **Tickets liés** : `#48`, `#52`

## Contexte

Quatre e-mails partent du site : lien de connexion, bienvenue de la newsletter, confirmation et gain du Grand Jeu. Les gestionnaires HTTP recevaient les jetons bruts, composaient les liens et envoyaient eux-mêmes. Aucun parcours ne se testait de bout en bout, et les liens du jeu pointaient vers `sestini-pizza.fr`.

## Décision

- `server/utils/mailer.ts` définit `Mailer` et ses deux adapters : Resend, et une boîte en mémoire partagée par le développement et les tests. `useMailer()` choisit selon `NUXT_RESEND_API_KEY`.
- Chaque service reçoit `{ mailer, origin }`, fait tout le parcours et ne rend qu'un résultat : ni jeton, ni liste de gagnants.
- **Liens publics** (`publicMailContext`) : `NUXT_SITE_URL` en production, origine de la requête ailleurs.
- **Exception, le lien de connexion** garde l'origine de la requête. C'est le seul accès à l'atelier : une erreur de `NUXT_SITE_URL` ne doit pas le couper.
- Toute valeur placée dans un e-mail HTML passe par `escapeHtml`.
- `server/utils/public-form.ts` porte la limite par IP et le champ piège des formulaires publics.

## Conséquences

- Une confirmation de jeu qui ne part pas annule la participation : la personne voit une erreur et peut réessayer aussitôt.
- La limite par IP reste en mémoire, donc propre à chaque instance serverless. Une limite globale demanderait une table.
- Un gain non envoyé est compté mais pas mémorisé : le renvoi reste à faire (`#48`, hors périmètre).
