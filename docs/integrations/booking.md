# Booking

Free, on-site booking for a "promotional free call". The visitor picks a time from the real calendar, the server creates the Google Calendar event, emails a plain-text confirmation, and only then does the page report a booking. Switch: `PUBLIC_FEATURE_BOOKING`. With it off (or anything other than exactly `true`), `/book-a-call/` is today's page and `/api/booking/*` answers 404.

Items marked `[CONFIRM]` are defaults chosen from the 2026-12-04 call or unproven against the real service. Nothing here is live until the owner-only steps below are done.

## The visitor's path
The owner's order (2026-12-07). Steps are named in `src/scripts/booking.ts`, because the second one can be skipped.
1. **About you**: name, email, optional company.
2. **About your call**: one line on the issue (`src/data/bookingQuestions.ts`). Skipped, and not required by the server, when the visitor arrives from a listed landing page (below).
3. **Pick a time**: open times in Eastern Time.
4. **Confirm**: the price screen ($300 consult, 100% promotional discount, you pay $0), the acknowledgement, a Turnstile check, then Book. There is no payment step and no payment code.
5. **Booked**: the confirmed time, video link, and a note that a confirmation email was sent.

**Changing a booking by hand.** Delete or move the event in the booking calendar and the site follows: a deleted event cancels the booking and frees the time, a moved one updates the booking to the new time. There is no timer. It happens the next time someone loads the booking page's times or books a time next to it, so the database row can lag until then. No email is sent by the site; choose in Google Calendar whether the guest is told. If Google gives no clear answer (outage, refused token, event not found, an all-day event), nothing changes and the time stays held. Moving an event to a different calendar can count as deleting it, so the booking is cancelled. A deleted booking stays confirmed while something else on the calendar covers its whole time; the time is blocked anyway. Emptying the calendar's bin may make Google answer "not found", which keeps the time held. Only each booking's own event is read (`functions/_lib/booking/sync.ts`).

**Landing pages.** A landing page links to `/book-a-call/?from=<label>`; labels are listed in `src/data/bookingSources.ts` (today: `post-quantum`, `cx`, `it-pqc`). The page and the server both ignore any value not in that list, so raw address text never reaches the database, an email or the booking's own analytics event. A listed label goes to the owner's "New booking" email ("Came from"), is kept with the answers as `from_page`, and is sent to analytics as `from` on `booking_confirmed`. The site's page-view analytics (consent-based, as on every page) records the visited address, `?from=` included. The calendar event, which the visitor also sees, shows the label's topic line instead of where they came from. A label can also change the booking page for its visitors (`page` in the same file): the line under the heading, the "If you sell to Government" tips, and whether the last step shows the normal price. Today only `cx` does: its visitors see "You pay: $0" with no $300 line and no Government tips. The page is built once, so the script makes the change when it opens.

`track('booking_confirmed')` runs in the page only after the server returns a confirmed booking. It carries `lang`, `hours_ahead`, `from` (a listed label or `none`) and whichever `utm_` tags passed the rule above, so a booking can be traced to the email version; no click ids. It does nothing until the analytics feature registers a sink.

