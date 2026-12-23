# Fichiers à installer pour l'agent

Deux fichiers préparés ici car l'agent qui les a écrits n'avait pas le droit de modifier leur emplacement final :

| Fichier | Destination |
|---|---|
| `mcp.json` | `.mcp.json` (racine du dépôt) |
| `sestini-atelier.SKILL.md` | `.claude/skills/sestini-atelier/SKILL.md` (le dossier garde son nom, ADR-0001 § 6) |

```bash
cp docs/agent/mcp.json .mcp.json
cp docs/agent/sestini-atelier.SKILL.md .claude/skills/sestini-atelier/SKILL.md
```

Une fois copiés, ce dossier peut être supprimé (et le lien de `docs/MCP.md` pointé vers `.mcp.json`).
