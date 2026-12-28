# Codebase Map

Only what the folder names do not say.

- Every catalog, schedule, message and settings write, from HTTP or MCP, goes through `server/services/operations.ts`.
- `server/plugins/database.ts` runs pending migrations on boot; an empty database is seeded by `server/database/seed.ts`.
- `app/composables/useSite.ts` loads the one public snapshot shared by all pages; `useSiteSettings()` (brand, contact, features) and `useClosure()` derive from it.
- `shared/domain/settings.ts` : un nouveau réglage s'ajoute dans sa table `FIELDS`, sans Zod car le site public charge ce module. Lire avec `loadSettings` ; `loadStoredSettings` (valeurs brutes) est réservé à la sauvegarde.
- `shared/schemas.ts` holds the operation schemas used by the admin, the API and MCP; `shared/domain/` holds pure logic.
- `shared/domain/dates.ts` est la seule horloge Europe/Paris : conversions `datetime-local` ↔ UTC, changements d'heure, formatage français des instants. Ne jamais lire un horodatage naïf avec `new Date()`.
- `app/middleware/contest.global.ts` and `runtimeConfig.public.features.contest` keep the archived contest code switched off.
- `specialHours()` (`shared/domain/schedule.ts`) calcule les écarts à la semaine type ; `server/services/seo.ts` les publie dans le JSON-LD de l'entreprise et de chaque lieu. Un lieu ponctuel reçoit une fiche datée temporaire. L'heure de fermeture n'est jamais publiée.
- `server/utils/public-form.ts` : limite par IP et champ piège, à utiliser pour tout nouveau formulaire public.
- `server/routes/appeler.get.ts` is the call redirect used by the PWA shortcut and widget.
- The shoot photos removed from the site (`public/images/neon/`) exist only in commit `712b91a`. Only branch feat/redesign-homepage-neon holds it: keep the branch or tag the commit.
