# Opportunity Scroll pilot launch

Candidate: `opportunity-scroll-integrated`. The current public release is separate. This candidate retains guest browsing and uses Opportunity Scroll email/password authentication, not host sign-in. Start with a school-approved teacher and adult-controlled test accounts before inviting students.

## Deployment checklist

1. From a trusted Sites workspace, use `npm run build`, `node scripts/check-hosted-package.mjs`, and the Worker smoke test. The build includes the ordered SQL in `dist/drizzle`; hosted Sites applies it during deployment. Never seed real names or email addresses in SQL migrations, the Git repo, or a preview.
2. Keep `SCROLL_SIGNUP_MODE=pilot`. Accounts fail closed if the mode is omitted or set to anything other than `pilot` or `open`. The feed still works without account configuration. In pilot mode, only exact approved addresses can start or complete signup, reset a password, sign in, or reuse a session. Existing broad teacher permissions do not carry into the pilot.
3. Set these variables in the Site's production settings before deploying:
   - `SCROLL_ACCOUNT_ORIGIN`: exact HTTPS origin, no trailing slash.
   - `SCROLL_RATE_SECRET`: random secret (at least 32 characters).
   - `SCROLL_MAIL_FROM`: sender address on a verified sending domain.
   - `SCROLL_MAIL_API_KEY`: sending-only Resend key, stored as a secret.
   - `SCROLL_PILOT_TEACHER_EMAILS` and `SCROLL_PILOT_STUDENT_EMAILS`: comma-separated lists of exactly approved addresses, stored as secrets. Use individually verified adult-controlled test accounts first. Only the teacher list grants TeacherDesk in pilot mode. Removing an address and redeploying denies existing sessions on the next request.
4. A project owner needs to verify a domain or sender subdomain they control in Resend and enter the generated secret directly in Site settings. Never put the key into chat or Git. No school domain or school email sender should be used unless the school authorizes it.
5. After configuring the sender, verify the following with approved test addresses and made-up profiles: receive the signup message, set a password, return by email/password without ChatGPT, sign out and reset the password, then send and review one inquiry. Confirm an unlisted account does not gain app access and GPA/email are not attached to the inquiry.
6. Before inviting actual students, the school should approve who may use TeacherDesk, what profile data is collected, retention and deletion practices, and who handles student support. Do not switch to `open` just to work around an invite or delivery issue. Private staging may require platform sign-in for the owner; that is not a student deployment.

If rollout must pause, set `SCROLL_SIGNUP_MODE=closed` and redeploy the same release. Guest browsing stays up; account endpoints close. Do not delete or detach the production database to roll back.
