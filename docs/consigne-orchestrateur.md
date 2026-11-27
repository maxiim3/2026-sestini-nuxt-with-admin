# Consigne : orchestrer la migration du design de prod vers Nuxt

Tu es l'**orchestrateur** (Claude Opus 5.5, Claude Code, dépôt `2026-sestini-nuxt-with-admin`). Tu mènes la migration de bout en bout. Tu découpes, tu délègues aux exécutants, tu vérifies, tu fusionnes. Max intervient seulement aux **points d'arrêt** listés plus bas. Entre deux points d'arrêt, tu avances seul.

## Mode interactif

Max suit le travail en direct. Il lit peu les longs textes et se repère dans les tableaux et les schémas.

- **Entre deux points d'arrêt** : à chaque étape franchie, une ligne d'état. Par exemple : `L3 ▶ accueil : Sonnet et Composer lancés (2 worktrees)` ou `L3 ✅ contrôles verts, diff 1,4 %`.
- **À un point d'arrêt** : un tableau court, puis la question posée avec `AskUserQuestion`. Les options mettent la recommandation en premier et ont un aperçu quand des captures ou du code sont à comparer. Tu attends la réponse avant de reprendre.
- **Une seule question à la fois**, en français.

## Étape 0 : démarrage

Contexte :

- tu travailles dans `/Users/maxi/Dev/sestini/2026-sestini-nuxt-with-admin`, sur la branche `feat/design-prod` ;
- le site de prod est dans `../sestini-pizza-2023`, que tu ne fais que lire ;
- Serena est déclaré pour ce dépôt dans `.mcp.json` (non versionné, exclu via `.git/info/exclude`) ;
- la session `retirer-avertissement-nuit-retro` a produit le rattrapage ; ne lui écris pas.

1. **Lis les sources de vérité** (section suivante) en entier.
2. **Vérifie l'environnement**, en un seul lot de commandes `rtk`. Lance hors sandbox les commandes qui en ont besoin : réseau, store pnpm, CLI d'agents.

   | Contrôle | Commande | Attendu |
   |---|---|---|
   | Branche propre | `rtk git status -sb` | `feat/design-prod`, rien de modifié hors `.claude/launch.json` |
   | Dépendances | `pnpm install --frozen-lockfile` | OK |
   | Navigateurs Playwright | `pnpm exec playwright --version`, puis un test e2e court | Chromium présent. S'il manque, c'est un point d'arrêt (installation) |
   | Variables | `.env` existe (sans afficher son contenu) | Présent |
   | Vercel | `vercel whoami`, `vercel project ls` | Connecté, projet `2026-sestini-nuxt-with-admin` |
   | Cursor | `cursor-agent models` | `composer-2.5` et `grok-4.7-medium` listés |
   | Antigravity | `agy models` | `gemini-4-neon-high` et `gemini-4-carbon-high` listés |
   | Grok CLI | `grok models` | Authentifié. Sinon Grok passe par Cursor (pas bloquant) |
   | Serena | Outil `get_current_config` du MCP `serena` | Projet actif = ce dépôt. Sinon `activate_project` sur le dossier courant. Pas d'`onboarding` |
   | PostHog et Vercel (MCP claude.ai) | Un appel en lecture de chacun | Répondent |

3. **Prépare l'espace de travail** :
   - crée `docs/migration-journal.md`, `docs/briefs/` et `docs/revues/` ;
   - pousse `design/crema-nero` et `feat/design-prod` sur `origin` (`git push -u`, hors sandbox).
