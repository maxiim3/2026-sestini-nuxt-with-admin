# ADR-0004 — Pages publiques : cache du CDN vidé à la publication, sans ISR

- **Statut** : Accepté
- **Date** : 2026-12-27
- **Origine** : constat P1-1 de l'audit SEO du 27 décembre 2026

## Contexte

Avec `isr: 60`, Vercel sert une page expirée au premier visiteur, quel que soit son âge, puis la régénère. Des pages sont sorties avec 13 à 14 h de retard : une fermeture ou le changement de jour restait invisible.

## Décision

- Les pages publiques quittent l'ISR. Le serveur envoie `Vercel-CDN-Cache-Control` : 60 s fraîche, puis servie pendant sa mise à jour jusqu'à une heure d'âge.
- Aucune durée ne dépasse minuit à Paris, moins 10 s de marge pour le rendu.
- Chaque publication supprime l'étiquette `site-public` avec `@vercel/functions`, en arrière-plan. Un échec est retenté une fois après 3 s, puis journalisé ; il ne touche pas la publication.
- Si la base échoue ou ne répond pas en 5 s, la page répond 503 en `no-store`. Le CDN sert alors la dernière bonne version du jour, s'il l'a encore.
- Aucune erreur n'est gardée, 404 comprise : une adresse créée plus tard répond aussitôt.
- `auth.loadStrategy: 'none'` : le HTML public ne contient plus la session. Elle y était écrite pour une personne connectée, donc pouvait finir dans le cache commun.

## Écarté

- **ISR et `bypassToken`** : une variable à créer, une requête par page à chaque publication, et une tâche planifiée pour minuit.
- **`s-maxage=60` seul** : toujours à jour, mais presque chaque visite attendrait le rendu (1,8 s mesurée, contre 0,3 s depuis le cache).

## Non évalué

- **ISR avec étiquettes de cache et tâche planifiée à minuit** : cette combinaison n'a pas été comparée. Elle pourrait garder la dernière page pendant une panne ; à étudier avant de revoir cette décision.

## Conséquences

- **Moins résistant aux pannes que l'ISR** : si la base tombe juste après une publication ou minuit, le cache est vide et le visiteur reçoit une 503, là où l'ISR gardait la dernière page.

- La première visite après une publication, après minuit ou après une heure sans visite attend le rendu. Les pages peu visitées sont donc souvent lentes.
- Une annonce programmée ou la fin du service peut apparaître avec une heure de retard au plus.
- Une page en cours de rendu pendant une publication peut garder l'ancien contenu, une heure au plus.
- Le cache est propre à chaque région de Vercel : un peu plus de rendus que l'ISR, sans les rendus séparés de `_payload.json`.
- Sur une instance neuve, l'admin, la connexion et le MCP échouent aussi si la base met plus de 5 s à répondre ; la requête suivante réessaie et aucune écriture n'est coupée.
