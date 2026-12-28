# ADR-0002 — Réglages du site typés : lecture tolérante, écriture stricte

- **Statut** : Accepté
- **Date** : 2026-12-27
- **Tickets liés** : `#48`, `#51`

## Contexte

Marque, contact, mentions légales et modules visibles vivent dans la table `settings`, en JSON. Chaque lecteur portait ses propres valeurs par défaut et sa propre mise en forme du téléphone.

## Décision

- `shared/domain/settings.ts` décrit chaque champ une seule fois : valeur par défaut, contrôle, lecture. Les types en découlent.
- **Lecture tolérante** : un champ absent ou inutilisable prend sa valeur par défaut, avec un avertissement dans les journaux. Une mention légale mal formée reste affichée telle quelle : elle n'a pas de valeur par défaut.
- **Écriture stricte** : l'opération `setSetting` valide toujours, en modification partielle comme en remplacement. Atelier, MCP, import et restauration passent tous par elle.
- Une ancienne valeur inchangée ne bloque pas la modification d'un autre champ.
- Un import ignore, avec un avertissement, un réglage qui n'existe plus ; une valeur invalide est signalée dès l'aperçu.
- Le numéro composable (`phoneE164`) est calculé à la lecture et jamais enregistré.
- Les clés `site.*` de l'API publique et de MCP ne changent pas.
- Pas de Zod dans ce module : le site public le charge.

## Conséquences

- Aucun changement de schéma, aucune migration de données.
- Effacer le téléphone, le nom court ou l'accroche rétablit la valeur par défaut. Effacer l'e-mail le masque.
- Restaurer une ancienne révision dont une valeur ne respecte plus les règles est refusé : il faut corriger cette valeur.
