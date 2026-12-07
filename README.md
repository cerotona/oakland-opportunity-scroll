# Opportunist

Opportunist helps students find internships, jobs, scholarships, camps, and volunteer opportunities. The current presentation build includes the swipe feed, Match Chat, native student accounts, and TeacherDesk. See the [pilot checklist](docs/native-pilot.md) for what remains before a live student launch.

## Legacy prototype notes

The sections below describe earlier prototypes unless labeled as the current release. The pilot uses Opportunist email and password, not ChatGPT sign-in.

A phone-first opportunity feed for Oakland students ages 14–19. Students can scroll through scholarships, internships, jobs, and a student loan guide; save opportunities; get profile-based recommendations; write application drafts; and track their progress. Teachers can share opportunities with linked students. The feed loops from the last card back to the first.

## Student features

- Sign in with ChatGPT and create a student profile with age, grade, interests, and GPA. Weighted GPAs above 4.0 are accepted.
- Browse curated opportunity cards and open the official source for current eligibility and deadlines.
- Swipe through a five-step student loan guide covering borrowing, interest, federal loan types, the FAFSA, aid offers, and repayment. It links to Federal Student Aid and does not recommend a lender or collect loan applications.
- Opt into a one-to-one inbox. Students exchange separate connection codes, accept requests before chatting, and can block or report a contact. Profile data and email are not shown to peers.
- Build an editable application draft from the student's own answers, then save it to their account. The writing guide is deterministic and does not use an AI model or submit applications.
- Track an opportunity from interest through offer or closure, with a personal deadline and next-step notes.

## Safety and data limits

The peer inbox is optional, text-only, and limited to student accounts. It limits message length, request volume, connection count, and message rate. Reports block the conversation and save a report record, but there is currently no live moderation or staff review screen. Student identities are self-declared. Users should only connect with people they know and should not share sensitive information in messages. Deleting an account removes its student data; disabling the inbox removes its connections and messages.

Opportunity listings are curated pointers to official sources, not live vacancy data. Students should confirm dates, age rules, pay, and application details on the linked source.

## Development

Requires Node.js 22.13 or newer. Install dependencies with `npm run install:ci`, then run `npm run dev`. Local sign-in is simulated at `/signin-with-chatgpt?return_to=/feed.html`; hosted sign-in is handled by Sites. Build with `npm run build`. Run unit tests with `node --test tests/*.test.mjs` and type checking with `npx tsc --noEmit`.

The app stores accounts, messages, drafts, and tracker entries in the Sites D1 database. The schema is in `db/schema.ts` and migrations are in `drizzle/`. When adding a migration to a local Worker preview, build first, then apply each pending SQL file in order with Wrangler's local D1 execute command. Production migrations are applied by the Sites publish workflow.

The Sites project ID and D1 binding are recorded in `.openai/hosting.json`. Publish with the Sites source repository and version workflow; do not commit local `.sites-runtime/`, `.wrangler/`, or credentials.

## Sponsored feed pilot (unpublished)

Build the self-contained, no-login demo with `node scripts/build-sponsor-demo.mjs Opportunity_Scroll_Preview.html`.
The demo contains a fictional advertiser. The production list in `public/sponsor-pilot.js` is intentionally empty, so it serves no ads unless a reviewed campaign is explicitly added. A campaign requires an approved advertiser name, title, description, offer, HTTPS destination, and start and end timestamps no more than 30 days apart. Only the unfiltered Explore feed shows a paid card, after the second regular listing. Regular listing order stays the same. Sponsor cards do not access student profile data. No click telemetry, payments, or advertiser accounts are included.

## Location search

Explore filters accept a city, a supported region, or Remote. Searches run only in the current browser session: no GPS, account changes, or analytics. Results are limited to known locations in the local catalog; no external jobs search runs. Multi-site programs show the location caveat on the card.

