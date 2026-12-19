# Folio

[Open Folio](https://folio-ajaia-six.vercel.app)

## Hosted application

Sign up with Google or verify an email address and password. Use the sign-in form's recovery option if you forget your password. Select your profile to manage your account. The assessment deployment uses Clerk development mode. Use sample content.

Create a document and give it a title. Add formatting, wait for Saved and reload. Import accepts UTF-8 .txt files up to 100 KiB. Share with the verified primary email of a second registered account. That user can open the draft under Shared with me and edit it. Only owners can change access. Changes by other people appear on reopen. If two people edit the same revision, the second writer can save a copy.

## Local review without cloud accounts

Use Node 24 and npm in the extracted source directory.

```sh
npm ci
npm start
```

Open http://localhost:3100. With no configured services the local server uses SQLite and three switchable sample users. Start as Maya Chen, grant access to Leo Park, then switch to Leo. Nina Patel is an additional account. This isolated offline mode is for evaluation only. The Vercel function always requires authenticated cloud storage.

```sh
npm test
npm run lint
npm run typecheck
```

## Hosted setup

Use a dedicated Clerk application with verified email, password and Google enabled. In a fresh Supabase project, generate a random server token with `openssl rand -hex 32`. Set FOLIO_TOKEN and calculate its digest with `printf %s "$FOLIO_TOKEN" | openssl dgst -sha256`. Replace TOKEN_SHA256_HEX in private.sql with just the 64 hex characters and run once. The older supabase.sql describes the original demo table only.

Set these variables in the server environment or a local .env file. Keep credentials out of Git and archives.

- SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and FOLIO_TOKEN
- CLERK_SECRET_KEY and NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
- FOLIO_ORIGIN for a different deployment origin, including HTTPS and no trailing slash
- FOLIO_ADMIN_EMAILS for a comma-separated allowlist of trusted, verified primary addresses

Deploy the project root to Vercel. Redeploy after environment changes. For real customer use configure a production Clerk instance with your domain and Google credentials.

## Administration

Allowlisted users see Manage users in the sidebar. Search accounts, review join dates and last sign-ins, suspend or restore access, revoke active sessions or require a password change at the next password login. The panel does not expose passwords, recovery codes or document contents. No admin is assigned automatically. The server checks the active session and current verified email on each request.
