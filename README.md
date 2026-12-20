# Profreach

A professor outreach tracker for grad school applications. Track professors, draft personalized emails with AI, chat about research strategies, and manage your application pipeline — all in one place.

Built with Next.js 16, TypeScript, Tailwind CSS v4, shadcn/ui, and Google Gemini.

## Features

- **Professor Dashboard** — Add, search, filter, and sort professors by application status, research area, or country
- **AI Professor Lookup** — Enter a name and university, and Gemini (with Google Search grounding) finds their info, research areas, and recent papers
- **Professor Detail Pages** — Edit professor info, track application/hiring status, manage research area tags
- **AI Email Drafting** — Generate personalized cold outreach, follow-up, thank you, or inquiry emails using your profile + professor context
- **Research Chat** — Floating chat bubble (like Messenger) scoped to each professor, with streaming responses and automatic memory extraction
- **Smart Memory** — AI automatically extracts insights from chat conversations; you can also add, edit, search, and delete memories manually
- **Profile Management** — Store your academic info, research interests, skills, and publications
- **Resume Parsing** — Upload a PDF resume and let Gemini extract and populate your profile
- **Document Manager** — Upload and categorize documents (resume, SOP, transcripts, writing samples)
- **Data Export/Import** — Full JSON backup and restore of all your data
- **Dark Mode** — System preference detection + manual toggle
- **Client-Side Storage** — Core app data is stored in localStorage, uploaded documents are stored in IndexedDB, and API keys stay in your browser storage

## Getting Started

1. Install dependencies:

```bash
pnpm install
```

2. Configure Clerk keys in `.env.local`:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
CLERK_SECRET_KEY=YOUR_SECRET_KEY
```

Production AI routes fail closed unless a shared Upstash Redis rate limiter is
configured. The Vercel Upstash integration supplies `KV_REST_API_URL` and
`KV_REST_API_TOKEN` automatically. For a manually managed Upstash database, add
the variables below. Local development uses an in-memory limiter when neither
credential pair is configured. If a configured database is unreachable (for
example, archived by Upstash for inactivity), the routes keep working and fall
back to a per-instance in-memory limiter.

```bash
UPSTASH_REDIS_REST_URL=YOUR_UPSTASH_REST_URL
UPSTASH_REDIS_REST_TOKEN=YOUR_UPSTASH_REST_TOKEN
```

3. Run the app:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Tests

Run the unit and API contract tests:

```bash
pnpm test
```

The Playwright suite includes an authenticated Clerk dashboard check. Use Clerk
development-instance keys and an existing test user's email:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=YOUR_TEST_PUBLISHABLE_KEY \
CLERK_SECRET_KEY=YOUR_TEST_SECRET_KEY \
E2E_CLERK_USER_EMAIL=test-user@example.com \
pnpm test:e2e
```

The authenticated test is skipped when these credentials are not configured.

## Gemini API Key

AI features require a Google Gemini API key. You can get one for free:

1. Go to [Google AI Studio](https://aistudio.google.com/apikey)
2. Sign in and click "Create API Key"
3. Paste it in the app's Settings page or the banner that appears at the top

Your key is stored in your browser's localStorage and sent with each AI request to this app's API routes, which then call Google Gemini. The app does not persist your key server-side.

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org) (App Router, Turbopack)
- **Language**: TypeScript
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com)
- **AI**: [Google Gemini 3.6 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash) via `@google/genai`
- **Fonts**: IBM Plex Sans / Mono / Serif
- **Storage**: localStorage + IndexedDB (documents), with custom event-driven reactivity (`useSyncExternalStore`)

## Project Structure

```text
app/
  page.tsx                    # Public landing page (redirects signed-in users to /dashboard)
  dashboard/page.tsx          # Authenticated dashboard
  professor/[id]/page.tsx     # Professor detail
  profile/page.tsx            # Profile + documents + memory
  settings/page.tsx           # API key configuration
  export/page.tsx             # Data export/import
  api/gemini/                 # API routes (lookup, email, chat, memory, resume)
proxy.ts                      # Clerk middleware and route protection
components/
  dashboard/                  # Stats, professor list, cards, filters, add dialog
  professor/                  # Info panel, email drafts, floating chat, tag input
  profile/                    # Profile form, resume upload, documents, smart memory
  settings/                   # API key management
  export/                     # Export/import controls
  layout/                     # Sidebar, app shell, API key banner
  ui/                         # shadcn/ui components
lib/
  types.ts                    # All interfaces and enums
  storage.ts                  # localStorage state + shared persistence helpers
  document-db.ts              # IndexedDB storage for uploaded documents
  gemini.ts                   # Gemini client helpers
  constants.ts                # Status colors, labels, defaults
hooks/
  use-storage.ts              # useSyncExternalStore hook for reactive localStorage
  use-debounce.ts             # Debounce hook for search
```
