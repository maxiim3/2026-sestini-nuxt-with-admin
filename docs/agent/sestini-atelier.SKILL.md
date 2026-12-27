---
name: sestini-atelier
description: Mettre à jour le contenu du site Mich Pizza, ex-Sestini Pizza (carte, pizza du moment, horaires, lieux, fermetures, messages du bandeau, réglages) via le serveur MCP du site, et analyser l'audience. À utiliser dès que la demande porte sur le contenu du site plutôt que sur son code.
---

# Piloter le site Mich Pizza

Le contenu du site **n'est pas dans le code** : il vit en base et se modifie via le serveur MCP
`mich-pizza` (outils ci-dessous) ou l'atelier (`/atelier`). Ne modifie jamais de fichiers du dépôt pour
changer la carte, les horaires ou un message.

## Connexion

Si `.mcp.json` est présent, il suffit de définir `MICH_MCP_TOKEN`. Sinon, un administrateur crée un
jeton dans l'atelier, page **IA & MCP**, puis :

```bash
export MICH_MCP_TOKEN="mich_…"   # jamais dans le dépôt
claude mcp add --transport http mich-pizza https://www.mich-pizza.fr/mcp \
  --header "Authorization: Bearer $MICH_MCP_TOKEN"
```

Sans jeton valide, le serveur répond 401 : demande à l'utilisateur d'en créer un.

## Méthode

1. `site_overview` d'abord : ce soir, 14 jours, carte active, pizza du moment, bandeau, brouillons.
2. Lis avant d'écrire : `get_menu`, `get_schedule`, `search_catalog` (archives comprises),
   `list_modal_messages`, `get_settings`, `get_history`.
3. Écris avec l'outil le plus spécifique ; sinon `apply_operations` (transaction tout-ou-rien).
4. Montre l'avant/après avec `preview_operations` (ou le champ `changes` du brouillon créé).
5. **Brouillon par défaut.** Ne passe `publish: true` que si l'utilisateur l'a demandé
   explicitement et que le jeton a la portée `publish`. Sinon, donne le lien de validation
   (`/atelier/brouillons`).
6. **Changement sensible** (contact, mentions légales, marque, allergène retiré, archivage, changement de
   carte, plus de 5 fiches) : il reste un brouillon même avec `publish: true`. Donne le lien de validation,
   ne découpe pas la demande pour passer sous la limite.
7. Termine par un récapitulatif : ce qui change, à partir de quand, et où le vérifier.

## Recettes

| Demande | Outils |
|---|---|
| Nouvelle pizza du moment | `search_catalog` (une ancienne PDM peut servir de modèle) → `set_pizza_du_moment` |
| Fermeture / vacances | `add_schedule_exception` (kind `closed`) **+** `schedule_modal_message` (kind `closure`, même période, priorité 80) |
| Événement dans un autre lieu | `add_schedule_exception` (kind `relocated`, `newLocation` si besoin) + message `event` |
| Nouvelle carte de saison | `get_menu` → `apply_operations` : `create menu` (ref `$carte`) + `setMenuItems` + pizzas (`upsert_pizza`), puis `activateMenu` le jour J |
| Changement de prix | `upsert_pizza { idOrSlug, priceEuros }` : les champs omis sont conservés |
| Coordonnées, marque | `apply_operations` : `setSetting` avec les seuls champs à changer (l'entreprise exploitante est dans `site.contact.company`) |
| Horaires d'été | `get_schedule` → `create season` (dates, priorité 10) + `setScheduleSlots` |
| Annuler une erreur | `site_overview` (`recentChanges`) → `undo_change { changesetId }` ; pour une seule fiche, `restoreRevision` |
| Optimiser le site | `get_analytics` (si `source: "demo"`, les chiffres sont fictifs) |
| Créer un flyer / une affiche | voir ci-dessous |

## Règles métier

- Commande **par téléphone ou directement au camion**, retrait et paiement sur place, rien en ligne.
- Un message programmé s'affiche dans un **bandeau** sous l'en-tête ; « En savoir plus » ouvre le texte complet,
  avec son image. Seuls les noms techniques parlent encore de modale (`schedule_modal_message`, `showInModal`).
- Le public ne voit que l'heure d'ouverture (« dès 18h »), pas la fermeture.
- On **archive**, on ne supprime pas : les archives servent de modèles.
- Tout texte visible doit être traduit (`i18n: { en, es, it }`), ton chaleureux et sobre.
- Allergènes : soja, gluten et lait sont communs à toutes les pizzas ; les autres sont déduits des ingrédients (14 allergènes UE) ; ajoute `extraAllergens` si besoin.
  Ne retire jamais un allergène sans demande explicite.
- Prix : `priceEuros` dans les outils dédiés, `priceCents` dans `apply_operations`.

## Créer un flyer / une affiche

1. Le contenu d'abord : le document reprend les données publiées (carte, PDM, exceptions, messages).
   Pour des congés, crée l'exception `closed` (et son message) ; pour un événement, l'exception
   `relocated` ou `extra`. Fais valider le brouillon : un brouillon n'apparaît pas à l'impression.
2. `get_print_document` sans argument liste les modèles et leurs paramètres ; puis appelle-le avec
   `model`, `format` (A5 flyer, A4, A3 affiche), `orientation`, `theme` (`clair` pour imprimer au bureau,
   `sombre` pour une affiche à l'écran ou chez l'imprimeur), `lang` et `params`
   (ex. `{ exception: "<id>" }`, `{ from, to }`, `{ message: "none" }`, `{ title, body }`).
3. Donne l'URL à l'utilisateur (bouton « Imprimer / Enregistrer en PDF »), ou produis le PDF toi-même
   avec un navigateur headless : `emulateMedia({ media: 'print' })`, attendre `[data-print-ready="1"]`,
   puis `page.pdf({ preferCSSPageSize: true, printBackground: true })`. Vérifie qu'il fait une page.

## Sans connexion MCP, ou pour une photo

`pnpm mich --help` appelle le même serveur en ligne de commande, avec le jeton de `MICH_MCP_TOKEN`.
`pnpm mich media add photo.jpg --alt "…"` importe une photo ; place ensuite son `url` dans `imageUrl` avec `apply_operations`.
Code de sortie 3 : la publication demandée est restée en brouillon, préviens l'utilisateur.
