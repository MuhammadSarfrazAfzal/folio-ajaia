# Folio — Ajaia engineering assessment

[Open the live demo](https://folio-ajaia-six.vercel.app) · Sign in with Google or create a verified email and password account. The local review mode uses sample users.

[Watch the 3-minute walkthrough](https://drive.google.com/file/d/1zjpCyzcZdsbGbpGDqP8LJhHQ9bkMaVvz/view)

## Review

On the live site, use two registered accounts in separate browser profiles. Create a document, apply formatting and wait for Saved. Reload, then share with the second account’s primary email. Refresh the recipient’s workspace, edit the shared document and reopen it as the owner. The hosted site uses Clerk development mode.

For offline review, run the extracted source with Node 24 using npm ci and npm start. Open http://localhost:3100. No password required. Create a draft as Maya Chen, grant access to Leo Park and switch to Leo in the sidebar. Nina Patel provides an additional account.

## Package contents

- Folio-source.zip includes client and server source, automated test, dependency lockfile, lint and type configuration, Dockerfile and technical notes.
- README.md covers setup, demo steps and hosting.
- ARCHITECTURE.md describes data flow, access controls, tradeoffs and next steps.
- AI-WORKFLOW.md explains Codex assistance and verification.
- REVIEW.md records the live two-account checks and reproduction steps.
- Walkthrough.mp4 is a 3 minute 20 second narrated sequence of browser captures showing the offline demo workflow.
- LIVE-URL.txt contains the public Vercel URL.
- WALKTHROUGH.txt contains the Google Drive video link.

## Status

Both modes support creating, renaming, formatting, searching, importing UTF-8 .txt files, autosaving, reopening, granting or revoking editor access and saving conflicting drafts as copies.

Only the local demo simulates identity. Refresh or reopen to see other users’ changes. Live merging is outside scope. With another 2–4 hours, add a comparison view for conflicts and browser regression tests in CI.
