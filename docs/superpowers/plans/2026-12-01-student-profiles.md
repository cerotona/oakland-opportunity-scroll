# Student Profiles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add signed-in student profiles and personalized opportunity ordering to Oakland Opportunity Scroll.

**Architecture:** Migrate the static Site to the Sites Vinext Worker starter. Keep the existing feed as a static page served from `public/`; use a protected `/api/me` route backed by D1 for profile and saved cards. Client-side ranking explains matches without hiding other cards.

**Tech Stack:** Vinext, TypeScript, Drizzle/D1, existing HTML/CSS/JavaScript feed.

**Spec:** `docs/superpowers/specs/2026-12-01-student-profiles-design.md`

## Global Constraints

- Keep the Site owner-private and preserve its project ID.
- All profile reads and writes use the authenticated Site user ID, never client-supplied identity.
- GPA is optional; age is 14–19; grade is 9–12 or recent graduate.
- No school name, birth date, address, phone, or sensitive background fields.
- Existing opportunity details and source links remain available.

## Review Focus

- Anonymous API calls return 401 without reading or writing records.
- Invalid or oversized profile input returns 400.
- One user cannot access another user's record.
- First-time users see onboarding; returning users see the feed.
- Ranking does not hide opportunities and never guarantees eligibility.

---

### Task 1: Profile validation and matching

**Files:** `public/profile.js`, `public/profile.test.mjs`.

- [ ] Write failing tests for age/grade/GPA validation and match ordering.
- [ ] Implement minimal validation and match explanations.
- [ ] Run tests and verify all pass.

### Task 2: Account storage API

**Files:** `db/schema.ts`, `app/api/me/route.ts`, `drizzle/*`, `.openai/hosting.json`.

- [ ] Define a user-owned profile record including saved opportunity IDs.
- [ ] Implement GET, PUT, DELETE with server-side authenticated identity.
- [ ] Generate migration and verify build.

### Task 3: Onboarding and feed integration

**Files:** `public/feed.html`, `public/app.js`, `public/styles.css`, `app/page.tsx`, `app/layout.tsx`.

- [ ] Make first sign-in show the profile form; make returning sign-in show the feed.
- [ ] Save edits and saved cards through `/api/me`.
- [ ] Show “Why this matches” and profile editing without removing source details.
- [ ] Verify mobile browser flow with local mock sign-in.

### Task 4: Publication

- [ ] Package the exact pushed source.
- [ ] Deploy to the same private Site and confirm the URL.
