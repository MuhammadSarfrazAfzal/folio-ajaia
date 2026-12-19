# AI workflow and verification

OpenAI Codex generated the implementation, documentation, test code and walkthrough script from the assignment. It also operated the terminal, Playwright and FFmpeg. The walkthrough uses timed browser captures and synthetic macOS speech. This is an AI-assisted draft for candidate review.

The largest time savings came from scaffolding related pieces together, especially the access routes and their HTTP integration test. Quill handles rich-text selection. SQLite keeps the demo runnable without database credentials.

The initial browser run entered a title before creation finished. The implementation now disables title editing during navigation and the browser check waits for focus. A narrow viewport capture exposed a compressed Share action. The revised layout reserves the action width. A two-tab run also showed a conflict notification lingering on a different document, so navigation now clears it.

Verification included a Chrome workflow with a reload, account switch, shared formatted content and mobile-width file import. Separate browser contexts exercised the conflict path. The API test covers denied reads, grant and revoke, unauthorized sharing changes, stale saves and invalid content. Mobile checks used viewport emulation. Physical devices, Safari and production load were outside this pass.

For the hosted version, Codex drove two independent Chrome sessions with temporary Clerk test accounts. It checked the rendered document after reload and confirmed that an edit from one account appeared in the other. Revoking access stopped a pending editor from updating the original. The first automation run read the page too early during the login redirect. The corrected check waited for the signed-in workspace before asserting its contents. REVIEW.md records the coverage and remaining gaps.
