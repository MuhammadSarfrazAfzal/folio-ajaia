# Designing for a handoff

The core scenario is a writer drafting a brief and handing it to a teammate. The editor opens directly into a workspace with an editable title, a persistent toolbar, save status and separate lists for owned and shared documents. The priority was a reliable handoff, including the case where both people have a draft open.

## Hosted application

Vercel serves the static browser editor and routes the JSON API to Express. Clerk handles Google sign-in, password verification and recovery. The API verifies the session token, origin, active session and primary email. An administrator must also match a server-side allowlist. Admin actions manage accounts without exposing document content or passwords.

Supabase stores title, owner ID, editor IDs, body, revision and timestamp in folio_private_documents. Row-level security checks the server token digest. Express applies user-level access checks. The browser never receives the server token. A share resolves an exact registered primary email to a stable Clerk ID. Only the owner can change membership. A conditional update checks the previous membership list to prevent conflicting changes. Revocation applies on the next request and cannot erase text already delivered to another browser.

## Saving and importing

Quill handles selection, keyboard shortcuts and formatting. The server validates text operations and allowed formatting attributes before saving the serialized Delta. The JSON request limit is 1 MiB with at most 20,000 operations. Import decodes a UTF-8 .txt file up to 100 KiB in the browser and creates a separate document through the same endpoint. This avoids a separate file store.

Autosave waits 500 ms after typing and serializes writes. Navigation flushes pending edits. A failed write keeps the draft in memory and offers retry. Closing a tab before save can lose changes. Each content update checks access and the previous revision together. On a stale write the editor offers Save copy. Changes from other users appear on reopen. There is no live merging.

## Offline review

Running without cloud settings uses the same interface and Express routes with a local SQLite database. This mode uses three switchable identities and a separate grants table. Its X-User header is only for local evaluation. Vercel always uses the authenticated implementation. The local sample documents and cloud accounts are independent.

## Next 2–4 hours

Add a comparison view for conflicting drafts and automate the two-browser sharing workflow in CI. Before wider rollout, move Clerk to production, add per-account rate limits and test recovery from backups.
