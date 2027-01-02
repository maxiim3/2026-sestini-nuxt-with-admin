# 01 - Mettre à jour le contenu

Applique une demande de contenu, ou répond à une question d'audience, par le serveur MCP.

## Input

La demande de l'utilisateur, avec ses dates, lieux, prix ou textes.

## Process

1. Appelle `site_overview` pour voir ce soir, les 14 jours, la carte active, la pizza du moment, le bandeau d'annonce et les brouillons.
   - Outils MCP absents ou réponse 401 : suis [connexion.md](../references/connexion.md).
2. Lis les fiches concernées avec `get_menu`, `get_schedule`, `search_catalog` (archives comprises), `list_modal_messages`, `get_settings` ou `get_history`.
3. Choisis les outils de la demande dans [recettes.md](../references/recettes.md).
4. Écris le changement avec l'outil le plus spécifique.
   - Aucun outil dédié : utilise `apply_operations` (transaction tout-ou-rien).
5. Montre l'avant/après avec `preview_operations` ou le champ `changes` du brouillon créé.
   - Résultat différent de la demande : corrige, puis reprends à l'étape 4.
6. Relis chaque brouillon avec `preview_operations`, puis valide-le avec `decide_draft` (`action: "publish"`, `confirmSensitive: true` si sensible) ou `pnpm mich drafts publish <id> --confirm`.
7. Récapitule ce qui change, à partir de quand, et où le vérifier.
8. Si un document imprimé est demandé, lis [02-print-document.md](02-print-document.md) une fois le contenu publié.

## Output

Le changement publié ou en brouillon, avec son récapitulatif.

## Rules

- La commande se fait **par téléphone ou directement au camion**, avec retrait et paiement sur place (ni commande ni paiement en ligne).
- Un message programmé s'affiche dans un **bandeau** sous l'en-tête, **sans image** (l'image d'un message n'apparaît plus dans le bandeau sur le site). Les noms techniques parlent encore de modale : outil `schedule_modal_message`, champ `showInModal`, table `modal_messages`.
- Il n'y a plus de choix de landing dans les réglages ; l'entreprise exploitante se renseigne dans `site.contact.company`.
- Le public ne voit que l'heure d'ouverture (« dès 18h »), pas la fermeture.
- On archive au lieu de supprimer, car les archives servent de modèles.
- Tout texte visible est traduit (`i18n: { en, es, it }`), sur un ton chaleureux et sobre.
- Le **soja, le gluten et le lait** sont communs à toutes les pizzas (pâte) ; les autres allergènes sont déduits des ingrédients (14 allergènes UE), avec `extraAllergens` si besoin.
- Les prix s'écrivent en `priceEuros` dans les outils dédiés et en `priceCents` dans `apply_operations`.