- [UCSF SSRP placement FAQ](https://summerstudents.ucsf.edu/frequently-asked-questions-0)
- [Berkeley Lab 2027 hybrid and virtual placements](https://k12education.lbl.gov/programs/high-school/experiences-in-research/einr-mentoring)
- [Kaiser Permanente Northern California program information](https://kplaunch.kaiserpermanente.org/high-school-program/)

## Find my fit

The student-facing matcher shortlists up to three entries from the catalog. It recognizes common categories, locations, pay preferences, interests, age, and open-now requests. It can refine a search in follow-up messages; Start over clears the session. Grades measure fit with the supplied criteria rather than ranking a provider or promising eligibility. It uses rules, not an external model, and does not send or store student messages.

## Counselor posting and school GPA sharing

Apply the pending D1 migration `0005_counselor_posting.sql` through the Sites publishing workflow. No posting roles or school memberships are pre-granted. An operator must populate `counselor_access` using a verified Sites authenticated user ID, a random public handle of 8–80 alphanumeric/hyphen characters, a display label approved for public use, and the role `counselor` or `admin`. A teacher sign-up does not grant posting permission. Approved counselors publish or archive their own listings; approved posting admins can archive any listing. Explore and Following show unexpired, unarchived posts; Following is private to the signed-in student.

GPA sharing is opt-in, separate from Following, and only for an individually selected counselor. The operator must verify and assign the same canonical `school_id` to the student and the counselor in `verified_school_memberships`; self-reported residence and email domain never grant access. Change or remove memberships promptly when someone transfers or leaves. Use a new grant after changing school membership (remove affected `gpa_shares` when membership changes). Posting admin status alone cannot read GPA. The counselor view exposes only shared current self-reported GPA and weighted/unweighted type paired with a reference code. It does not expose student email or names. Confirm the school’s enrollment verification and consent process before enabling this on a public deployment.

## Public browse-only beta

The beta release branch packages **static files only**. Run `npm run build` to build the exact release in `dist/`. Its catalog and Match Chat share one availability module. The release includes only confirmed open applications with original, uniquely assigned provider media. Rows from older cycles and duplicate application links do not ship. The private source spreadsheet and student details are not included. A date label is not proof that applications are still open: verify official sources before updating the structured status.

The beta offers optional top-level Sites sign-in and ships no account or student data APIs, no GPA, no peer inbox, no counselor roles, and no sponsor tracking. The server-backed prototype can still be developed on the earlier `opportunity-scroll-refresh` branch. Do not publish that branch as the browse beta. The beta does not delete or migrate the existing production database. Re-enabling account features requires a separately scoped launch review.

## Native Opportunist accounts

The email-account candidate is separate from the open-listing beta and has not been published. Build it with `npm run build`. It serves the same open-only feed plus `/account.html`. Browsing requires no account. The Worker allowlists the public beta assets and serves only `/api/scroll-account/*`; the legacy school-data, GPA-sharing, counselor, and inbox APIs remain disabled.

**Flow:** enter an email → open a one-time email link → choose a password → open the role-specific dashboard. Returning users sign in with email and password. A password reset goes through the same verified email and revokes existing sessions. Only password and session-token hashes are stored, and the cookie is Secure/HttpOnly. The app rate-limits account requests and never accepts ChatGPT credentials. The production account API fails closed until mail and origin settings are configured.

Before launch, apply `drizzle/0006_scroll_email_accounts.sql` `drizzle/0007_scroll_student_profiles.sql`, and `drizzle/0008_scroll_teacherdesk_inquiries.sql` through the Sites migration workflow. Confirm the intended site uses public access so the hosting platform does not put a ChatGPT sign-in screen in front of the app. Configure:

- `SCROLL_ACCOUNT_ORIGIN`: exact public HTTPS origin, with no path or trailing slash.
- `SCROLL_RATE_SECRET`: a unique random secret of at least 32 characters.
- `SCROLL_MAIL_API_KEY`: the Resend sending API credential.
- `SCROLL_MAIL_FROM`: a verified sender on the configured domain.

Validate on the hosted runtime with a controlled test address: receive the verification email, set a password, sign in again after reload, receive a reset email, reset the password, and sign out. The tests use a fake sender and do not send real emails.

### Student and teacher dashboards

- **Students** can skip onboarding or save grade, age band, graduation year, self-reported GPA, career interests, and internship preferences. No exact birth date is collected. All inputs are optional; profiles are editable and removable from the student dashboard. The account owner is the only app user who can read or write the profile itself. A student can separately choose to send a snapshot of their grade, age range, and career interests on one inquiry. GPA, email, and graduation year are not in that snapshot or sent to the matcher.
- **Teachers** pick Teacher at sign-in and must verify ownership of an email individually approved by the operator. A teacher’s account can create and delete its own opportunity drafts. Drafts are **not** published to the feed, and teachers cannot view student profiles or GPAs.
- Add a lowercase, trimmed email to `scroll_verified_teachers` only after confirming the teacher’s school role. Do not provision based on a domain alone. Remove the entry to revoke dashboard access; authorization is checked on every request. No approval UI ships, and mail verification alone cannot grant teacher access.
- The standalone account preview uses sample accounts only. It sends no emails or data and keeps any edits only until closed or refreshed. Generate it with `node scripts/build-account-preview.mjs /path/to/preview.html`.

## TeacherDesk inquiry inbox

Emari’s inquiry, searchable catalog, and 30-second refresh are adapted to the native email-account Worker. Only approved teachers can generate an invitation code, view their own inbox, and mark an inquiry reviewed. Only signed-in students can send or withdraw inquiries, using a code the teacher gave them and an opportunity in the verified-open catalog. The inbox has no peer messaging, teacher replies, unsolicited recommendations, or GPA sharing. Inquiries stop appearing after 90 days and expired rows are cleaned when new inquiries are sent. Withdrawing cannot undo a message already read. The old ChatGPT-login inbox and self-declared teacher roles are not merged into this release, and no historical student data is imported.

## Integrated feed review

The integrated branch brings Emari’s three-tab navigation, search range, Like, and Share into the release UI. For You filters the verified open catalog by optional age, category, typed city, and the chosen range. Following is for providers, not school counselors, and likes and follows stay in this browser only. Share uses the provider’s official application URL, so links work without an Opportunist account. The email-account backend stays separate from those local preferences.
