# Recettes

Quels outils MCP répondent à chaque demande.

| Demande | Outils |
|---|---|
| Nouvelle pizza du moment | `search_catalog` (une ancienne PDM peut servir de modèle) → `set_pizza_du_moment` |
| Fermeture / vacances | `add_schedule_exception` (kind `closed`) + `schedule_modal_message` (kind `closure`, même période, priorité 80 — nom technique inchangé, s'affiche dans le bandeau sans image) |
| Événement dans un autre lieu | `add_schedule_exception` (kind `relocated`, `newLocation` si besoin) + message du bandeau `event` (via `schedule_modal_message`, sans image) |
| Nouvelle carte de saison | `get_menu` → `apply_operations` : `create menu` (ref `$carte`) + `setMenuItems` + pizzas (`upsert_pizza`), puis `activateMenu` le jour J |
| Changement de prix | `upsert_pizza { idOrSlug, priceEuros }` : les champs omis sont conservés |
| Coordonnées, marque | `apply_operations` : `setSetting` avec les seuls champs à changer (l'entreprise exploitante est dans `site.contact.company` ; plus de choix de landing dans les réglages) |
| Horaires d'été | `get_schedule` → `create season` (dates, priorité 10) + `setScheduleSlots` |
| Annuler une erreur | `site_overview` (`recentChanges`) → `undo_change { changesetId }` ; pour une seule fiche, `restoreRevision` |
| Optimiser le site | `get_analytics` (si `source: "demo"`, les chiffres sont fictifs) |
