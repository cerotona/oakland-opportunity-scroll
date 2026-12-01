# Oakland Opportunity Scroll Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and privately publish a mobile-first opportunity feed for Oakland youth ages 14–19.

**Architecture:** A static HTML/CSS/JavaScript app. Curated opportunity records are embedded in JavaScript. Browser localStorage stores saved card IDs. No backend or user account.

**Tech Stack:** HTML, CSS, JavaScript, Node.js syntax checks.

**Spec:** `docs/superpowers/specs/2026-12-01-oakland-opportunity-scroll-design.md`

## Global Constraints

- All opportunity links point to official providers.
- Uncertain deadlines say `Check source`.
- Filtering and saving work without account creation.
- The layout works on narrow mobile screens and desktop.

## Review Focus

- Unsupported ages should yield an empty state or matching results, never irrelevant cards.
- Missing localStorage access should leave the feed usable.
- A changed provider page should remain the final source of truth.
- Keyboard users need reachable filters, saved control, details, and links.
- Small screens need readable text and buttons with adequate touch area.

---

### Task 1: Curated content and feed

**Files:** `dist/index.html`, `dist/styles.css`, `dist/app.js`.

**Interfaces:** Opportunity objects provide `id`, `title`, `type`, `ages`, `organization`, `status`, `url`, `summary`, `eligibility`, `nextStep`, and `checked`.

- [ ] Create sourced opportunity records and card rendering.
- [ ] Add vertical feed and responsive styling.
- [ ] Verify JavaScript syntax and local HTTP response.

### Task 2: Controls and trust details

**Files:** `dist/app.js`, `dist/index.html`, `dist/styles.css`.

**Interfaces:** Filters use age and type; saved IDs use `localStorage` key `oakland-opportunity-saved-v1`.

- [ ] Add age/type filters and saved-only view.
- [ ] Add save control and details dialog.
- [ ] Verify keyboard and touch interactions in browser.

### Task 3: Publication

**Files:** `.openai/hosting.json`, site source repository.

- [ ] Package the exact pushed source.
- [ ] Save and deploy privately.
- [ ] Confirm the production URL and deployment status.
