# Folio

[Open the live demo](https://folio-ajaia-six.vercel.app) · No login required. Use sample data only.
A browser editor for handing a draft to a teammate. Use fictional content only. The three demo identities are selectable by anyone.

## Run locally

Use Node 24 LTS and npm. Extract the source archive and open a terminal in the directory containing package.json.

```sh
npm ci
npm start
```

Open http://localhost:3100 in a browser. Set PORT to override 3100. No keys, passwords, build step or external database required. The first start seeds folio.sqlite in the working directory. Keep that file across restarts.

## Try it in two minutes

1. Start as Maya Chen. Choose New document, type a title and press Enter. Add a heading, bold a phrase and make a list. Wait for Saved and reload.
2. Choose Share and grant Leo Park access. Switch demo user at bottom left (inside the menu on phones). As Leo, find the draft under Shared with me. Edit it and wait for Saved.
3. Switch back to Maya and reopen the draft to see Leo's change. Remove his access. Switch to Leo to verify it disappeared. Nina Patel is a third account for comparison.
4. Import a UTF-8 .txt file up to 100 KiB. The filename becomes the title. Import creates a separate editable document and leaves the original untouched.
5. Optional conflict check — open the same document in two tabs. After the first saves, edit the second. Use Save copy to preserve that draft separately. The new copy is private to the active account until shared.

## Checks

```sh
npm test
npm run lint
npm run typecheck
```

The test uses an isolated in-memory database and a temporary HTTP port. ESLint checks client and server JavaScript. TypeScript checks server and test JavaScript with the request declarations.

## Hosting

Run a single instance with a writable persistent disk. The included Dockerfile defaults to port 3100. On Railway attach a volume at /data before starting and expose the service over HTTPS. The server uses RAILWAY_VOLUME_MOUNT_PATH when set. An ephemeral disk loses changes on redeploy. Do not expose private data through this simulated identity model.

## Optional Supabase storage

The downloadable project defaults to seeded SQLite. For a fresh hosted installation, generate a random token with `openssl rand -hex 32`. Keep it server-side. Compute its digest with `printf %s "$FOLIO_TOKEN" | openssl dgst -sha256` after setting the variable. Substitute only the resulting 64 hex characters for TOKEN_SHA256_HEX in supabase.sql and run the migration once in Supabase SQL Editor. This creates an empty table. Create a document in the UI to start.

Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and FOLIO_TOKEN in the server environment or a private .env file alongside server.js. Restart with npm start. When configured the app uses Supabase exclusively and does not require a volume. Never distribute .env. Existing SQLite files remain separate.
