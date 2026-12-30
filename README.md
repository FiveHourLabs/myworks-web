# MyWorks Web on Vercel

This is a public, static HTTPS entry for the MyWorks MVP.

- `/` is the bilingual public product page. English is the default locale.
- `/workspace/` is the browser-local MyWorks workspace.
- `site.config.json` declares `defaultLocale: en` and `supportedLocales: [en, zh-CN]`.
- The public page links to the free MyWorks Skill and to the Web workspace.

The workspace stores uploaded records, drafts, publications, feedback simulations and reminder settings in the current browser's IndexedDB or session storage. Vercel does not receive those records. The local MCP Bridge is not available on the static deployment, so users can use the Skill with local MCP or upload records manually.

A work published inside the browser is still local to that browser. A public work must be reviewed, redacted and exported as a separate static page before it is added to this deployment. No private notes, customer data, credentials or personal backups belong in this directory.

## Cloud MVP backend

The repository now contains a Vercel Functions scaffold under `/api`, a magic-link entry under `/auth/`, and a Supabase migration under `supabase/migrations/0001_cloud_mvp.sql`. These endpoints stay disabled until the Supabase environment variables are configured in the deployment. See [docs/cloud-mvp-vercel-setup.md](docs/cloud-mvp-vercel-setup.md) for the setup and verification steps.
