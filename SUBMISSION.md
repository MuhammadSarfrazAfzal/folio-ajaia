# Folio — Ajaia engineering assessment

[Open the live demo](https://folio-ajaia-six.vercel.app) · Sign in with Google or create a verified email and password account. The local review mode uses sample users.
## Review

For offline review, run the extracted source with Node 24 using npm ci and npm start. Open http://localhost:3100. No password required. Create a draft as Maya Chen, grant access to Leo Park and switch to Leo in the sidebar. Nina Patel provides an additional account.

## Package contents

- Folio-source.zip includes client and server source, automated test, dependency lockfile, lint and type configuration, Dockerfile and technical notes.
- README.md covers setup, demo steps and hosting.
- ARCHITECTURE.md describes data flow, access controls, tradeoffs and next steps.
- AI-WORKFLOW.md explains Codex assistance and verification.
- Walkthrough.mp4 is a 3 minute 20 second narrated sequence of browser captures showing the offline demo workflow.
- WALKTHROUGH.txt identifies the local recording pending a hosted link.

## Status

Working in local demo mode — create, rename, format, search, import UTF-8 .txt files, autosave, reopen, grant or revoke editor access, switch demo users and recover conflicting edits to a new copy.

Pending — hosted walkthrough link. The demo simulates identity and refreshes changes on reopen. Live merging is outside scope. With another 2–4 hours, add a comparison view for conflicts and browser regression tests in CI.
