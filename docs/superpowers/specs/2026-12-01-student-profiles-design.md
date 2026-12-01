# Student profiles and personalized feed design

## Intent
Make Oakland Opportunity Scroll feel more like a personalized short-form feed. After signing in, an Oakland student ages 14–19 completes a short profile, then swipes through scholarships and internships ordered by likely fit.

## Proposed first version
- Keep the existing ChatGPT sign-in. The site remains owner-private while this is built; public access for students requires a later, explicit access change.
- On first sign-in, show a short profile form before the feed. Required: age (14–19), grade (9–12 or recent graduate), Oakland residency, unweighted GPA (0.0–4.0), and interests chosen from a small set. GPA can be marked “prefer not to say” so students can still browse.
- Optional: preferred opportunity type (scholarships, internships, or both). Do not ask for school name, date of birth, address, phone number, income, immigration status, foster status, or justice involvement.
- Store the profile and saved opportunity IDs in a Site database under the Site-specific authenticated user ID. Allow students to edit or delete their profile and saves.
- Rank cards using age, grade, interests, and opportunity type. Show a plain-language “Why this matches” explanation. Do not hide other cards or promise eligibility; provider criteria remain authoritative.
- Keep the existing vertical swipe feed, details view, official source links, and last-checked dates.

## Privacy and access
Only the signed-in student can read or change their profile. Server routes enforce ownership using the authenticated user ID. No profile data appears in URLs, logs, or third-party links. Under-18 ChatGPT users need parent or guardian permission under OpenAI’s terms.

## Approaches
Chosen working approach after the user's “keep going”: use Sites’ existing ChatGPT sign-in and its D1 database, which keeps identity and profile storage within the Site. Alternative: build separate email or phone login through an outside identity provider; that adds account recovery, security, and service setup.

## Open decision
Public access requires a separate, explicit access change. Build and verify this version privately first.