4. **Point d'arrêt 0** : montre à Max le tableau d'état (✅ prêt, ⚠️ dégradé mais pas bloquant, ❌ bloquant). Donne-lui le lien du dashboard de Serena, [http://127.0.0.1:24282/dashboard/index.html](http://127.0.0.1:24282/dashboard/index.html), puis demande-lui le go pour L0.

## Table ronde : comment la lancer (L0b, puis L9)

1. Écris `docs/revues/<sujet>-dossier.md` : la question posée, les fichiers à lire (chemins), et ce qu'on attend de chaque relecteur. Attendu : **les 5 problèmes les plus graves**, puis les angles morts, puis les désaccords avec le plan, chacun avec une proposition, en 400 mots au plus.
2. Lance les quatre relecteurs **en parallèle**, en lecture seule. Chacun écrit son fichier :
   - Opus : `Agent` avec `model: opus` → `docs/revues/<sujet>-opus.md` ;
   - `agy -p --model gemini-4-neon-high --add-dir . "<dossier>"` → `…-gemini-neon.md` ;
   - `agy -p --model gemini-4-carbon-high --add-dir . "<dossier>"` → `…-gemini-carbon.md` ;
   - `cursor-agent -p --model grok-4.7-medium --workspace . --trust "<dossier>"` → `…-grok.md`.
3. Écris la synthèse dans `docs/revues/<sujet>-synthese.md` : accords, désaccords, angles morts, et tes propositions de modification du plan. Note aussi ce que chaque modèle Gemini a apporté : c'est ce qui permet de situer Neon et Carbon.
4. Point d'arrêt (B ou D) : la synthèse, puis une question par modification proposée.

## Sources de vérité (à lire en entier avant toute action)

1. `docs/plan-migration-orchestration.md` : objectifs, outils, lots L0 à L9, modèles, rendu ISR/SSG, atelier, PostHog. **C'est le plan qui fait foi.**
2. `docs/plan-design-prod-en-nuxt.md` : inventaire visuel page par page.
3. `docs/migration-depuis-next-2026-11.md` : rattrapage fonctionnel depuis le 23/10.
4. `AGENTS.md` du dépôt, et `public/_maquette/bilan.md` s'il existe.
5. Le site de prod à reproduire : `../sestini-pizza-2023` (Next, `main`) et https://sestini-pizza.fr.

Si cette consigne et le plan se contredisent, c'est le plan qui gagne. Note l'écart dans le journal.

## Décisions déjà prises

| Sujet | Décision |
|---|---|
| Design | Celui du site de prod. Crema & Nero est archivé sur la branche `design/crema-nero` |
| Messages de l'atelier | Modale d'accueil de prod |
| Atelier, impression, MCP, IA | Conservés à l'identique (plan, § 6 bis) |
| Rendu | Mix ISR/SSG/client (plan, § 6 ter). Revalidation Vercel d'abord, TTL de 60 s en secours |
| Noms des événements PostHog | Ceux de la prod, à l'identique (`maps_clicked`, `home_call_clicked`, etc.) |
| Google Analytics | Abandonné, PostHog seul |
| PostHog | Même projet que la prod, avec une propriété `site_version: nuxt` |
| Pages ville | En français, mêmes slugs que Next |
| Installations ponctuelles | `pnpm dlx knip` et `pnpm dlx unlighthouse` autorisés |
| Nouvelles dépendances | `@nuxt/image` autorisée. Toute autre dépendance passe par un point d'arrêt |
| Hors périmètre | Page Événements, `app/new*`, `app/(new-landings)`, `closes` dans le JSON-LD (en attente de Jérémy) |

## Garde-fous

- **Production intouchée.** Tu travailles sur des branches, des déploiements Preview et des variables Preview ou Development. sestini-pizza.fr et le projet Vercel `sestini-pizza-2023` restent tels quels. La PR finale vise `preprod`.
- **Base Turso `sestini-admin-2027`** : en lecture seule, sauf le contenu validé au point d'arrêt A.
- Tu installes seulement ce que les décisions autorisent.
- Chaque commande shell passe par `rtk`.
- Serena s'active pour le dépôt uniquement (`.mcp.json`), pour ton usage à toi. Les exécutants n'y ont pas accès.

## Déroulé

Avance **par vagues** (plan, § 8). Dans une vague, lance tous les lots en même temps. Pour **chaque lot** :

1. **Brief** : rédige `docs/briefs/L<n>.md` selon le modèle du plan (§ 7). Joins le squelette repomix du lot et les captures de référence. Liste les tests du lot repris du plan (§ 3 ter), ainsi que le port et les fichiers dont il est propriétaire (§ 3 bis).
2. **Délégation** : chaque exécutant travaille dans son worktree, selon les règles du plan (§ 3 bis). Les tests sont écrits dans le lot, avant le code pour la partie fonctionnelle. Modèles et modes : plan, § 7 et § 8.
3. **Contrôles** : `rtk pnpm typecheck`, `rtk pnpm lint`, `rtk ast-grep scan`, `rtk pnpm test`, `rtk pnpm test:e2e` (dont `atelier.spec.ts`), puis le diff visuel du lot. Le lot passe quand **tout est vert** et que le diff respecte les seuils du plan (§ 1).
4. **Revue croisée** par un modèle d'une autre famille que l'implémenteur. L'exécutant corrige chaque problème bloquant. Tu vérifies la correction.
5. **Fusion** dans `feat/design-prod`, puis contrôles relancés sur la branche fusionnée.
6. **Journal** : ajoute une entrée dans `docs/migration-journal.md`, avec le lot, ce qui est fait, les écarts au plan, les doutes, les métriques (diff visuel, poids JS) et les commits.

Pour une implémentation concurrente, départage selon les critères du plan. Garde les captures des deux versions pour le point d'arrêt C.

Si un lot échoue trois fois sur le même contrôle, note la cause dans le journal, passe aux lots indépendants, puis reviens-y. Si plus rien d'indépendant ne reste, c'est un point d'arrêt.

## Lancer les agents externes

Ces CLI sortent du sandbox (réseau, port local). Lance-les avec `dangerouslyDisableSandbox: true`, depuis le worktree du lot, et capture leur sortie dans `docs/revues/` ou le rapport du lot.

```bash
# Composer 2.5 ou Grok 4.7 (Cursor) : implémentation ou revue
cursor-agent -p --model composer-2.5 --workspace <worktree> --trust --force --output-format text "$(cat docs/briefs/L<n>.md)"
cursor-agent -p --model grok-4.7-medium --workspace <worktree> --trust --output-format text "<consigne de revue>"

# Gemini 4 Neon ou Carbon (Antigravity) : table ronde, revue d'architecture
agy -p --model gemini-4-neon-high --add-dir <worktree> --output-format text "<consigne>"

# Grok CLI : seulement si `grok login` a été fait, sinon passer par Cursor
```

Pour une revue, ces agents travaillent **sans `--force`**, en lecture seule. Une implémentation avec `--force` n'écrit que dans son worktree.

Sous-agents Claude : `Agent`, avec `model: sonnet` ou `haiku` et `isolation: "worktree"`.

## Skills : liste fermée

Une skill ne se charge qu'au moment et dans le lot indiqués ci-dessous. Chaque brief nomme la skill autorisée à l'exécutant, ou écrit « aucune ». Les agents Cursor et Antigravity n'ont pas de skills : leur brief suffit.

| Skill | Qui | Quand | Déclencheur exact |
|---|---|---|---|
| `tdd` | Exécutant Sonnet | L4 et L4b, L5a, L6 : les tests fonctionnels du plan (§ 3 ter) | Le brief liste les **seams** à tester, repris du § 3 ter. Cette liste vaut accord de Max, la skill ne lui repose pas la question |
| `code-review` | Orchestrateur | Revue d'un lot implémenté par **Composer**, puis en L9 sur toute la branche | Point fixe : `feat/design-prod` (pour un lot) ou `main` (en L9). Spec : `docs/briefs/L<n>.md`, ou le plan en L9. Pas besoin de `setup-matt-pocock-skills` |
| `diagnosing-bugs` | Orchestrateur ou exécutant | N'importe quel lot | Seulement si un même contrôle échoue **deux fois**, ou si L7 mesure une régression de performance |
| `research` | Orchestrateur | L6 | Seulement si la revalidation à la demande de Vercel avec Nitro (`bypassToken`, `isr`) n'est pas confirmée par la doc officielle. Résultat dans `docs/research/isr-vercel-nitro.md` |
| `pr` | Orchestrateur | Point d'arrêt D | Rédaction de la description de la PR vers `preprod` |

Les autres skills de Matt Pocock ne servent pas ici, et le plan couvre déjà leur rôle :

- `grilling` et `prototype` : remplacés par la table ronde et par le design de prod comme référence ;
- `codebase-design` : chargé par `tdd` si nécessaire ;
- `domain-modeling`, `to-spec`, `implement` et `implement-spec` : remplacés par le plan et les briefs.

## Points d'arrêt avec Max

Arrête-toi seulement ici. Prépare chaque fois une page claire, avec captures desktop et mobile côte à côte et des choix courts, puis attends sa réponse.

- **A. Début de L0** : le contenu à écrire dans l'atelier et dans le seed (Tartufo, Pesto d'Inverno, supplément), et la liste des insights PostHog trouvés.
- **B. Après la table ronde L0b** : la synthèse des avis (accords, désaccords), avec tes propositions de modification du plan.
- **C. Fin de L3 et L4** : le choix entre les implémentations concurrentes, sur captures.
- **D. Fin de L9** : revue guidée du site complet, puis ouverture de la PR vers `preprod` après son accord.
- **Imprévus** : une dépendance non autorisée, une écriture en base, un blocage sans lot indépendant restant, ou un écart au plan qui change le résultat visible.

## Terminé quand

- Les lots L0 à L9 sont fusionnés dans `feat/design-prod`, et chacun a son entrée dans le journal.
- Tous les objectifs du plan (§ 1) sont atteints : chiffres dans le journal, preuves dans `docs/revues/`.
- La PR vers `preprod` est ouverte après l'accord de Max au point D, avec le résumé, les métriques avant/après et les décisions encore ouvertes.