**Campaign tags.** The five `utm_` fields (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`) in the address of any page travel with a booking made from that page (`src/data/bookingTags.ts`, the same rule on the page and on the server). Every page copies them onto its links to the booking page (`src/components/booking/CampaignTags.astro`, loaded by `Base.astro` only when booking is on); nothing is stored in the browser. A value is kept only if it passes the same rule as the analytics campaign fields (1 to 100 letters, digits, spaces and `_ . , : + ~ -`) and is not shaped like a phone number (only digits and phone punctuation, 10 or more digits); anything else, and every other field (click ids included), is ignored. A visitor with a tag or a listed label is not asked the question. Kept tags are saved with the answers and shown to the owner ("Campaign tags"); they are never put in the visitor's email or the calendar event, which shows a neutral topic when there is no listed label. Use tags that name a campaign or an email version, never a person. The tags last for one step: a visitor who opens another page first, then books, arrives without them. Do not put `utm_` tags on links inside the site, because analytics would then replace the visitor's real source; use a `?from=` label.
**Privacy wording, not yet approved.** The privacy page does not mention the landing label or the campaign tags. Both are stored with the booking whatever the visitor chose about analytics, and `from_page` has been stored since booking went live. One sentence for the owner to approve: "If you book after following one of our campaign links or pages, we keep the name of that page and the campaign labels in the link with your booking."

## Files
| Path | Role |
| --- | --- |
| `functions/api/booking/slots.ts`, `create.ts` | The two routes (thin; they switch off with the flag) |
| `functions/_lib/booking/*.ts` | Logic: `config.ts` (all numbers), `hosts.ts` (who takes a booking), `time.ts`, `create.ts`, `slots.ts`, `google.ts`, `gmail.ts`, `turnstile.ts`, `db.ts`, `validate.ts`, `emails.ts`, `eventId.ts`, `http.ts` |
| `migrations/booking/0001_init.sql`, `retention.sql` | The `bookings` table (with the host column and the per-host double-booking index); the monthly retention backstop |
| `src/components/booking/BookingFlow.astro`, `src/scripts/booking.ts`, `src/styles/booking.css` | The page flow |
| `src/data/bookingQuestions.ts`, `src/data/bookingCopy.ts`, `src/data/bookingSources.ts` | Questions, words and landing-page labels, as data |
| `src/headers/booking.ts` (+ one line in `src/headers/index.ts`) | Adds Turnstile hosts to the CSP, only when the flag is on and a site key is set |
| `tests/booking/` | Tests: `npm run test:booking` |

## Rules in force (all in `functions/_lib/booking/config.ts`)
30 minute calls; America/Toronto; starts every 30 minutes from 9:00 to 16:30 so every call ends by 17:00; Monday to Friday; 8 hours notice, so a booking made after 9:00 starts no sooner than 9:00 the next business day; up to the 10th business day after today; a 30 minute break kept free either side of anything on the calendar, including other booked calls (checked again in the database when a call is claimed, so two visitors cannot take neighbouring times at once); Google Meet link added (owner decisions, 2026-12-07). Public holidays are not skipped: block them on the calendar; at most 3 bookings per email per day and 5 per coded IP per hour. The per-email limit counts only bookings that stand (confirmed, or pending and under 3 minutes old), so failed or cancelled attempts never lock a real visitor out. The per-IP limit counts every attempt, because a failed attempt still costs a Google and a Turnstile call.

## Data flow
1. The page asks `GET /api/booking/slots`. The Function builds candidate times, asks Google free/busy for the real calendar, removes anything busy, and removes times held in the database. A calendar that cannot be read is a failure (503), never "everything is free". Results are reused for 20 seconds inside one running instance.
2. The page posts `POST /api/booking/create`: same origin and JSON only, then validation, then a **replay check** (see below), Turnstile, abuse limits, a live free/busy check for exactly that slot, a claim in D1, the Google event, the confirmed mark, then two emails.
3. The booking id is a hash of the visitor's email, the slot start and a **random retry key** made by the page (128 bits, kept in memory only, sent with every attempt), in base32hex (`hcb` plus 32 characters of 0-9 and a-v). It is the Google event id and the database key, so a retry from the same page cannot create a second event. The key is what stops a stranger who knows only an email and a slot from finding the booking: without it they compute a different id. It is required (22 to 64 URL-safe characters); a missing key is a 400.
4. **Replay**: if a confirmed row with that id exists, the stored answer is returned and nothing else happens (no Turnstile, no Google, no email). A Turnstile token can be used once, so a real retry could not pass it. Skipping Turnstile is safe only because the id contains the secret retry key; **never answer from an id built from guessable data** (email and slot are guessable), because the answer contains whether and when someone booked, and the video link. Tests in `tests/booking/security.test.ts` prove a stranger gets nothing. If the visitor reloads the page after a lost answer, the key is gone (nothing is kept in the browser), so a retry then gets "that time is no longer available"; their confirmation email and calendar invitation have already been sent.
5. **Double booking**: a partial unique index allows one `pending` or `confirmed` row per slot start. Two visitors pressing Book together: one wins, the other gets 409. A claim that never finished frees its slot after 3 minutes.
6. **Retry after an unfinished attempt** (same key, so only the same page): if a row for this id is `pending` or `failed` (Google answered with an error after making the event, or the Function stopped before the confirmed mark, or a double click), the Function asks Google for the event with that id first. If it exists and is not cancelled, the booking is real: the row is marked confirmed, the emails are sent only if the row shows they were not and this request is the one that moved the row to confirmed (the mark is conditional, so two overlapping requests cannot both send them), and the visitor gets the confirmed answer. This runs before the free/busy check, which would see our own event as busy.
7. If Google fails after the claim, the row is marked `failed` (freeing the slot) and the visitor sees the email fallback. If Google already has the event (a 409 from Google), that counts as success. If the event was deleted on the calendar, Google keeps the id, so that visitor gets 409 for that slot and picks another.

## What is stored, and for how long
Table `bookings`, in the same D1 databases as the scorecards (`hci-scorecards` in Production, `hci-scorecards-dev` in Preview; see "Shared database" below): name, email, company, answers to the questions (with the landing label `from_page` and any campaign tags, kept as long as the row), the slot, status, the video link, a coded IP (HMAC-SHA256 with the secret `BOOKING_IP_SECRET`, not the address; with no secret set, none is stored), user agent, whether the emails went, and any email error text. Retention (owner decision, 2026-12-07): a row is deleted 24 months after the call date; the coded IP is cleared after 30 days. Clean-up runs after each booking and, at most once every six hours per running instance, when the slot list is read. That runs on traffic, so it is not a guarantee: the floor is `migrations/booking/retention.sql`, run by hand monthly on both databases, next to the scorecards' own `migrations/scorecards/retention.sql` (each file touches only its own table), and a test keeps it equal to the code. A scheduled Worker would make it automatic; that is a dashboard step for the owner and not built. Google holds the event (name, email, answers in the description) until someone deletes it on the calendar; the database does not do that.
Privacy page: the owner-approved wording in `src/pages/privacy.astro` (2026-12-06) covers booking whether the flag is on or off, so there is no separate booking paragraph. `privacyApproved` in `src/data/bookingCopy.ts` is set; the Production guard still waits on `copyApproved` and the questions.

## Settings
Cloudflare Pages > Settings, for Production and for Preview.
| Name | Kind | Notes |
| --- | --- | --- |
| `BOOKING_DB` | D1 binding | **Not `DB`**: the scorecards use `DB`. Both bindings point at the same database: Production `hci-scorecards`, Preview `hci-scorecards-dev`. Booking uses only its own table, `bookings` |
| `PUBLIC_FEATURE_BOOKING` | variable | `true` to turn on. Read at build time (page) and at run time (Functions). Preview and Production are separate |
| `PUBLIC_TURNSTILE_SITE_KEY` | variable (build time) | Public. Preview: `1x00000000000000000000AA` (Cloudflare's always-pass test key). Production: the real widget key |
| `TURNSTILE_SECRET_KEY` | secret | Preview: `1x0000000000000000000000000000000AA` (always-pass test secret). Production: the real secret |
| `GOOGLE_CALENDAR_ID` | variable | The real calendar id (not `primary`). Preview: a separate test calendar |
| `BOOKING_HOSTS` | variable, optional | JSON list naming the host (see Hosts below). Unset = one host built from `GOOGLE_CALENDAR_ID` and the notify settings, exactly as before |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER` | existing | Shared with the scorecard. The refresh token must be re-minted with `calendar.events` and `calendar.freebusy` as well as `gmail.send`; prove Gmail still sends afterwards |
| `BOOKING_IP_SECRET` | secret, **required before launch** | Key for the coded IP address. 32 random bytes as hex or base64; a different value for Production and for Preview; at least 16 characters. Unset or too short: no IP is stored and the per-IP limit is OFF (booking still works; Turnstile and the per-email limit remain). Rotating it makes older coded IPs unmatchable, which is harmless. Never in the repo or in chat. Preview check: the test booking's `ip_hash` must not be empty |
| `BOOKING_NOTIFY_TO` | variable, optional | Where the owner notice goes; falls back to `NOTIFY_TO`. Preview: the address the owner names |
| `BOOKING_TEST_LABEL` | variable, optional | Text such as `[TEST]` put in front of subjects and event titles. Set it in Preview |
Test values for Turnstile are from Cloudflare's "Test your Turnstile implementation" page, read 2026-12-05. The Content Security Policy hosts (`challenges.cloudflare.com` in `script-src` and `frame-src`) are from its "Content Security Policy" page, same date. A local build with the flag on ran the Turnstile test widget under the enforcing policy; repeat that check on the first Preview.

## Owner-only steps (in order)
1. **Tell the scorecard owner first**: the booking table will live inside `hci-scorecards` and `hci-scorecards-dev`. From then on, a Time Travel restore or any database-level step on those databases also affects bookings.
2. **Preview first.** In the Pages project settings, add a D1 binding named `BOOKING_DB` for Preview pointing at `hci-scorecards-dev`; keep the existing `DB` binding unchanged. `[CONFIRM]` the dashboard accepts two bindings to one database; if it refuses, stop and fall back to two new databases (`hci-bookings`, `hci-bookings-dev`).
3. **Create the table on `hci-scorecards-dev`.** Before running it, list the tables (`SELECT name FROM sqlite_master WHERE type='table';`) and confirm there is no `bookings` table yet: if one existed, `IF NOT EXISTS` would silently skip creating it. Run `migrations/booking/0001_init.sql` (dashboard console, or `wrangler d1 execute hci-scorecards-dev --remote --file migrations/booking/0001_init.sql`). It only creates the `bookings` table and its indexes (`IF NOT EXISTS`, safe to run twice) and never touches `submissions`. Then make one scorecard test submission in Preview and confirm it still arrives.
4. Create `BOOKING_IP_SECRET` (a random value; Production and Preview differ; `wrangler pages secret put BOOKING_IP_SECRET` in a separate terminal, or the Pages settings page). Do this before the flag is turned on.
5. Create the Turnstile widget (hostnames: heartcadence.com and the preview host; a widget allows 10). Add the site key and secret.
6. Create the test calendar. Re-mint the Google refresh token with the Calendar scopes and update the secret (run `wrangler pages secret put` in a separate terminal, never at the Claude prompt: it can store an empty value; prove it by effect).
7. Preview: set the flag, test calendar id, test keys, notify address and test label. Make one test booking; check the event, both emails and the row.
8. **Production.** Note the current Time Travel bookmark of `hci-scorecards` first (dashboard, or `wrangler d1 time-travel info hci-scorecards`), as the safety net (7 days on Free). Check the table list as in step 3, run the same file on `hci-scorecards`, add the `BOOKING_DB` binding for Production pointing at `hci-scorecards`, then redeploy. One procedure, one file, no migration tracking. (Checked 2026-12-06 in the Cloudflare D1 list: no booking database existed. The tables inside `hci-scorecards` were not checked, hence the table check.)
9. Production: approve the wording, questions, emails and privacy text; set real keys and the calendar id; set the flag. If the Production build fails with a message about placeholders, that is the guard working: approve the wording in `src/data/bookingCopy.ts` (set `copyApproved`) first.

## Where the "Book a call" buttons go
One switch decides, at build time: `PUBLIC_FEATURE_BOOKING` exactly `true`.
- **On:** every button goes to `/book-a-call/` in the same tab. The landing page keeps its `?from=` label (`certificate-readiness.md` is written as `/book-a-call/?from=post-quantum`).
- **Off or unset:** every button is the Google Calendar link, in a new tab (`PUBLIC_BOOKING_URL`, else the built-in default), exactly as before online booking. Any landing `ctaHref` that starts with `/book-a-call/` is shown as that Google link, so nobody reaches the half-set-up page.
- Code: `src/lib/bookingLink.ts` (the rule), `BOOKING_LINK` in `src/site.ts` (spread on every button), `LandingPage.astro` (landing buttons). Plain text links in blog posts always point at `/book-a-call/`, which shows the Google link when the switch is off. `tests/booking/link.test.ts` fails if a button is wired by hand to either address.

## Preview set-up (do first; Pages > Settings > Variables and secrets > Preview)
Read from the dashboard on 2026-12-10: Preview has only the Gmail settings, `NOTIFY_TO` and the two Turnstile test keys, and a single `DB` binding to `hci-scorecards-dev`. Add:
| Name | Kind | Value |
| --- | --- | --- |
| `BOOKING_DB` (Bindings, D1) | binding | `hci-scorecards-dev`. Keep `DB` as it is |
| `BOOKING_IP_SECRET` | Secret | new random value, not the Production one |
| `GOOGLE_CALENDAR_ID` | Text | the owner chooses: a separate test calendar (keeps test events off the real one, preferred), or the main calendar with each test event deleted afterwards |
| `BOOKING_TEST_LABEL` | Text | `[TEST]` |
| `PUBLIC_FEATURE_BOOKING` | Text | `true` |
| the other switches | Text | `PUBLIC_FEATURE_ANALYTICS`, `PUBLIC_FEATURE_BLOG`, `PUBLIC_FEATURE_LANDING` as on Production, so Preview looks like the live site |
Then create the `bookings` table on `hci-scorecards-dev` (`migrations/booking/0001_init.sql`), retry the latest `dev` deployment, and make one test booking on the Preview address. Proof: the event is on the test calendar with a Meet link and a `[TEST]` title, both emails and the owner notice arrive, the row has a non-empty `ip_hash`, and a scorecard test submission still arrives.

## Production go-live checklist (in this order)
State read on 2026-12-10: Production already has `BOOKING_IP_SECRET`, `GOOGLE_CALENDAR_ID`, `PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` and `PUBLIC_FEATURE_BOOKING=false`; it has no `BOOKING_DB` binding. Nothing here changes the live site until step 5. Owner = Rory or Jason, whoever has the dashboard.
1. **Database table.** Note the Time Travel bookmark of `hci-scorecards`, check the table list (no `bookings` yet), run `migrations/booking/0001_init.sql`. *Proof:* the table list shows `bookings` and still shows the scorecard tables; a scorecard test submission still arrives.
2. **Binding.** Production: add `BOOKING_DB` pointing at `hci-scorecards`; leave `DB` alone. *Proof:* both names show in the Production bindings list.
3. **Check the existing settings.** `BOOKING_IP_SECRET` differs from Preview's; `GOOGLE_CALENDAR_ID` is the real calendar; the Turnstile widget (Jason) lists `heartcadence.com`, and `www.heartcadence.com` if used, in its hostnames. *Proof:* the names are present and the hostnames are confirmed by Jason.
4. **Privacy line for `?from=` and campaign tags.** The owner approves one sentence for `src/pages/privacy.astro` (proposed under "Campaign tags" above). Still open. *Proof:* the yes, recorded in the build log.
5. **The switch.** Change `PUBLIC_FEATURE_BOOKING` from `false` to `true` in Production, then redeploy (a Production build; the wording guard passes because the wording is approved). *Proof:* the build is green and the header "Book a call" button opens `/book-a-call/`.
6. **Live test.** Book one real time with a plus-tag email on heartcadence.com, then through `/book-a-call/?from=post-quantum`. *Proof:* the page shows Booked, the event is on the calendar with a Meet link, and the confirmation email, Google's invitation and the owner notice arrive. Cancel the test event afterwards.
7. **If anything fails:** set `PUBLIC_FEATURE_BOOKING` back to `false` (or delete it) and redeploy at once (see "How to unwind"). *Proof:* every "Book a call" button is the Google link again, in a new tab, and `/book-a-call/` shows the Google link.

## Draft emails (for the owner to approve; plain text, no attachments)
Visitor, subject `Your call with Heart Cadence Inc.: Wednesday, December 9, 2026, 9:00 a.m. to 9:30 a.m. Eastern Time`:

    Hello Test Person,

    Your promotional free call with Heart Cadence Inc. is booked.

    When: Wednesday, December 9, 2026, 9:00 a.m. to 9:30 a.m. Eastern Time
    Video link: https://meet.google.com/...

    What to expect
    - (the four points on the page)

    Good to have ready
    - (the three points on the page)

    If you need to change the time or cancel, reply to this email or write to info@heartcadence.com.
    Your booking reference is hcb...

    Heart Cadence Inc.
    Brantford, Ontario

Owner notice, subject `New booking: Test Person, Wednesday, December 9, 2026, 9:00 a.m. to 9:30 a.m. Eastern Time`: lines `Name:`, `Company:`, `Email:`, `When:`, `Video link:`, `Came from:`, then `Campaign tags:` when there are any (a tagged visitor's answers line reads "not asked"),  (the landing page, or "the booking page directly"), the answers ("not asked" for a landing-page visitor), `Booking reference:` and a reply hint. Google also sends the visitor its own calendar invitation, so a visitor receives two messages. The owner chose to keep both (2026-12-07): our email explains the call, and Google's invitation puts it in their calendar.

## Failure behaviour
Every failure is JSON, never a bare 500, and the page offers "email us at info@heartcadence.com". Calendar not set up or token refused: slots 503. Database missing: 503. Turnstile down or secret missing: 503 (fails closed). Emails fail: the booking still stands, the page says the email could not be sent, and the row records why. Google fails at create: row `failed`, slot freed, visitor told to email. To free a slot after deleting an event by hand, set that row's `status` to `cancelled`.

## How to unwind
1. **Switch the flag off** (unset the Production variable, then redeploy). Every "Book a call" button and the `/book-a-call/` page return to the Google appointment link, and the API answers 404. Nothing else is needed for a pause. A test proves the buttons follow the switch both ways.
2. To remove the code, squash-revert this PR on `dev`. To re-adopt after a revert, revert the revert; the Production flag stays off until the owner flips it.
3. **What survives a revert**: the `bookings` table (in the scorecard databases) and every booked call, which must still be honoured (they are also on the Google calendar); the Google grant (Calendar scopes) on the refresh token; the Turnstile widget; the Pages settings. A revert removes the code only.
4. Removing the data is a separate, deliberate step, not run by any PR. Export first (`wrangler d1 export hci-scorecards --remote --table bookings --output bookings.sql`; `[CONFIRM]` the `--table` flag; without it the export also holds the scorecard leads and must be handled as lead data; keep it off synced folders), then drop the table, only after the owner agrees: `DROP TABLE bookings;` on each database. **Never** drop, delete or restore the database itself to remove bookings: it holds the scorecard leads. If it is dropped, a later revert-of-the-revert will not recreate it (nothing tracks applied migrations); run `0001_init.sql` again by hand.
5. Do not revoke the Google grant: Gmail for the scorecard uses it. Deleting the Calendar scopes means re-minting the token.

## Known debt and limits
- **Shared dev database** (KB-294). Preview's `DB` and `BOOKING_DB` point at `pipeline-db-dev`, which the dev copies of the other HCI apps also use. The website's tables there are `scorecards_submissions` and `scorecards_bookings`: Preview sets `TABLE_PREFIX` = `scorecards_` and `functions/_lib/table-prefix.js` adds it. Production sets none. To run a migration or retention file on dev, add the prefix to its table and index names first. This replaces the mentions of `hci-scorecards-dev` above.
- **Shared database** (decided 2026-12-06 to keep 2 of the 10 free D1 databases). D1 has no table-level permissions, so booking code *could* read or write the scorecard table `submissions`; only review and a test (`tests/booking/shared-db.test.ts`, which fails if any booking code or migration names it) stand in the way. A Time Travel restore of `hci-scorecards` rolls back bookings too (their calendar events stay), so export `bookings` first and re-enter newer bookings afterwards. Retiring the scorecards database means moving `bookings` first. Preview test bookings sit next to scorecard test rows. Rule kept: booking never uses another feature's table.
- The D1 daily row limits are per Cloudflare account and, since 1 September 2026, hard failures on the Free plan: a heavy job in another project can stop booking until midnight UTC.
- `functions/_lib/booking/gmail.ts` copies the send logic in `functions/api/scorecard.ts` (text only). Temporary: delete it and import the shared helper when `src/lib/server/gmail.ts` exists.
- Flag off keeps `/book-a-call/` byte-identical, but `package.json` gains the `test:booking` script and `src/headers/index.ts` gains one line.
- Not proven against real Google: Meet link creation, free/busy on a Workspace calendar, the 409 paths. The tests use a fake Google. Prove each once in Preview.
- Free tier: a booking uses about 4 D1 writes and 6 outbound calls; the slot list uses one D1 read and, at most every 20 seconds per instance, one free/busy call.

## Run the tests
`npm run test:booking`. A real local D1 in memory, a fake Google, Gmail and Turnstile, dummy values only, one test file at a time (a stray `workerd` after a hung run holds the state: stop it first). To try the Functions in the Wrangler dev server without a config file: build with the flag and a test site key, then `wrangler pages dev dist --d1 BOOKING_DB=<any-id> --persist-to <folder> --binding PUBLIC_FEATURE_BOOKING=true ...`. Never place a `wrangler.toml` in the project root.

## Hosts (who takes a booking)
Today there is one host. The data model is ready for more: every booking records a `host_id`, and the double-booking index is per host. Settings: leave `BOOKING_HOSTS` unset for one host named `default`. Or set `[{"id":"host-a","calendarId":"...","notifyTo":"...","busyCalendarIds":["..."]}]` in a Pages variable (never in the repo). `id`: lower-case letters, digits, hyphens; do not rename it while bookings are active. `notifyTo` falls back to `BOOKING_NOTIFY_TO`, `NOTIFY_TO`, then `GMAIL_SENDER`. `busyCalendarIds`: other calendars of the same person that also block times; they are read in the same single free/busy call (host plus extras at most 50 calendars). The event is created on `calendarId` only.
Every listed calendar must be shared with the booking mailbox (free/busy at least; "make changes to events" for `calendarId`). A calendar Google cannot read fails the booking safely (503), never "free".
More than one host in the list is refused (503 `not_set_up`) until the pick rule is built. That next piece must: choose the first free host in list order; try the next free host when a claim hits the per-host index; make the retry probe tell "not found" from "error" and never switch host on an error; set `host_id` when a failed row is reactivated; and check held rows per host in the slot list. `[CONFIRM]` with the owner: are all hosts in one Google Workspace that allows this sharing, and does a Meet link get created on a calendar the booking mailbox does not own?

## Placeholder guard `[CONFIRM]`
A build with the flag on, `CF_PAGES_BRANCH` equal to `main`, and unapproved wording, questions or privacy paragraph fails on purpose. This assumes the Production branch of the Pages project is `main` `[CONFIRM with the owner in the dashboard]`; if it is another branch the guard does not fire there.
