# Integration: scorecard lead notices (Gmail API)

Code: `functions/api/scorecard.ts`. Read this before changing the function, the email, or the Google settings.

## Data flow
1. A visitor completes a scorecard and submits their name, work email, company and two consent choices. The browser also sends a PDF of their results.
2. `POST /api/scorecard` checks the input and works the score out again on the server.
3. The submission is saved to the D1 database `hci-scorecards` (Production) or `hci-scorecards-dev` (Preview). The visitor's IP address is stored only as a hash, used for a limit of 5 submissions per hour, and the hash is cleared after 30 days. Results are deleted after 24 months. The same retention rules are in `migrations/scorecards/retention.sql` as a monthly backstop.
4. A plain-text lead notice is sent through the Gmail API from the shared info mailbox to `NOTIFY_TO`, with the PDF attached. **Do not change the notice format** without the owner's agreement: the owner's mailbox reads these notices automatically.

## What is sent, and to whom
- To Google (Gmail API): the lead notice, which contains the visitor's name, email, company, score, answers and PDF.
- Nothing is sent to analytics. No personal data goes in analytics event properties.

## Settings (Cloudflare Pages, set separately for Production and Preview)
`DB` (D1 binding), `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` (secrets), `GMAIL_SENDER` and `NOTIFY_TO` (variables). Secrets are set in the dashboard by the owner. Prove a secret by its effect (a real email arrives), never by a success message.

## How it fails today
| Failure | Result |
| --- | --- |
| Gmail send fails | The lead is saved with `emailed = 0` and the error stored. **Nobody is told.** A lead alert is planned but deferred. Check the `submissions` table for `emailed = 0` until then |
| D1 free limit reached or D1 unavailable | The function throws and returns a bare 500, not the JSON the page expects. The lead is lost. A clearer error is planned in the scorecard hardening PR |
| `DB` not bound | 503 with `Not set up yet` |
| Over 5 submissions an hour from one visitor | 429 |

## Google account notes
- The OAuth app is an Internal Workspace app, so the refresh token does not lapse weekly.
- Changing the sending mailbox's password revokes the token. Mint a new one and prove it by sending a real email.
- Calendar booking (planned) shares this Google project: the token is re-minted with Calendar scopes, then Gmail sending is proved again.
