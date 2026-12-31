# MyWorks Web on Vercel

This is a public, static HTTPS entry for the MyWorks MVP. The current cloud
MVP uses Supabase Auth and one row per user in `myworks_workspaces`, while the
site itself remains a static Vercel deployment.

- `/` is the bilingual public product page. English is the default locale.
- `/workspace/` is the browser-local MyWorks workspace.
- `site.config.json` declares `defaultLocale: en` and `supportedLocales: [en, zh-CN]`.
- The public page links to the free MyWorks Skill and to the Web workspace.

The workspace stores records, drafts, publications, feedback simulations and
reminder settings in the current browser's IndexedDB. A user can register or
sign in from the `云端登录` dialog, then explicitly upload the current browser
snapshot or restore a previously uploaded snapshot. Login alone does not
upload local records. Restore requires confirmation and replaces the current
browser copy. Supabase Row Level Security limits each user to their own row.

The browser uses only the Supabase publishable key in `supabase-config.js`.
Never add a service-role key or database password to this repository. The
database migration is in `supabase/migrations/202612310001_myworks_workspace.sql`
and has been applied to project `ongkvmyopdlertxkcqbe`.

The local MCP Bridge is not available on the static deployment, so users can
use the Skill with local MCP or use the explicit browser sync controls. The
next backend increment can add MCP endpoints and split the snapshot into
records, works, candidates and feedback without changing the authentication
boundary.

A work published inside the browser is still local to that browser. A public work must be reviewed, redacted and exported as a separate static page before it is added to this deployment. No private notes, customer data, credentials or personal backups belong in this directory.
