# Connexion au serveur MCP

Comment joindre le serveur du site, avec ou sans client MCP.

| Situation | Que faire |
|---|---|
| `.mcp.json` présent | Définir `MICH_MCP_TOKEN` |
| `.mcp.json` absent | Définir `MICH_MCP_TOKEN` dans l'environnement du serveur et du client, puis lancer la commande ci-dessous |
| Réponse 401 | Jeton non valide : demander à l'utilisateur d'en créer un |
| Pas de client MCP | `pnpm mich --help` appelle le même serveur en ligne de commande, avec `MICH_MCP_TOKEN` |
| Photo à importer | `pnpm mich media add photo.jpg --alt "…"`, puis placer son `url` dans `imageUrl` avec `apply_operations` (ex. une pizza — le bandeau des messages n'a pas d'image) |
| `pnpm mich` finit avec le code 3 | La publication demandée est restée en brouillon : prévenir l'utilisateur |

```bash
export MICH_MCP_TOKEN="mich_…"   # jamais dans le dépôt
claude mcp add --transport http mich-pizza https://www.mich-pizza.fr/mcp \
  --header "Authorization: Bearer $MICH_MCP_TOKEN"
```
