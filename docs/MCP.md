# Serveur MCP de Mich Pizza

Le site expose un serveur [MCP](https://modelcontextprotocol.io) sur `/mcp` (Streamable HTTP stateless, Astro 7 + `@modelcontextprotocol/sdk`) pour piloter tout le contenu du site par agent IA ou via `pnpm mich`.

## Sécurité

- Accès par **jeton Bearer unique** (`Authorization: Bearer <MICH_MCP_TOKEN>`) défini côté serveur via la variable d'environnement `MICH_MCP_TOKEN`.
- Vérification en temps constant (condensats SHA-256 + `crypto.timingSafeEqual`) sur **toutes** les méthodes HTTP de `/mcp` et `/api/agent/media`.
- Réponses systématiquement servies avec `Cache-Control: no-store`.
  - Jeton absent ou invalide : `401` + `WWW-Authenticate: Bearer realm="mich-pizza-mcp"`.
  - `MICH_MCP_TOKEN` non configuré côté serveur : `503` (zéro fuite de secret).
- Il n'y a plus ni comptes utilisateurs, ni liens magiques, ni tables `users` / `magic_links` / `api_tokens`, ni interface `/atelier` (ADR-0004).
- Chaque appel est journalisé dans `audit_log` ; chaque modification crée une révision restaurable dans `revisions` (`authorType: 'mcp'`, `authorLabel: 'owner'`).

### Confirmation en deux étapes pour les changements sensibles

Règle appliquée dans le moteur d'écriture (`server/services/approval.ts` et `server/services/operations.ts`) d'après les effets réels du changement :

| Publiable directement avec `publish: true` | Confirmation explicite requise (`confirmSensitive: true`) |
|---|---|
| Prix, textes, traductions | Contact, mentions légales, marque |
| Fermeture, horaires, lieu ponctuel | Allergène affiché qui disparaît |
| Pizza du moment (l'ancienne est archivée) | Archivage, suppression, pizza retirée de la carte en ligne, jour retiré de la semaine |
| Annuler un changement courant | Changement de carte en ligne |
| Message du bandeau | Plus de 5 fiches d'un coup |

Un changement sensible envoyé avec `publish: true` **ne passe jamais en ligne directement** : il reste un brouillon (`status: 'draft'`, `needsConfirmation: [...]`, code de sortie `3` dans `pnpm mich`). Pour le publier :

1. Relire avec `preview_operations({ changesetId })` (ou `pnpm mich drafts show <id>`).
2. Confirmer explicitement avec `decide_draft({ changesetId, action: "publish", confirmSensitive: true })` (ou `pnpm mich drafts publish <id> --confirm`).

## Connexion

1. Rangez le même secret que `MICH_MCP_TOKEN` hors du dépôt (profil shell ou trousseau) :
   `export MICH_MCP_TOKEN="$(security find-generic-password -s mich-mcp -w)"` sur macOS.
2. Copiez [`docs/agent/mcp.json`](agent/mcp.json) vers `.mcp.json` à la racine. `MICH_MCP_URL` permet de viser un autre serveur, par exemple `http://localhost:4321/mcp`.

Sans fichier de projet :

```bash
claude mcp add --transport http mich-pizza https://www.mich-pizza.fr/mcp \
  --header "Authorization: Bearer $MICH_MCP_TOKEN"
```

## Outils (19)

| Outil | Mode | Rôle |
|---|---|---|
| `site_overview` | lecture | Vue d'ensemble : en ligne, marque et contact, derniers changements, brouillons, droits `owner` |
| `get_menu` | lecture | Carte détaillée ou liste des cartes |
| `search_catalog` | lecture | Pizzas, ingrédients, boissons, suppléments, desserts (archives comprises) |
| `get_schedule` | lecture | Lieux, saisons, exceptions, calendrier résolu |
| `list_modal_messages` | lecture | Messages du bandeau et leur état |
| `get_history` | lecture | Révisions (filtres cumulables) et brouillons |
| `get_settings` | lecture | Réglages du site, valeurs par défaut comprises (`phoneE164` calculé) |
| `list_media` | lecture | Photos importées (url à réutiliser) |
| `export_backup` | lecture | Sauvegarde JSON complète du contenu |
| `get_analytics` | lecture | Audience PostHog sur 1 à 90 jours (ou démo) |
| `get_print_document` | lecture | URL d'un document imprimable (A5/A4/A3) |
| `set_pizza_du_moment` | écriture | Nouvelle pizza du moment (existante ou à créer) |
| `upsert_pizza` | écriture | Créer une pizza, ou en modifier les seuls champs envoyés |
| `add_schedule_exception` | écriture | Fermeture, vacances, lieu ponctuel, horaires spéciaux |
| `schedule_modal_message` | écriture | Message du bandeau programmé (heure de Paris) |
| `apply_operations` | écriture | Opérations génériques (transaction) |
| `preview_operations` | lecture | Avant/après lisible d'opérations ou d'un brouillon, `needsConfirmation` |
| `undo_change` | écriture | Annuler un changement publié en entier |
| `decide_draft` | écriture | Rejeter ou publier un brouillon (`confirmSensitive: true` si sensible) |

### Règles d'écriture

- **Rien n'est effacé en silence** : un champ omis est conservé (`upsert_pizza`, `update`, `setSetting`).
- **Un champ inconnu est une erreur** (schémas Zod stricts).
- Un brouillon est **répété en entier avant d'être enregistré**.
- Un brouillon **périmé** (une fiche qu'il touche a changé depuis) est refusé à la publication.
- Prix : `priceEuros` dans les outils dédiés, `priceCents` dans `apply_operations`.

Le skill [`.claude/skills/mich-pizza`](../.claude/skills/mich-pizza/SKILL.md) décrit les recettes courantes.

## Photos

`POST /api/agent/media` (multipart, champ `file` ; `alt`, `tags`, `width`, `height` facultatifs) importe une photo avec le même en-tête `Authorization: Bearer $MICH_MCP_TOKEN`. Contrôles : signature binaire JPEG, PNG, WebP ou AVIF, 8 Mo maximum. L'import est journalisé (`upload_media`) et renvoie son `url` à placer dans `imageUrl` via `apply_operations`.

## Ligne de commande

`pnpm mich` appelle `/mcp` et `/api/agent/media`. Le jeton vient uniquement de `MICH_MCP_TOKEN`, jamais d'un argument, et n'est jamais affiché. `MICH_MCP_URL` vise un autre serveur (`https://`, ou `http://localhost`).

| Commande | Effet |
|---|---|
| `status` | En ligne ce soir, brouillons, derniers changements, accès |
| `tools` | Liste des 19 outils disponibles |
| `call <outil> [json]` | Appeler un outil |
| `preview <json>` | Avant/après d'une liste d'opérations, sans rien écrire |
| `drafts [list]`, `drafts show <id>` | Brouillons en attente, avant/après de l'un d'eux |
| `drafts publish <id> [--confirm]` | Publier (`--confirm` obligatoire si sensible) |
| `drafts discard <id>` | Rejeter un brouillon |
| `undo <id> [--publish]` | Annuler un changement publié (brouillon par défaut) |
| `media add <fichier> [--alt texte] [--tags a,b]` | Importer une photo |
| `backup [fichier]` | Sauvegarde JSON, sans jamais écraser un fichier |

`<json>` accepte le texte, `@fichier.json` ou `-` (entrée standard). `--json` rend la réponse et les erreurs en JSON.

| Code de sortie | Sens |
|---|---|
| 0 | Réussi |
| 1 | Échec (serveur, jeton, confirmation manquante, règle refusée) |
| 2 | Commande mal écrite ou variable manquante |
| 3 | Publication demandée, mais restée en brouillon : confirmation explicite requise |

## Impression (PDF)

Les documents imprimables sont des pages `/print/<modele>` (`carte`, `pizza-du-moment`, `fermeture`, `evenement`, `semaine`) au format exact (`@page`, A5 / A4 / A3), alimentées par `/api/print/<modele>` (`Cache-Control: no-store`). `get_print_document` renvoie l'URL et la marche à suivre headless (`[data-print-ready="1"]`).
