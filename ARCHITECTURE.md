# Designing for a handoff

The core scenario is a writer drafting a brief and handing it to a teammate. It should be easy to tell who owns the draft, whether it has saved and who can edit. The document opens directly in the workspace, with an editable title, persistent toolbar and grouped navigation.

## Data and access

One Express process serves the interface, locally packaged assets and JSON API. SQLite stores the title, Quill Delta operations, owner, timestamp and revision together. A separate grants table has a unique document/member pair. Queries filter both the index and individual reads and writes. Only owners can change grants. Revocation applies on the next request and cannot erase content already delivered to a browser.

The X-User header selects a seeded identity. Anyone can impersonate any account. A real rollout needs authenticated sessions, tenant isolation, rate limits and backups. This shared demo has no per-reviewer isolation.

## Save semantics

The browser waits 500 ms after typing, serializes writes and flushes before switching documents or accounts. A failed save keeps the local draft and exposes retry. Closing before save can lose edits. Single-process synchronous database reads and writes keep the revision check and update together within one request handler. A stale write returns HTTP 409 and offers a separate copy. Other people's changes appear on reopen. For multiple processes, use a conditional SQL update with the expected revision and check affected rows.

Quill handles selection and rich-text operations. The server accepts a restricted set of text operations and formatting attributes, with a 1 MiB JSON limit and 20,000 operations. Plain text is decoded in the browser and sent through the same creation endpoint, avoiding a second store for uploaded files.

## Next 2–4 hours

Add a comparison view when revisions diverge and automate the mobile and two-tab browser flows in CI. Live merging, comments, DOCX conversion and production identity are separate projects.

## Hosted storage

The configured server uses Supabase PostgREST. The SQLite description above applies to offline setup and tests. Supabase keeps membership on each folio_documents row. An RLS policy checks a server token digest before permitting access with the publishable key. Express still controls demo identities. Each update filters on the current version and access, while sharing writes check the previous membership array to prevent lost updates. A failed comparison returns 409. No project-wide secret key is used.

## Authenticated Vercel release

The simulated identity and original table described above apply to the earlier demo. The hosted API now requires a signed Clerk token, a matching active session, an approved origin and a verified primary email. Clerk owns Google OAuth, password verification and recovery. Access grants and ownership use Clerk IDs in folio_private_documents. Email lookup is limited to sharing with an exact primary address. Private documents have no association with the earlier sample identities. Admin requests require a server-side email allowlist check. Admin actions cannot target the acting account or another administrator. Vercel never enters the SQLite fallback.
