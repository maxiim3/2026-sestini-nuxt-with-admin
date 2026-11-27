# Journal de migration — Next → Nuxt & Refonte Homepage

Démarré le 27 novembre 2026 sur `feat/design-prod`.

## Vérification Junie CLI
- Lecture de `~/.junie/settings.json` : contient uniquement `sessionCount`, `ecoModePerModel`, `subagentsMode`, `shareAnonymousStatistics`. Aucun provider/modèle n'est indiqué dans ce fichier, donc **Junie reste en réserve** (non invoqué tant que le provider n'est pas confirmé hors API Anthropic).
