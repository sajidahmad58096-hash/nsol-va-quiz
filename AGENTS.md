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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The portal UI is the original vanilla script in `public/legacy/app.js` + `public/legacy/styles.css`, mounted by `src/components/AssessmentPortal.tsx` on `/` and `/admin`. Why: migrated as-is from the NSol-Quiz repo to keep behaviour identical; change screens there, not by adding parallel React pages.
- The script talks to `/api/*`, served by `src/routes/api/$.ts` → `src/lib/quiz-api.server.ts`. Why: keeps the original API contract.
- Quiz tables have RLS on with no policies and are reached only through `supabaseAdmin` on the server. Why: answer keys and candidate results must never be readable from a browser.
- Answer keys/explanations live in `src/lib/question-bank.server.ts` and must not be imported from client code.
- Hiring-manager access is the `ADMIN_USER`/`ADMIN_PASSWORD` secrets with an 8-hour signed token, checked in every `admin/*` handler.
- `src/styles.css` omits Tailwind preflight. Why: the portal stylesheet relies on browser defaults.
