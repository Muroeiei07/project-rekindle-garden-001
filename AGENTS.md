<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Deploy with Nitro's Vercel preset outside Lovable and preserve server routing; never add SPA index.html rewrites. Why: TanStack Start needs its server handler for direct links, refreshes, and server functions.
- Data access lives in `src/hooks/use-tracker-data.ts` (TanStack Query + browser Supabase client under RLS); pages compute stats with pure helpers in `src/lib/` (scoring, insights, goal-periods, backup). Why: keeps every page's numbers consistent and unit-testable.
- Habit log scores are computed by the `compute_log_score` database trigger; the UI's `computeScore` only previews it. Why: one source of truth for scoring.
- Imported accounts from the previous app live in `public.legacy_users` (service-role only) and are reclaimed by auth triggers via `claim_legacy_user` when a verified email matches. Why: the old user IDs cannot be reused as auth IDs, and access must require verified email ownership.

- UI localization uses source-key catalogs in `src/i18n/locales`, subscribed render components, and Intl date/number formatting; initialize saved language only after hydration. Why: translations update without remounting forms or leaking browser state into SSR.
- Shared weekday and selection helpers drive individual and bulk routine editors; bulk changes use one user-scoped update in the existing tracker data hook. Why: mixed selection stays consistent and saved changes respect existing RLS.
