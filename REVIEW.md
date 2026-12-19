# Folio assessment checks

Test target — https://folio-ajaia-six.vercel.app

Two temporary Clerk development accounts signed in with passwords in separate Chrome contexts. The accounts were removed after the run. Only synthetic content was used. These checks exercised the deployed UI, Express API and Supabase storage together.

| Requirement | Result | Evidence |
| --- | --- | --- |
| Create, name and reopen | Pass | Created QA handoff, renamed it, typed content and reloaded the page. |
| Rich text | Pass | The reloaded editor contained a heading, bold, italic, underline, bullet and numbered list elements. |
| TXT import | Pass | A UTF-8 file with line breaks, accented characters and literal angle brackets remained editable after import. Changes persisted on reload. Invalid extensions and oversized files did not create documents. |
| Sharing | Pass | A second account saw the title under Shared with me, saw the owner's email and could edit. The owner saw those edits after reopening. |
| Access changes | Pass | An unknown email was rejected. The recipient had no sharing controls. After revocation, a write from the old tab failed and Save copy preserved the recipient's draft separately. |
| Responsive layout | Pass at 390 × 844 | The imported document fit the emulated mobile viewport without horizontal overflow. |
| Automated tests | Pass | The repository tests exercise grant, revoke, invalid content, revision conflicts, session rejection and administrator permissions. |

## Reproduce the handoff

1. In separate browser profiles, register two accounts and wait for both workspaces to load.
2. As the owner, create and name a document, format some text and wait for Saved. Refresh and inspect the content.
3. Share with the second account's verified primary email. Refresh the second workspace and edit the shared item.
4. Reload the owner's workspace. Confirm the edit, remove access and try editing again in the recipient's still-open tab.
5. Choose Save copy. Refresh and confirm the recipient sees only the new copy of that document.

## Scope

This run used test identities provisioned by the provider. It did not exercise Google consent, real inbox delivery, password recovery, Safari or a physical mobile device. Collaboration is asynchronous. The recording shows the offline demo flow.

## Local verification

A clean extraction on Node 24 passed npm ci, both API tests, lint and type checking. The initial hosted check showed that pressing Enter in the title could insert a leading blank paragraph. After preventing that default action, a fresh local Chrome run verified the first typed line was the first paragraph after reload and was readable from the second account.
