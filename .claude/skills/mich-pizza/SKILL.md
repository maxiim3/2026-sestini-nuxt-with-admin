---
name: mich-pizza
description: Met à jour le contenu du site Mich Pizza (carte, horaires, fermetures, messages du bandeau), crée ses affiches et lit l'audience, sans toucher au code.
---

# Piloter le site Mich Pizza

```mermaid
flowchart LR
  contenu([contenu ou audience]) --> update["actions/01-update-content.md"]
  affiche([flyer ou affiche]) --> print["actions/02-print-document.md"]
  print -->|"donnée non publiée"| stopped((contenu à publier d'abord))
  update -->|"document demandé, contenu publié"| print
  update -->|"changement sensible ou publication non demandée"| draft((brouillon à valider))
  update --> done((contenu à jour))
  print --> ready((document prêt))
```

## Transversal rules

- Le contenu vit en base et se modifie exclusivement par le serveur MCP `mich-pizza` ou `pnpm mich`, jamais par les fichiers du dépôt.
- Tout changement reste un brouillon, sauf si l'utilisateur a demandé explicitement la publication.
- Un changement sensible (contact, mentions légales, marque, allergène retiré, archivage, changement de carte, plus de 5 fiches) reste un brouillon même avec `publish: true` : relisez-le avec `preview_operations` puis confirmez avec `decide_draft({ action: "publish", confirmSensitive: true })` (ou `pnpm mich drafts publish <id> --confirm`).
- Ne découpe jamais une demande pour passer sous la limite des changements sensibles.
- Ne retire jamais un allergène sans demande explicite.
