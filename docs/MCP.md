# Serveur MCP de Mich Pizza

Le site expose un serveur [MCP](https://modelcontextprotocol.io) sur `/mcp` (Streamable HTTP)
pour que les propriétaires confient les mises à jour à leur agent IA.

## Sécurité

- Accès par **jeton personnel** (`Authorization: Bearer mich_…`) créé dans l'atelier
  (`/atelier/ia`) par un utilisateur autorisé. Les anciens jetons `sestini_…` restent acceptés. Jetons stockés hachés (SHA-256), révocables,
  avec expiration.
- Portées : `read` (lecture), `write` (brouillons), `publish` (publication directe, propriétaires uniquement).
- **Brouillon par défaut** : une écriture crée un changeset à valider dans `/atelier/brouillons`.
  `publish: true` n'est accepté qu'avec la portée `publish`.
- Chaque appel est journalisé (`audit_log`), chaque modification crée une révision restaurable.
- Le middleware `server/middleware/mcp-auth.ts` refuse toute requête sans jeton valide (401).

### Validation humaine

Règle appliquée par le moteur d'écriture (`server/services/approval.ts`) à la publication directe comme
à `decide_draft`, d'après les effets réels du changement :

| Un agent `publish` publie seul | Un humain valide toujours dans l'atelier |
|---|---|
| Prix, textes, traductions | Contact, mentions légales, marque |
| Fermeture, horaires, lieu ponctuel | Allergène affiché qui disparaît |
| Pizza du moment (l'ancienne est archivée) | Archivage, suppression, pizza retirée de la carte en ligne, jour retiré de la semaine |
| Annuler ce qu'un agent avait ajouté | Changement de carte en ligne |
| | Plus de 5 fiches d'un coup |

Un changement sensible envoyé avec `publish: true` devient un brouillon ; `needsHuman` dit pourquoi.
Retirer une personne (Réglages, propriétaire) coupe sa session et ses jetons aussitôt.

## Connexion

1. Crée un jeton dans l'atelier, page **IA & MCP**.
2. Range-le hors du dépôt, dans la variable `MICH_MCP_TOKEN` (profil du shell ou trousseau) :
   `export MICH_MCP_TOKEN="$(security find-generic-password -s mich-mcp -w)"` sur macOS.
3. Copie [`docs/agent/mcp.json`](agent/mcp.json) vers `.mcp.json` à la racine. Le fichier ne contient
   aucun secret : Claude Code y remplace `${MICH_MCP_TOKEN}` au lancement. `MICH_MCP_URL` permet de
   viser un autre serveur, par exemple `http://localhost:3000/mcp`.

Sans fichier de projet :

```bash
claude mcp add --transport http mich-pizza https://www.mich-pizza.fr/mcp \
  --header "Authorization: Bearer $MICH_MCP_TOKEN"
```

## Outils

| Outil | Portée | Rôle |
|---|---|---|
| `site_overview` | read | Tout le contexte en un appel : en ligne, marque et contact, derniers changements, brouillons, droits du jeton |
| `get_menu` | read | Carte détaillée ou liste des cartes |
| `search_catalog` | read | Pizzas, ingrédients, boissons, suppléments, desserts (archives comprises) |
| `get_schedule` | read | Lieux, saisons, exceptions, calendrier résolu |
| `list_modal_messages` | read | Messages programmés et leur état |
| `get_history` | read | Révisions (filtres cumulables : entité, id, changement) et brouillons |
| `get_settings` | read | Réglages du site, valeurs par défaut comprises (`phoneE164` est calculé, il ne s'écrit pas) |
| `list_media` | read | Photos importées (url à réutiliser) |
| `export_backup` | read | Sauvegarde JSON complète du contenu |
| `get_analytics` | read | Audience PostHog sur 1 à 90 jours (ou démo) |
| `get_print_document` | read | URL d'un document imprimable (carte, flyer PDM, fermeture, événement, semaine ; A5/A4/A3) |
| `set_pizza_du_moment` | write | Nouvelle PDM (existante ou à créer) |
| `upsert_pizza` | write | Créer une pizza, ou en modifier les seuls champs envoyés ; l'ajouter à une carte |
| `add_schedule_exception` | write | Fermeture, vacances, lieu ponctuel, horaires spéciaux |
| `schedule_modal_message` | write | Message du bandeau programmé (date sans décalage : heure de Paris) |
| `apply_operations` | write | Opérations génériques (transaction) |
| `preview_operations` | read | Avant/après lisible d'opérations ou d'un brouillon, sans rien écrire |
| `undo_change` | write | Annuler un changement publié en entier, s'il n'a pas été modifié depuis |
| `decide_draft` | write / publish | Rejeter / publier un brouillon |

### Règles d'écriture

- **Rien n'est effacé en silence** : un champ omis est conservé (`upsert_pizza`, `update`, `setSetting`).
  Une liste ou un `i18n` fourni à `apply_operations` remplace l'ancien en entier.
- **Un champ inconnu est une erreur**, tout comme une pizza introuvable, un réglage invalide (téléphone,
  e-mail, lien, SIRET) ou une période qui finit avant de commencer.
- Un brouillon est **répété en entier avant d'être enregistré** : s'il est accepté, il était publiable.
- Un brouillon **périmé** (une fiche qu'il touche a changé depuis) est refusé à la publication, pour ne
  pas écraser une modification plus récente.
- Prix : `priceEuros` dans les outils dédiés, `priceCents` dans `apply_operations`.

Le skill [`.claude/skills/sestini-atelier`](../.claude/skills/sestini-atelier/SKILL.md) décrit les
recettes courantes pour un agent Claude Code.

## Photos

`POST /api/agent/media` (multipart, champ `file` ; `alt` et `tags` facultatifs) importe une photo avec
le même jeton, portée `write`. Mêmes contrôles que l'atelier : JPEG, PNG, WebP ou AVIF, 8 Mo maximum.
L'import est journalisé (`upload_media`) et ne change rien au site : pour afficher la photo, placez son
`url` dans `imageUrl` avec `apply_operations`.

## Ligne de commande

`pnpm mich` appelle ce même serveur, avec les mêmes droits et les mêmes règles. Le jeton vient
uniquement de `MICH_MCP_TOKEN`, jamais d'un argument, et n'est jamais affiché. `MICH_MCP_URL` vise un
autre serveur (`https://`, ou `http://localhost`).

| Commande | Effet |
|---|---|
| `status` | En ligne ce soir, brouillons, derniers changements, droits du jeton |
| `tools` | Outils disponibles |
| `call <outil> [json]` | Appeler un outil |
| `preview <json>` | Avant/après d'une liste d'opérations, sans rien écrire |
| `drafts [list]`, `drafts show <id>` | Brouillons en attente, avant/après de l'un d'eux |
| `drafts publish <id>`, `drafts discard <id>` | Publier ou rejeter |
| `undo <id> [--publish]` | Annuler un changement publié (brouillon par défaut) |
| `media add <fichier> [--alt texte] [--tags a,b]` | Importer une photo |
| `backup [fichier]` | Sauvegarde JSON, sans jamais écraser un fichier |

`<json>` accepte le texte, `@fichier.json` ou `-` (entrée standard). `--json` rend la réponse et les
erreurs en JSON (préférer `pnpm --silent mich … --json` ou `node scripts/mich.mjs … --json` dans un script).

| Code de sortie | Sens |
|---|---|
| 0 | Réussi |
| 1 | Échec (serveur, jeton, règle refusée) |
| 2 | Commande mal écrite ou variable manquante |
| 3 | Publication demandée, mais restée en brouillon : un humain doit valider |

```bash
pnpm mich status
pnpm mich call upsert_pizza '{"idOrSlug":"la-margherita","priceEuros":12}'
pnpm mich drafts show <id>
```

## Impression (PDF)

Les documents imprimables sont des pages `/print/<modele>` (`carte`, `pizza-du-moment`, `fermeture`,
`evenement`, `semaine`) au format exact (`@page`, A5 / A4 / A3, portrait ou paysage), alimentées par
`/api/print/<modele>` (lecture seule, données publiques). Paramètres communs : `format`, `orientation`,
`theme` (`clair` par défaut, économe en encre ; `sombre` pour l'affichage), `lang` (`fr`, `en`, `es`, `it`).

L'outil `get_print_document` renvoie l'URL ; il ne génère pas de PDF côté serveur (pas de Chromium
embarqué). Pour obtenir le fichier :

- un humain ouvre l'URL (ou l'atelier, page **Impression**) et clique « Imprimer / Enregistrer en PDF »,
  marges « Aucune », arrière-plans cochés ;
- un agent ouvre l'URL dans un navigateur headless, attend `[data-print-ready="1"]` (polices chargées,
  ajustement terminé) puis appelle `page.pdf({ preferCSSPageSize: true, printBackground: true })`.

