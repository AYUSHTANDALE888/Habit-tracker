# HabitFlow — Comprehensive Project Audit Report

**Audit Date:** December 26, 2026  
**Repository:** `c:\VIBECODE\Habit-tracker`  
**Audit Mode:** Strictly read-only inspection and non-destructive build/lint/probe verification (zero application files or `server/prisma/dev.db` records modified).

---

## 1. Executive Summary

HabitFlow is a clean, thoughtfully structured full-stack habit-tracking web application built on React 19 + TypeScript + Vite + Tailwind CSS v4 on the frontend and Express 5 + TypeScript + Prisma 6 + SQLite on the backend. Core CRUD workflows, HTTP-only cookie JWT authentication, user-scoped ownership checks on habits/completions, responsive navigation, light/dark neutral-graphite themes, and restrained Framer Motion micro-interactions are all implemented end-to-end against a real SQLite database (`server/prisma/dev.db`).

However, a deep technical, security, data-integrity, and UX audit identified **29 concrete issues** across security, analytics math, concurrency, deployment configuration, accessibility, and performance:

- **Most Urgent Risks (P0/P1):**
  1. **Tracked SQLite database in Git (`server/prisma/dev.db`)**: Contains local account records and password hashes (`git ls-files` confirms it is tracked; `.gitignore` ignores `.env` but not `*.db`).
  2. **Insecure/broken Docker & production cookie/CORS wiring (`docker-compose.yml`, `client/nginx.conf`, `server/src/app.ts`)**: `client` on `:8080` lacks a `/api` proxy, calls `http://localhost:3000/api` cross-origin, and is rejected with an HTML `500` stack-trace error because `CLIENT_ORIGIN` is omitted and Express lacks an error handler.
  3. **Missing auth rate limiting, security headers (`helmet`), session revocation on logout/password change, and stale JWT user validation** (`server/src/app.ts`, `server/src/controllers/auth.ts`, `server/src/middleware/auth.ts`).
  4. **Permissive `avatarUrl` URL scheme (`javascript:` / `data:` accepted by Zod)** in `server/src/controllers/auth.ts#L70`.
  5. **Analytics & date-correctness bugs**: `getCohortRetention` ignores client `?today` and mixes server local time with UTC `createdAt`; consistency denominators in `StatsPage.tsx` and `analytics.ts` penalize newly created habits and mix inactive habits' completions with active-habit denominators; `toggleCompletion` permits completing arbitrary future dates.
  6. **Concurrent optimistic update race conditions** in `Dashboard.tsx` and `WorkforcePage.tsx`, plus **missing Axios `401` expiry handling** in `client/src/lib/api.ts`.
  7. **Accessibility & WCAG contrast failures**: Dark `--accent-on-teal` (`4.23:1`), dark/light `--text-muted` on subtle/card surfaces (`4.1:1–4.45:1`), `9–14px` heatmap buttons (`grid-cols-16`) on 320px–390px viewports, missing `Tab` focus trap / focus return in `ConfirmDialog`, and `role="status"` used on error banners.

---

## 2. Project Architecture

### Technology Stack Verified in Repository

| Layer | Package / Tool | Verified Version | Evidence |
|---|---|---|---|
| Root Workspace | npm workspaces + `concurrently` | `^8.2.2` | `package.json` |
| Frontend Core | `react`, `react-dom`, `react-router-dom` | `^19.2.0`, `^19.2.0`, `^7.13.0` | `client/package.json` |
| Frontend Build / TS | `vite` (`npm:rolldown-vite@7.2.5`), `typescript`, `eslint` | `7.2.5`, `~5.9.3`, `^9.39.1` | `client/package.json`, `client/tsconfig.app.json` |
| Styling & Icons | `tailwindcss` (`@tailwindcss/postcss`), `lucide-react`, `clsx`, `tailwind-merge` | `^4.1.18`, `^0.563.0`, `^2.1.1`, `^3.4.0` | `client/package.json`, `client/src/index.css` |
| Motion & Charts | `framer-motion`, `recharts`, `date-fns`, `axios` | `^12.33.0`, `^3.7.0`, `^4.1.0`, `^1.13.4` | `client/package.json` |
| Backend Core | `express`, `typescript`, `zod`, `dotenv` | `^5.2.1`, `^5.9.3`, `^4.3.6`, `^17.2.4` | `server/package.json` |
| Database / ORM | `prisma`, `@prisma/client` (SQLite provider) | `^6.19.2`, `^6.19.2` | `server/package.json`, `server/prisma/schema.prisma` |
| Auth & Crypto | `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `cors` | `^9.0.3`, `^3.0.3`, `^1.4.7`, `^2.8.6` | `server/package.json` |

### Structural Assessment

- **Frontend (`client/src/`)**: Entry point `main.tsx` mounts `<App />` (`App.tsx`), wrapped in `<MotionConfig reducedMotion="user">`, `<BrowserRouter>`, `<AuthProvider>`, and `<ThemeProvider>`. Public-only routes (`/login`, `/register`) and protected routes (`/`, `/habits`, `/habits/:id`, `/stats`, `/board`, `/settings`, `/profile`) render cleanly inside `Layout.tsx`.
- **Backend (`server/src/`)**: Clean separation across `config/env.ts`, `lib/prisma.ts`, `lib/dates.ts`, `middleware/auth.ts`, `routes/*.ts`, and `controllers/*.ts`. `app.ts` isolates the Express app cleanly from `index.ts` server binding.
- **Workspace / Repo Quirks**:
  - Both `client/package.json#L17` and `server/package.json#L24` contain a circular self-dependency `"habit-tracker-root": "file:.."`.
  - Root `tsconfig.json` references `./client` and `./server`, though builds are run individually via `package.json#L7`.
  - Stale / template artifacts remain in Git: `client/errors.txt` (old TypeScript error output referencing a deleted `CreateHabitModal.tsx`), `client/components.json` (unused shadcn config pointing to non-existent `src/lib/utils` and `src/hooks`), `client/README.md` (default Vite template README), and unused starter SVGs (`client/public/vite.svg`, `client/src/assets/react.svg`).
  - `server/prisma/` lacks a `migrations/` directory despite `server/prisma.config.ts#L9-L11` configuring `migrations.path: "prisma/migrations"`.

---

## 3. Functional Audit (Page by Page)

| Page / Route | Status | Evidence & Findings |
|---|---|---|
| **Login** (`/login`, `client/src/pages/Login.tsx`) | **Fully functional** (minor ARIA & 401 gap) | Validates non-empty email/password, toggles password visibility, calls `POST /api/auth/login`, sets httpOnly cookie, redirects to `/`. Dev-only `Fill demo account` is safely gated behind `import.meta.env.DEV` (`#L165`). Uses invalid `role="tablist"` / `<span role="tab">` (`#L72-L92`). |
| **Register** (`/register`, `client/src/pages/Register.tsx`) | **Fully functional** (minor validation/ARIA gap) | Validates name, non-empty email, password `>= 6`, calls `POST /api/auth/register`. Note: client does not validate email syntax before submitting (`type="email"` with `noValidate` on `#L120`), relying on server Zod error instead; shares invalid `tablist` markup (`#L81-L101`). |
| **Dashboard** (`/`, `client/src/pages/Dashboard.tsx`) | **Partially functional** (race & half-wired color/icon) | Loads `/habits` and `/analytics/ledger?today=...`. Quick-add habit creation, completion toggling with optimistic UI, rollback on API failure, 7-day dot strip, and 3 metric cards work against real backend data. **Issues:** (1) rapid concurrent toggles across multiple habits race and can wipe each other out (`#L120-L172`); (2) selected `Marker color` (`newHabitColor`, `#L41`) is saved to DB but never displayed on Dashboard rows; (3) 7-day consistency ignores `habit.createdAt`. |
| **Habits** (`/habits`, `client/src/pages/HabitsPage.tsx`) | **Partially functional** (missing archive & icon UI) | Create habit, 3 one-click `QUICK_TEMPLATES`, inline name editing (`PUT /api/habits/:id`), Analytics navigation, and `ConfirmDialog`-guarded deletion (`DELETE /api/habits/:id`) all work cleanly. **Issues:** (1) cannot edit marker color after creation; (2) `icon` saved on templates (`#L18-L20`) is never rendered anywhere; (3) backend supports `isActive: false` archiving, but UI exposes no archive/restore flow (only permanent delete). |
| **Habit Analytics** (`/habits/:id`, `client/src/pages/HabitAnalytics.tsx`) | **Fully functional** (minor date/grid caveats) | Loads `/habits/:id`, `/analytics/:id/stats?today=...`, `/analytics/:id/heatmap?today=...`. Displays streaks, total completions, success rate, Recharts 30-day bar chart, and 16-week grid. **Caveat:** `today` (`#L144`) is captured per render; `grid-cols-16` (`#L314`) compresses below 14px width on mobile; `successRate` compares UTC `habit.createdAt` against client local `todayStr`. |
| **Habit Board** (`/board`, `client/src/pages/WorkforcePage.tsx`) | **Partially functional** (race, future dates, week lock) | Displays current Monday–Sunday grid via `/completions/weekly?date=...` and toggles cells via `/completions/toggle`. **Issues:** (1) `togglingKey` (`#L27`) tracks only one cell at a time, allowing concurrent clicks on other cells to unlock the first and race on stale `completions` closure (`#L71`); (2) allows toggling future days later in the week (no date ceiling); (3) no navigation to previous/next weeks. |
| **Statistics** (`/stats`, `client/src/pages/StatsPage.tsx` & `Analytics11.tsx`) | **Partially functional** (metric math & cohort timezone bugs) | Range switcher (`7` / `14` / `30` days), 3 metric cards, Recharts bar chart, 16-week heatmap, and cohort retention table (`Analytics11.tsx`) all consume real backend data. **Issues:** (1) `rangeConsistency` (`#L79-L81`) uses current `activeHabits * timeRange` even for brand-new habits, while `rangeCompletions` includes completions from inactive habits; (2) `Analytics11.tsx#L24` calls `/analytics/cohort-retention` without `?today`, and backend calculates cohorts in server local time (`analytics.ts#L283-L370`); (3) mobile `grid-cols-16` squeeze (`#L308`). |
| **Profile** (`/profile`, `client/src/pages/ProfilePage.tsx`) | **Partially functional** (no avatar editor, metric caveats) | Displays profile header, inline `fullName` edit (`PUT /api/auth/profile`) syncing immediately to `AuthContext` and sidebar, `Your Activity` (5 metrics), `Recent Activity` timeline, and `Personal Information` without password/security controls. **Issues:** (1) `overallConsistency` excludes inactive habits whereas `totalHabitsCreated` and `totalCompletions` include them; `totalHabitsCreated` only reflects non-deleted habits; (2) no UI exists to set/remove `avatarUrl` even though rendering code exists in `ProfilePage.tsx#L142` and `Layout.tsx#L162`; (3) error alerts use `role="status"` instead of `role="alert"` (`#L199`). |
| **Settings** (`/settings`, `client/src/pages/SettingsPage.tsx`) | **Fully functional** (minor UX/security caveats) | Theme switcher (`Warm White` / `Charcoal` persisted in `localStorage`), JSON ledger export (`/api/auth/export`), Account Security password-change form (`/api/auth/password`) with visibility toggles & validation, and Session logout (`/api/auth/logout`). **Issues:** (1) changing password does not revoke existing JWTs (`auth.ts#L235-L262`); (2) `passwordStatus` and `status` error banners use `role="status"` (`#L135`, `#L239`). |

---

## 4. Authentication and Security Audit

### Checklist Verification (Prompt Section 2)

1. **Can a user register successfully?** Yes (`POST /api/auth/register` in `server/src/controllers/auth.ts#L87-L117`).
2. **Are duplicate email registrations prevented?** Yes, normalized lowercase email lookup + SQLite `@unique` constraint returns `409 Conflict` (`auth.ts#L58, L91-L95`), though `P2002` race is not explicitly mapped to `409` if two simultaneous requests race past `findUnique`.
3. **Are passwords hashed securely?** Yes, `bcryptjs` (`^3.0.3`) with cost factor `10` (`auth.ts#L97, L256`).
4. **Does login reject incorrect credentials?** Yes, returns uniform `401 Invalid email or password` for both missing user and wrong password (`auth.ts#L124-L133`). Note subtle user-enumeration timing difference when `!user` skips `bcrypt.compare`.
5. **Are JWT tokens signed with a secure secret?** Conditionally: `env.ts#L13-L24` requires `JWT_SECRET` in `production`, **but** falls back to hardcoded `DEV_JWT_FALLBACK` (`habitflow-dev-only-jwt-secret-change-in-production`) whenever `NODE_ENV !== 'production'` (even if someone forgets `NODE_ENV=production`). Furthermore, `server/.env` contains a real local secret (untracked), while `.env` supplies Docker Compose.
6. **Are cookies configured correctly?** Mostly (`httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `maxAge: 7 days`, `secure: NODE_ENV === 'production'` in `auth.ts#L12-L20`). **Caveat:** Setting `NODE_ENV=production` over plain HTTP in Docker (`http://localhost:8080` -> `http://localhost:3000` or LAN HTTP) sets `Secure`, preventing non-localhost HTTP cookies from being stored.
7. **Does logout clear the authentication cookie?** Yes (`res.clearCookie('token', getClearCookieOptions())` in `auth.ts#L148-L151`), **however** the JWT remains cryptographically valid until its 7-day `exp` if stolen prior to logout.
8. **Does refreshing the browser preserve a valid session?** Yes (`AuthContext.tsx#L43-L65` calls `GET /api/auth/me` with `withCredentials: true` on mount while showing `<SessionSplash />`).
9. **Are protected pages inaccessible without authentication?** Yes, `<ProtectedRoute>` redirects to `/login` when `!user` (`App.tsx#L26-L33`), and all API routers except `/api/auth` public endpoints mount `authenticateToken`.
10. **Can an expired session be handled correctly?** Partially: `middleware/auth.ts#L35-L37` returns `401 Invalid or expired session`, **but** `client/src/lib/api.ts` has no `401` response interceptor, so mid-session expiry leaves stale `user` in `AuthContext` and renders error banners inside the app shell rather than redirecting to `/login`.
11. **Can one user access another user's information?** No confirmed IDOR found: `habits.ts`, `completions.ts`, and `analytics.ts` verify `habit.userId === req.user!.id` or scope `where: { userId: req.user!.id }` (verified across all endpoints).
12. **Is password changing properly authenticated?** Partially: `PUT /api/auth/password` requires `authenticateToken` and verifies `currentPassword` against `user.passwordHash` (`auth.ts#L250-L254`), **but** does not rotate/revoke existing JWTs issued before the password change (`#L257-L262`).

### Additional Security Findings (Prompt Section 7)

- **No rate limiting (`express-rate-limit`)** on `/api/auth/login`, `/api/auth/register`, or `/api/auth/password` (`server/src/app.ts`, `server/src/routes/auth.ts`).
- **No security headers (`helmet`)** (`server/src/app.ts`): Missing `X-Content-Type-Options: nosniff`, `X-Frame-Options` / CSP `frame-ancestors`, and `Referrer-Policy`.
- **Unhandled Express error HTML/stack leakage**: Confirmed in live test probe (`task-630`): sending an unauthorized `Origin: http://localhost:8080` to `GET /health` returned `HTTP 500 text/html` exposing the server stack trace (`C:\VIBECODE\Habit-tracker\server\dist\app.js:24:18`).
- **Permissive `avatarUrl` validation**: Verified via Node test against `zod@4.3.6` — `z.string().trim().url()` accepts `javascript:alert(1)` and `data:text/html,<script>alert(1)</script>`. Should restrict to `https:`/`http:` protocols only.
- **Verbose Zod validation payload returned to clients**: Auth and resource controllers return `issues: error.issues` (`auth.ts#L111, L140, L183, L265`, `habits.ts#L57, L88`, `completions.ts#L58`), leaking internal email regexes and schema constraints (verified in `task-630` `badZod` probe).
- **Secrets & `.gitignore` check**: `.env` and `server/.env` are ignored by `.gitignore` and `server/.gitignore` and are **not** in `git ls-files`. However, `server/prisma/dev.db` **is** tracked in Git, exposing local user emails and bcrypt password hashes in repository history.

---

## 5. Database and API Audit

### Schema & Integrity (`server/prisma/schema.prisma`)

- Models: `User` (`#L10-L21`), `Habit` (`#L23-L33`), `Completion` (`#L35-L46`).
- Unique & index constraints: `User.email @unique`, `Completion @@unique([habitId, date])`, `@@index([userId, date])`, `@@index([habitId])`.
- Findings:
  1. **Missing `onDelete: Cascade`** on `Habit.user` (`#L26`), `Completion.habit` (`#L38`), and `Completion.user` (`#L40`). Deleting a `User` or orphaned DB operations will fail FK enforcement unless manually ordered in transactions.
  2. **Missing index on `Habit(userId, isActive)`** (`#L23-L33`): Every `getHabits` and `getLedgerSummary` filters `{ userId, isActive: true }` and orders by `createdAt desc`, causing full `Habit` table scans as rows grow.
  3. **Redundant `Completion.userId` (`#L39`)**: Denormalized alongside `habitId`; schema cannot enforce `Completion.userId === Habit.userId`, though controllers enforce it in application code.
  4. **No Prisma migrations folder**: Uses ad-hoc `db push` rather than versioned migrations (`server/prisma/migrations` does not exist).

### Complete Backend API Inventory

| Method | Endpoint | Auth | Request Body / Query | Response | DB Operations & Ownership | Error Handling |
|---|---|---|---|---|---|---|
| `GET` | `/health` | Public | — | `{ status: 'ok' }` | None (doesn't check DB connectivity) | Default Express |
| `POST` | `/api/auth/register` | Public | `{ email, password, fullName? }` | `201` `{ user }` + cookie | `user.findUnique`, `user.create` | Zod `400`, dup email `409`, `500` (no `P2002` catch) |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200` `{ user }` + cookie | `user.findUnique`, `bcrypt.compare` | Zod `400`, auth fail `401`, `500` |
| `POST` | `/api/auth/logout` | Public | — | `200` `{ message }` + clearCookie | None | None |
| `GET` | `/api/auth/me` | Cookie JWT | — | `200` `{ user }` | `user.findUnique({ where: { id: req.user.id } })` | Missing user `401` + clearCookie, `500` |
| `PUT` | `/api/auth/profile` | Cookie JWT | `{ fullName?, avatarUrl? }` | `200` `{ user }` | `user.update({ where: { id: req.user.id } })` | Zod `400` (weak URL check), `500` |
| `PUT` | `/api/auth/password` | Cookie JWT | `{ currentPassword, newPassword, confirmPassword }` | `200` `{ message }` | `user.findUnique`, `bcrypt.compare`, `user.update` | Zod `400`, same-pw `400`, wrong current `400`, `404`, `500` |
| `GET` | `/api/auth/export` | Cookie JWT | — | `200` JSON export bundle | `user.findUnique`, `habit.findMany`, `completion.findMany` scoped to `userId` | `404`, `500` |
| `GET` | `/api/habits` | Cookie JWT | — | `200` `Habit[]` | `habit.findMany({ where: { userId, isActive: true } })` | `500` |
| `GET` | `/api/habits/:id` | Cookie JWT | Param `id` | `200` `Habit` | `habit.findUnique` + `habit.userId === req.user.id` | `404`, `500` |
| `POST` | `/api/habits` | Cookie JWT | `{ name, icon?, color?, isActive? }` | `201` `Habit` | `habit.create` (`userId` from JWT; ignores `isActive` input) | Zod `400`, `500` |
| `PUT` | `/api/habits/:id` | Cookie JWT | Partial `{ name, icon, color, isActive }` | `200` `Habit` | `habit.findUnique` + ownership check + `habit.update` | Zod `400`, `404`, `500` |
| `DELETE` | `/api/habits/:id` | Cookie JWT | Param `id` | `200` `{ message }` | `habit.findUnique` + ownership + `$transaction([deleteMany completions, delete habit])` | `404`, `500` |
| `POST` | `/api/completions/toggle` | Cookie JWT | `{ habitId, date }` | `200` `{ completed, date }` | `habit.findUnique` + ownership + `$transaction(deleteMany / create)` | Zod `400`, `404`, `P2002` `200`, `500` |
| `GET` | `/api/completions` | Cookie JWT | `?date=YYYY-MM-DD` or `?start=...&end=...` | `string[]` (`habitId`) or `{ habitId, date }[]` | `completion.findMany({ where: { userId, ... } })` | Invalid/missing query `400`, `500` |
| `GET` | `/api/completions/weekly` | Cookie JWT | `?date=YYYY-MM-DD` (opt) | `{ habitId, date }[]` | `completion.findMany` Monday–Sunday range scoped to `userId` | Invalid date `400`, `500` |
| `GET` | `/api/analytics/overview` | Cookie JWT | `?today=YYYY-MM-DD` (opt) | Overview stats + 30d + heatmap | `habit.findMany({ userId })`, **unbounded** `completion.findMany({ userId })` | Invalid `today` `400`, `500` |
| `GET` | `/api/analytics/ledger` | Cookie JWT | `?today=YYYY-MM-DD` (opt) | Summary + per-habit streak & 7d array | `habit.findMany({ userId, isActive: true })`, **unbounded** `completion.findMany` | Invalid `today` `400`, `500` |
| `GET` | `/api/analytics/profile` | Cookie JWT | `?today=YYYY-MM-DD` (opt) | Summary + 12 timeline events | `habit.findMany({ userId })`, **unbounded** `completion.findMany` | Invalid `today` `400`, `500` |
| `GET` | `/api/analytics/cohort-retention` | Cookie JWT | None (ignores `today`) | `{ monthlyCohorts, weeklyCohorts }` | `habit.findMany({ userId })`, **unbounded** `completion.findMany` | `500` |
| `GET` | `/api/analytics/:id/stats` | Cookie JWT | Param `id`, `?today=...` | `{ totalCompletions, currentStreak, longestStreak, successRate }` | `habit.findUnique` + ownership + **all** completions for habit | `400`, `404`, `500` |
| `GET` | `/api/analytics/:id/heatmap` | Cookie JWT | Param `id`, `?today=...` | `Record<string, number>` | `habit.findUnique` + ownership + bounded 16w/YTD `completion.findMany` | `400`, `404`, `500` |

### Date, Time, and Analytics Correctness

1. **Cohort Retention Timezone & Reference-Date Bug (`server/src/controllers/analytics.ts#L275-L402`)**:
   - `getCohortRetention` ignores client `?today` and calls `const now = new Date()` (`#L283`), then converts UTC `habit.createdAt` into server-local `Date` objects (`#L289, L346`). When a user's timezone is ahead/behind the server or around month/week rollovers, P0 buckets and `elapsed` period counts diverge from the rest of the dashboard.
2. **UTC vs Local `habit.createdAt` Comparison (`analytics.ts#L52-L54`, `#L453-L459`)**:
   - `getHabitStats` and `getProfileActivity` compute `createdDateStr = toDateOnlyString(habit.createdAt)` (UTC calendar day) and compare it to client local `todayStr`. For a UTC-5 user creating a habit after 7:00 PM local time, `createdDateStr` is **tomorrow** relative to `todayStr`. `diffCalendarDaysInclusive` returns `0` (`task-630` confirmed `diffCalendarDaysInclusive('2026-12-27', '2026-12-26') === 0`), saved by `Math.max(1, ...)`, but `getCohortRetention` gets `maxElapsed = -1` and renders `retention: []` (missing P0!).
3. **Consistency Denominator & Inactive-Habit Mismatch (`StatsPage.tsx#L78-L81`, `analytics.ts#L214-L228, L179-L181, L450-L464`)**:
   - `StatsPage.tsx` divides `rangeCompletions` (which includes completions from `isActive: false` habits because `getOverview` queries `completion.findMany({ where: { userId } })`) by `activeHabits * timeRange`, regardless of each habit's creation date. Newly added habits therefore drag 14-day/30-day/7-day consistency far downward, while archived habits with recent completions inflate numerator without contributing to denominator.
4. **No Future-Date Guard on `toggleCompletion` (`completions.ts#L15-L55`) & `WorkforcePage.tsx#L224-L266`**:
   - Users can toggle completions on future dates (e.g., Sunday on the current Monday–Sunday board when today is Tuesday, or `2099-12-31` directly via API). Future completions outside today break streak intuition (`computeStreaksFromDateStrings` stops at `todayStr`/`yesterdayStr` for `currentStreak`, yet counts future consecutive runs toward `longestStreak`!).
5. **Unchecked `start > end` in `GET /api/completions` (`completions.ts#L75-L80`)**:
   - Only validates date format, returning `[]` silently instead of `400` if `start > end`.
6. **Note on `GET /api/completions` vs `WorkforcePage`**: `GET /api/completions?start=...&end=...` exists on backend (`completions.ts#L75`) and `/api/habits/:id` supports `isActive` (`habits.ts#L82`), neither used by the UI.

---

## 6. UI/UX and Design System Audit

- **Palette Adherence (`client/src/index.css#L50-L122`)**: The neutral graphite dark palette (`#292929` page, `#323232` card, `#242424` sidebar, `#303030` subtle, `#414141` borders, `#FDF6F6` text, `#388186` teal, `#A5E9E1` mint) and warm-white light theme are consistently tokenized via CSS custom properties. Typography (`Space Grotesk`, `Instrument Sans`, `Space Mono`) is applied cleanly across headers, body, and numeric counters.
- **Half-Implemented Habit Customization (`color` & `icon`)**:
  - `Dashboard.tsx#L252-L271` and `HabitsPage.tsx#L243-L262` let users choose a 5-color swatch (`Marker color`), and `HabitsPage.tsx#L17-L21` saves `icon` values on Quick Templates, yet `Dashboard` rows and `WorkforcePage` rows do not render either `color` or `icon`. Users cannot edit marker color during habit editing (`HabitsPage.tsx#L387-L423`).
- **Stale `today` across midnight**: `Dashboard.tsx#L47`, `WorkforcePage.tsx#L34`, `StatsPage.tsx#L56`, `HabitAnalytics.tsx#L144`, `ProfilePage.tsx#L48` compute `new Date()` inline during render; if kept open past midnight without state change, date headers/queries remain on yesterday until an unrelated re-render occurs.
- **Inline `<AlertCircle>` / Status Banner Duplication**: Status feedback boxes in `ProfilePage.tsx#L196-L217`, `SettingsPage.tsx#L131-L154` & `#L236-L258`, and `HabitsPage.tsx#L289-L302` duplicate markup instead of sharing a single `StatusBanner` component.

---

## 7. Performance Audit

1. **Large Initial Client Bundle (`846.57 kB` JS / `254.92 kB` gzip)**:
   - Confirmed via `npm run build --prefix client`: Vite emits `(!) Some chunks are larger than 500 kB after minification`.
   - Cause: `App.tsx#L7-L15` statically imports all 9 page components, pulling `recharts` (`StatsPage.tsx`, `HabitAnalytics.tsx`) into the initial entrypoint even for `/login` or `/`.
2. **Backend Unbounded Full-History Scans (`analytics.ts#L128, L208, L280, L418`)**:
   - `getLedgerSummary`, `getOverview`, `getCohortRetention`, and `getProfileActivity` fetch **every** `Completion` row ever created by the user via `prisma.completion.findMany({ where: { userId } })`.
   - Compounding this: `Dashboard.tsx#L162-L164` calls `GET /api/analytics/ledger` immediately after every single `POST /api/completions/toggle` click, repeating an unbounded full-table scan per checkbox click.
3. **Full Refetch on Every Route Transition (`Layout.tsx#L328`)**:
   - Wrapping `<Outlet />` in `<motion.div key={location.pathname}>` plus component-local `useState`/`useEffect` fetching causes every route change (`Dashboard` -> `Habits` -> `Dashboard`) to drop cached data, mount fresh, display `<LoadingState />`, and re-hit multiple API endpoints.
4. **External Font Network Dependency (`client/index.html#L9-L12`)**:
   - Relies exclusively on `fonts.googleapis.com` without local `@font-face` fallback, causing FOUT or fallback system fonts offline.

---

## 8. Accessibility & Responsiveness Audit

### Verified Contrast Measurements (`task-630` WCAG 2.1 Formula)

| Token Pair | Surface / Context | Ratio | WCAG AA (4.5:1 normal / 3:1 large) |
|---|---|---|---|
| `#FDF6F6` on `#388186` | Dark primary button (`Button` `variant="primary"`) | **4.23 : 1** | **FAIL** for normal `<18px` bold / `<24px` text (`text-xs`/`text-sm`) |
| `#929292` on `#323232` | Dark `text-muted` on `bg-card` (dates, hints, `TOTAL`, streak secondary labels) | **4.12 : 1** | **FAIL** for normal text (`text-xs`, `text-[11px]`) |
| `#929292` on `#303030` | Dark `text-muted` on `bg-subtle` (table headers, subtle panels) | **4.24 : 1** | **FAIL** for normal text |
| `#707070` on `#ECE9E9` | Light `text-muted` on `bg-subtle` (cohort `habits` col, muted hints) | **4.10 : 1** | **FAIL** for normal text |
| `#707070` on `#F5F2F2` | Light `text-muted` on `bg-sidebar` (sidebar plan label, `"Light"`) | **4.45 : 1** | **FAIL** for normal text |
| `#FDF6F6` on `#323232` | Dark `text-main` on `bg-card` | **12.02 : 1** | Pass (AAA) |
| `#BDBDBD` on `#323232` | Dark `text-secondary` on `bg-card` | **6.82 : 1** | Pass (AA) |
| `#A5E9E1` on `#323232` | Dark `accent-mint-text` on `bg-card` | **9.37 : 1** | Pass (AAA) |
| `#292929` on `#A5E9E1` | `accent-on-mint` on mint surface | **10.63 : 1** | Pass (AAA) |

### Structural & Keyboard Accessibility Issues

- **`ConfirmDialog` (`StateViews.tsx#L98-L180`)**: Moves initial focus to Cancel and handles `Escape`, but **does not trap `Tab` / `Shift+Tab`** inside the dialog (focus escapes to underlying page) and **does not restore focus** to the triggering delete button upon close. Also omits `aria-modal` portal isolation (`inert`/`aria-hidden` on background root).
- **Small Interactive Targets (`<24×24px` WCAG 2.2 Target Size)**:
  - `StatsPage.tsx#L308-L331` and `HabitAnalytics.tsx#L314-L337` render 112 interactive `<button>` cells in a 16-column grid (`grid-cols-16 gap-1.5`). At `320px` and `390px` viewports, cell widths shrink to roughly **`9–14px` wide × `20px` tall**, violating minimum target size and usability.
  - Color marker swatches (`Dashboard.tsx#L263`, `HabitsPage.tsx#L254`) are `h-5 w-5` (`20×20px`).
- **Invalid ARIA `tablist` (`Login.tsx#L72-L92`, `Register.tsx#L81-L101`)**: `<div role="tablist">` contains a non-interactive `<span role="tab">` and a `<Link role="tab">` without `aria-controls` or `role="tabpanel"` targets. Should use `<nav>` with links.
- **Error Live-Region Politeness (`ProfilePage.tsx#L199`, `SettingsPage.tsx#L135, L239`)**: Feedback banners set `role="status"` (polite) even when `type === 'error'`; errors should use `role="alert"`.
- **Dashboard 7-day dots hidden on `<640px` (`Dashboard.tsx#L460`)**: `.hidden.sm:flex` hides the 7-day history dots completely on mobile instead of wrapping compactly below the streak label.

---

## 9. Testing & Verification Results

All checks below were executed on **2026-12-26** against unmodified repository files (`git status` confirmed only `server/prisma/dev.db` had pre-existing untracked local state before this audit; zero mutations made).

| Check | Command | Outcome | Notes / Evidence |
|---|---|---|---|
| Frontend ESLint | `npm run lint --prefix client` | **PASSED** (`exit 0`) | 0 errors, 0 warnings. |
| Frontend TypeScript + Vite Build | `npm run build --prefix client` | **PASSED with warning** (`exit 0`) | `tsc -b && vite build` succeeded in `3.44s`. Generated `dist/assets/index-Dosv9Gwa.js` (`846.57 kB`, gzip `254.92 kB`), triggering Vite `> 500 kB` chunk warning. |
| Backend TypeScript Build | `npm run build --prefix server` | **PASSED** (`exit 0`) | `tsc` compiled `server/src` into `server/dist` cleanly. |
| Prisma Schema Validation (root) | `npx --prefix server prisma validate --schema server/prisma/schema.prisma` | **FAILED** (`exit 1`) | Failed with `P1012: Environment variable not found: DATABASE_URL` because Prisma CLI loaded root `.env` instead of `server/.env`. |
| Prisma Schema Validation (`server/`) | `Push-Location server; npx prisma validate` | **PASSED** (`exit 0`) | `The schema at prisma\schema.prisma is valid`. |
| Pure Date & Streak Boundary Checks | Node assertion script (`server/dist/lib/dates.js`) | **PASSED** (`DATE_CHECKS_PASS`) | Verified leap year (`2024-02-29` valid, `2025-02-29` invalid), year rollover (`2026-12-31 + 1d -> 2027-01-01`), Sun->Mon (`2026-12-27 -> 2026-12-21`), deduplicated yesterday-anchor streak, gap streak reset, and confirmed `diffCalendarDaysInclusive('2026-12-27', '2026-12-26') === 0` reverse-order hazard. |
| Zod `avatarUrl` Scheme Probe | Node assertion against `server/node_modules/zod` | **CONFIRMED BUG** | Confirmed `javascript:alert(1)` and `data:text/html,<script>alert(1)</script>` both pass `z.string().trim().url()`. |
| Read-only HTTP API Probes | Node `http` against `server/dist/app.js` on `127.0.0.1:0` | **CONFIRMED** | `/health` `200`; `/api/habits` unauth `401`; bad `/api/auth/login` `401`; invalid `/api/auth/register` `400` (with internal Zod regex in `issues`); `Origin: http://localhost:8080` returned `500 text/html` with stack trace. |
| Dependency Security Audit | `npm audit --prefix client` & `npm audit --prefix server` | **NOT COMPLETED** (`exit 1`) | Registry audit endpoint returned `403 Forbidden - POST /-/npm/v1/security/audits/quick ... not allowed by policy`. |
| Automated Browser / Viewport QA | Chrome DevTools MCP | **NOT EXECUTED** | `chrome_devtools` MCP server is unavailable in this environment; `1440px`/`1280px`/`768px`/`390px`/`320px` visual rendering and authenticated click-through require manual verification. |

---

## 10. Issue Register

| ID | Category | Severity | Affected file | Description | Evidence | Impact | Recommended fix |
|---|---|---|---|---|---|---|---|
| **AUD-01** | Security / Repo | **Critical** | `server/prisma/dev.db`, `.gitignore` | Local SQLite database containing user accounts and password hashes is tracked in Git. | `git ls-files` outputs `server/prisma/dev.db`; `git status --short` shows `M server/prisma/dev.db`. | Accidental commits leak local user credentials/emails and overwrite developers' databases. | Remove `server/prisma/dev.db` from git index (`git rm --cached`), add `*.db` / `*.db-*` to `.gitignore`, keep only `seed.ts`. |
| **AUD-02** | Infra / CORS / Cookies | **High** | `docker-compose.yml#L3-L18`, `client/nginx.conf#L1-L8`, `server/src/config/env.ts#L26-L38`, `server/src/controllers/auth.ts#L16` | Docker Compose exposes client on `:8080` and API on `:3000` with no Nginx `/api` proxy, no `VITE_API_URL`, and no `CLIENT_ORIGIN=http://localhost:8080`. | Live probe with `Origin: http://localhost:8080` triggered CORS rejection (`HTTP 500` HTML stack trace). | Docker deployment fails all API requests via CORS; `secure: NODE_ENV === 'production'` also breaks HTTP cookies off-localhost. | Add `/api` + `/health` `proxy_pass http://server:3000;` in `client/nginx.conf` so frontend & API share origin `:8080`. |
| **AUD-03** | Security | **High** | `server/src/app.ts#L12-L38`, `server/src/routes/auth.ts` | Missing rate limiting on auth routes, missing `helmet()` security headers, and missing JSON error middleware. | `app.ts` mounts only `cors`, `express.json`, `cookieParser`; CORS error probe returned Express default HTML `500` with stack trace. | Brute-force login/password guessing is unthrottled; CORS/runtime errors leak server file paths in HTML responses. | Add `helmet()`, `express-rate-limit` on `/api/auth/login`, `/register`, `/password`, and a centralized JSON error handler in `app.ts`. |
| **AUD-04** | Security / Auth | **High** | `server/src/controllers/auth.ts#L148-L165, L235-L271`, `server/src/middleware/auth.ts#L15-L38`, `server/prisma/schema.prisma#L10-L21` | Stateless 7-day JWTs cannot be revoked on `logout` or `changePassword`, and `authenticateToken` never checks DB user existence or token revocation version. | `changePassword` updates `passwordHash` without rotating cookie or incrementing a `tokenVersion`; `authenticateToken` only calls `jwt.verify()`. | Compromised cookies stay valid up to 7 days even after password change, logout, or account deletion. | Add `tokenVersion` integer to `User` (`schema.prisma`), embed in JWT, check in `authenticateToken`, and increment on password change (or maintain short-lived tokens + revocation). |
| **AUD-05** | Security / Validation | **High** | `server/src/controllers/auth.ts#L70`, `client/src/components/Layout.tsx#L164`, `client/src/pages/ProfilePage.tsx#L144` | `updateProfileSchema.avatarUrl` accepts dangerous URI schemes (`javascript:`, `data:`). | Verified with `zod@4.3.6`: `z.string().trim().url()` returned `true` for `'javascript:alert(1)'` and `'data:text/html,...'`. | API callers can store arbitrary non-HTTP schemes in `avatarUrl` rendered inside `<img>` tags. | Enforce protocol check via `.refine((v) => !v || /^https?:\/\//i.test(v))` or reject `avatarUrl` until avatar upload exists. |
| **AUD-06** | Security / Auth | **Medium** | `server/src/config/env.ts#L8, L13-L24`, `server/src/middleware/auth.ts#L24`, `server/src/controllers/auth.ts#L111` | `DEV_JWT_FALLBACK` activates whenever `NODE_ENV !== 'production'`; `jwt.verify` omits `algorithms: ['HS256']`; Zod returns raw `issues` arrays. | `badZod` HTTP probe returned Zod email regex internals in response JSON; `env.ts#L19` only throws when `NODE_ENV === 'production'`. | Weak secret risk if `NODE_ENV` is unset; leaks internal validation schemas to clients. | Fail closed unless `NODE_ENV === 'development'`, pin `algorithms: ['HS256']`, and omit raw `issues` regex internals in production responses. |
| **AUD-07** | Frontend / Auth UX | **Medium** | `client/src/lib/api.ts#L1-L36`, `client/src/context/AuthContext.tsx#L39-L99` | Missing Axios response interceptor for `401` responses. | `api.ts` creates `axios.create` without `interceptors.response`. | If a session cookie expires or is cleared in another tab, authenticated pages fail requests with error banners instead of redirecting to `/login`. | Intercept `401` responses (excluding `/auth/me` initial probe or handling via callback) to clear `AuthContext` user state and navigate to `/login`. |
| **AUD-08** | Date / Analytics Bug | **High** | `server/src/controllers/analytics.ts#L275-L402`, `client/src/components/Analytics11.tsx#L24` | `getCohortRetention` ignores client `?today`, uses server local clock (`new Date()`), and mixes UTC `createdAt` with local `Date()` constructors. | `analytics.ts#L283` (`const now = new Date()`); `#L289` & `#L346` construct local `Date`; `Analytics11.tsx#L24` omits `?today`. | Cohort buckets and `P0..+7` elapsed periods drift or produce `-1` (`retention: []`) across client/server timezones. | Accept and pass `?today=YYYY-MM-DD`, and perform all cohort month/week math consistently in UTC date-only strings or client-offset-aware bounds. |
| **AUD-09** | Date / Analytics Bug | **High** | `client/src/pages/StatsPage.tsx#L76-L82`, `server/src/controllers/analytics.ts#L52-L55, L179-L181, L214-L228, L450-L464` | Consistency denominators ignore `habit.createdAt`, compare UTC `createdAt` to local `todayStr`, and mix archived habits' completions with active denominators. | `StatsPage.tsx#L79`: `activeHabits * timeRange`; `analytics.ts#L207-L228` uses all `completions` with `activeHabitsCount`; `task-630` confirmed `diffCalendarDaysInclusive('2026-12-27','2026-12-26') === 0`. | New habits tank 7d/14d/30d consistency; negative-UTC-offset evening creations compare as created "tomorrow"; archived habits skew numerator. | Store or derive `createdDate` consistently, clamp habit eligibility to `[createdDate..today]`, and filter `getOverview` range completions consistently with `habits` scope. |
| **AUD-10** | Functionality / Data Integrity | **Medium** | `server/src/controllers/completions.ts#L15-L55`, `client/src/pages/WorkforcePage.tsx#L224-L266` | No guard prevents toggling completions on future dates. | `completionSchema` (`completions.ts#L17`) only checks `isValidDateOnly`; `WorkforcePage` renders clickable buttons for remaining days of the current week. | Future completions inflate `longestStreak`, `totalCompletions`, and consistency metrics. | Allow optional client `?today` bound or reject dates `> addDaysDateOnly(today, 1)` on API and disable future day buttons on `WorkforcePage` (`day.dateStr > todayStr`). |
| **AUD-11** | Concurrency / Bug | **High** | `client/src/pages/Dashboard.tsx#L120-L172`, `client/src/pages/WorkforcePage.tsx#L27, L66-L98` | Concurrent optimistic toggles on multiple habits/cells share stale closures and overwrite each other (`WorkforcePage` tracks single `togglingKey`). | `Dashboard.tsx#L124, L167` captures `previousLedger`; `WorkforcePage.tsx#L68, L71, L82` uses scalar `togglingKey` and `previousCompletions`. | Fast clicking two habits or two board cells causes rollback of item 1 to wipe item 2, or unlocks item 1 mid-flight. | Track per-item in-flight keys via `Record<string, boolean>`/`Set`, rollback only the failed item cleanly using functional state updaters (`prev => ...`), and coalesce refreshes. |
| **AUD-12** | Database Integrity | **Medium** | `server/prisma/schema.prisma#L23-L46` | Missing `onDelete: Cascade` on relations, missing `@@index([userId, isActive])` on `Habit`, and no `prisma/migrations/` directory. | `schema.prisma#L26, L38, L40` lack `onDelete: Cascade`; `Habit` has zero indexes (`#L23-L33`). | User deletion or out-of-band deletes risk FK violations/orphans; habit queries scan all rows; schema changes lack migration history. | Add `onDelete: Cascade`, add `@@index([userId, isActive])`, and initialize `prisma migrate dev`. |
| **AUD-13** | Performance | **High** | `server/src/controllers/analytics.ts#L128, L208, L280, L418`, `client/src/pages/Dashboard.tsx#L163` | All analytics endpoints load every lifetime `Completion` row for the user into JS memory; every checkbox click triggers a full-history rescan. | `analytics.ts#L128`: `prisma.completion.findMany({ where: { userId } })` with no date bound, called after every toggle (`Dashboard.tsx#L163`). | Latency and memory scale linearly with lifetime completion count `O(N_all_time)` on every interaction. | Bound `getOverview` heatmap queries by date window + `count()`, sort/limit `getLedgerSummary` scans, and let `/completions/toggle` return updated habit streak directly. |
| **AUD-14** | Performance | **Medium** | `client/src/App.tsx#L7-L15`, `client/src/components/Layout.tsx#L328` | Eager static imports produce an `846.57 kB` JS bundle (including Recharts on `/login`), and `<Outlet>` remounting refetches all page data on every tab click. | `vite build` output: `dist/assets/index-Dosv9Gwa.js 846.57 kB` (`>500 kB` chunk warning); `Layout.tsx#L328` keys wrapper by `location.pathname`. | Slower initial load on mobile and repeated loading flashes / duplicate API traffic on navigation. | Use `React.lazy` + `Suspense` for heavy routes (`StatsPage`, `HabitAnalytics`) and lift lightweight cache/SWR state across route transitions. |
| **AUD-15** | Accessibility / Contrast | **High** | `client/src/index.css#L66, L100, L103, L106` | Multiple foreground/background pairs fail WCAG 2.1 AA `4.5:1` for normal/small text. | Calculated in `task-630`: Dark `#FDF6F6`/`#388186` = `4.23:1`; Dark `#929292`/`#323232` = `4.12:1`; Dark `#929292`/`#303030` = `4.24:1`; Light `#707070`/`#ECE9E9` = `4.10:1`; Light `#707070`/`#F5F2F2` = `4.45:1`. | Primary dark buttons (`sm`/`md`) and `text-muted` timestamps/labels are harder to read for low-vision users. | Darken dark primary teal fill slightly (e.g. `#2E6E73` with `#FFFFFF` -> `>=5.2:1`) or adjust text, lighten dark `--text-muted` (`>=#A0A0A0`), and darken light `--text-muted` (`<=#5E5E5E`). |
| **AUD-16** | Accessibility / Mobile | **High** | `client/src/pages/StatsPage.tsx#L308-L331`, `client/src/pages/HabitAnalytics.tsx#L314-L337` | 16-column button heatmap (`grid-cols-16 gap-1.5`) shrinks interactive buttons to ~`9–14px` wide on `320px`/`390px` mobile screens. | Static math on `320px`/`390px` viewport minus `px-4`, `p-6`, and 15×`6px` gaps leaves `9.4px`–`13.8px` width per `<button>`. | Fails WCAG 2.2 Target Size (`24×24px`) and is nearly impossible to tap/inspect accurately on touch devices; row-major order also differs from calendar week columns. | Make the heatmap horizontally scrollable with fixed `24px`–`28px` cells or non-button grid cells with accessible summary/date selector on mobile. |
| **AUD-17** | Accessibility / Dialog | **Medium** | `client/src/components/ui/StateViews.tsx#L98-L180` | `ConfirmDialog` focuses Cancel and handles `Escape`, but lacks `Tab` focus-trapping and fails to restore focus to the opener on close. | `StateViews.tsx#L109-L120` attaches only `Escape` listener and never stores `document.activeElement` before opening. | Keyboard users pressing `Tab` inside the modal navigate into hidden page elements underneath. | Trap focus within dialog focusable elements and restore `previousFocusRef.current?.focus()` on close. |
| **AUD-18** | Accessibility / ARIA | **Medium** | `client/src/pages/Login.tsx#L72-L92`, `client/src/pages/Register.tsx#L81-L101`, `client/src/pages/ProfilePage.tsx#L199`, `client/src/pages/SettingsPage.tsx#L135, L239` | Auth switchers misuse `role="tablist"` / `role="tab"` without `tabpanel`s; Profile/Settings error banners use `role="status"` instead of `role="alert"`. | `Login.tsx#L74-L92` puts `<span role="tab">` next to `<Link role="tab">`; `SettingsPage.tsx#L239` uses `role="status"` even for `type === 'error'`. | Screen readers announce missing tab panels and fail to interrupt with urgent validation/API errors. | Replace `tablist` with segmented `<nav>` + `aria-current="page"`; use `role="alert"` when banner `type === 'error'`. |
| **AUD-19** | UI / Feature Gap | **Medium** | `client/src/pages/Dashboard.tsx#L252, L427`, `client/src/pages/HabitsPage.tsx#L17-L20, L387`, `client/src/pages/WorkforcePage.tsx#L215` | `Habit.color` picker is shown during creation (`Dashboard`, `HabitsPage`), and `Habit.icon` is seeded/templated, yet `Dashboard` & `WorkforcePage` ignore both and `HabitsPage` cannot edit `color` or `icon`. | `Dashboard.tsx#L398-L490` never reads `habit.color` or `habit.icon`; `HabitsPage.tsx#L164` only sends `{ name: trimmed }`. | Users pick a "Marker color" that disappears on Dashboard and Habit Board, creating misleading affordances. | Render a subtle color indicator on Dashboard/Habit Board rows, allow editing color in `HabitsPage`, or remove unused `icon` field until supported. |
| **AUD-20** | UX / Feature Gap | **Medium** | `client/src/pages/HabitsPage.tsx`, `server/src/controllers/habits.ts#L16, L82` | Backend supports archiving habits (`isActive: false`), but no UI exists to archive/restore habits — only permanent deletion (`deleteHabit`). | `getHabits` filters `isActive: true`; no UI toggles `isActive`; `deleteHabit` permanently deletes habit and all completions. | Deleting a seasonal habit destroys all historical completion/streak analytics permanently. | Add an Archive / Restore toggle in `HabitsPage` (and optional `?includeArchived=true` query in `getHabits`). |
| **AUD-21** | Security / Edge Case | **Low** | `server/src/controllers/auth.ts#L91-L104`, `server/src/controllers/habits.ts#L26-L40` | `register` lacks `P2002` catch for concurrent duplicate email requests; `getHabits`/`updateHabit` don't validate UUID format before DB query; malformed `JSON` returns Express HTML 400. | `auth.ts#L109-L115` only checks `ZodError`; `app.ts` has no `SyntaxError` JSON body handler. | Concurrent duplicate signups or malformed JSON payloads return `500`/HTML instead of clean `409`/`400` JSON. | Catch `P2002` in `register`, validate `:id` UUIDs via Zod, and add JSON syntax error middleware. |
| **AUD-22** | UX / Responsiveness | **Low** | `client/src/pages/Dashboard.tsx#L460`, `client/src/pages/Dashboard.tsx#L263` | Dashboard 7-day dots are completely hidden below `sm` (`640px`), and color swatch buttons are `20×20px` (`h-5 w-5`). | `Dashboard.tsx#L460` (`hidden sm:flex`), `#L263` (`h-5 w-5`). | Mobile users lose 7-day visual streak context on Dashboard; swatch targets sit under `24×24px`. | Wrap compact 7-day dots onto mobile row footer and enlarge color swatches to `h-6 w-6` (`24×24px`) with spacing. |
| **AUD-23** | UX / Reliability | **Low** | `client/src/App.tsx#L44-L92`, `client/src/pages/Dashboard.tsx#L47`, `client/src/pages/StatsPage.tsx#L56` | No React `ErrorBoundary` wraps the app/charts; `todayStr` in pages is computed only on render without midnight refresh. | `App.tsx` has no error boundary component; `Dashboard.tsx#L47` computes `const today = new Date()` at render time. | Uncaught Recharts/runtime errors crash the whole SPA; leaving a tab open across midnight won't auto-refresh `todayStr` until user interaction. | Add a top-level `ErrorBoundary` fallback UI and a `visibilitychange` / midnight timer hook for `todayStr`. |
| **AUD-24** | Code Quality / Hygiene | **Low** | `client/package.json#L17`, `server/package.json#L24`, `client/errors.txt`, `client/components.json`, `client/README.md`, `client/src/assets/react.svg`, `client/public/vite.svg` | Circular `"habit-tracker-root": "file:.."` workspace dependencies, unused template/debug files (`errors.txt`, `components.json`, starter SVGs), and Prisma root `.env` validation mismatch. | Read files verified `errors.txt` lists fixed TS errors; `npx --prefix server prisma validate` from root failed (`P1012`) due to root `.env`. | Confuses tooling/auditors and causes root-level Prisma commands to fail unless run from `server/`. | Remove circular `"habit-tracker-root"` entries and stale starter/log files; align root `.env` / docs or remove `errors.txt`. |
| **AUD-25** | Code Quality / DRY | **Low** | `client/src/pages/Dashboard.tsx#L20`, `client/src/pages/HabitsPage.tsx#L23`, `Login.tsx`, `Register.tsx`, `SettingsPage.tsx`, `ProfilePage.tsx` | Duplicated `ACCENT_COLORS`, duplicated password visibility toggle buttons, duplicated status banner markup, and duplicated `resolveTodayParam` / date utilities (`client` vs `server`). | Inspected identical color arrays (`Dashboard.tsx#L20` vs `HabitsPage.tsx#L23`) and identical alert/eye button blocks across 4 pages. | Increases maintenance drift when adjusting colors, status banners, or password inputs. | Extract `PasswordField` / `StatusBanner` UI primitives and shared `HABIT_COLORS` constant. |
| **AUD-26** | Functionality / Analytics | **Low** | `client/src/pages/WorkforcePage.tsx`, `server/src/controllers/completions.ts#L10` | Habit Board (`WorkforcePage`) is locked to the current week with hardcoded `/ 7` denominator and no week pagination (`Prev` / `Next` week). | `WorkforcePage.tsx#L36, L270` uses `today` week only and ` / 7`. | Users cannot review or backfill last week's Monday–Sunday completions on the Habit Board. | Add optional week-offset navigation querying `/completions/weekly?date=...` (capped at `today` for toggles). |
| **AUD-27** | Validation / UX | **Low** | `client/src/pages/Register.tsx#L35-L42`, `client/src/pages/Login.tsx#L27-L31`, `client/src/pages/HabitsPage.tsx#L107-L128` | Client forms use `noValidate` (on Login/Register/Settings) with minimal email/name feedback (e.g., Register allows invalid email format until server rejects; HabitsPage puts create-form errors in page-top `actionError` banner rather than inline near the form). | `Register.tsx#L35` checks only `!trimmedEmail`; `HabitsPage.tsx#L111` sets page-level `actionError` unlike `Dashboard.tsx#L99` (`createError`). | Inconsistent inline validation behavior between Dashboard quick-add and Habits create form. | Validate email format client-side on Register and render create errors inline inside the Habits create panel. |
| **AUD-28** | Fonts / Offline | **Low** | `client/index.html#L9-L12`, `server/src/app.ts#L36-L38` | Google Fonts load externally with no local fallback bundle; `/health` doesn't probe SQLite connectivity (`SELECT 1`). | `index.html#L10`; `app.ts#L36-L38` always returns `200 { status: 'ok' }`. | Offline/air-gapped users lose brand typography; container healthcheck cannot detect DB lock/failure. | Consider self-hosting `@fontsource` fonts and checking `prisma.$queryRaw\`SELECT 1\`` in `/health`. |
| **AUD-29** | UX / Feedback | **Low** | `client/src/components/Layout.tsx#L187-L195`, `client/src/pages/ProfilePage.tsx#L75-L83` | `ProfilePage` uses `setTimeout(..., 120)` for focus after opening edit form (fragile under `Collapse` animation / fast double clicks); `logout()` in `Layout.tsx` has no loading/disabled indicator during request. | `ProfilePage.tsx#L80`; `Layout.tsx#L189` triggers `void logout()` with no disabled state. | Slow network on logout allows repeated clicks; focus timing can miss on slow devices. | Track `loggingOut` state in `AuthContext`/button and focus via `onAnimationComplete` or `requestAnimationFrame`. |

---

## 11. Priority Roadmap

### P0 — Critical Security & Data Integrity
1. **AUD-01**: Untrack `server/prisma/dev.db` from Git and add SQLite DB globs to `.gitignore`.
2. **AUD-02**: Fix `client/nginx.conf` (`/api` & `/health` reverse proxy) and `docker-compose.yml` (`CLIENT_ORIGIN` / cookie compatibility) so containerized builds work securely.
3. **AUD-03 / AUD-04 / AUD-05**: Add `helmet()`, auth rate limiting, centralized JSON error handler (stop leaking stack traces), `avatarUrl` HTTP/HTTPS scheme restriction, and session/token revocation (`tokenVersion`) on logout & password change.

### P1 — Broken Core Logic, Concurrency & Correctness
4. **AUD-08 & AUD-09**: Fix `getCohortRetention` to respect client `?today` + UTC date math; fix consistency denominators (`StatsPage`, `getOverview`, `getLedgerSummary`, `getProfileActivity`) so newly created and archived habits calculate accurately across all timezones.
5. **AUD-11**: Fix concurrent optimistic update race conditions in `Dashboard.tsx` and `WorkforcePage.tsx`.
6. **AUD-10**: Disallow future-date habit completions on API and disable future week cells on `WorkforcePage`.
7. **AUD-07**: Add Axios `401` response interceptor to handle mid-session expiry cleanly.

### P2 — Important Usability, Performance & Accessibility
8. **AUD-15 & AUD-16**: Fix WCAG `4.5:1` contrast failures on dark `primary` button and dark/light `muted` text; fix `grid-cols-16` sub-24px button targets on mobile.
9. **AUD-17 & AUD-18**: Add `Tab` focus-trap + focus restoration to `ConfirmDialog`; fix Auth `tablist` semantics and `role="alert"` on error banners.
10. **AUD-12 & AUD-13**: Add `onDelete: Cascade`, `Habit(userId, isActive)` index, Prisma migrations, and bound `analytics.ts` queries by date instead of scanning full lifetime completion history on every toggle.
11. **AUD-14**: Split `StatsPage` / `HabitAnalytics` (`recharts`) with `React.lazy` to reduce the `846.57 kB` initial bundle, and stop destroying fetched state on tab changes.
12. **AUD-19 & AUD-20**: Render `habit.color` on Dashboard/Board (or allow editing color) and expose an Archive/Restore toggle for `isActive: false` habits.

### P3 — Polish, Hygiene & Enhancements
13. **AUD-21 – AUD-29**: Add React `ErrorBoundary`, `Error`/`409`/`SyntaxError` hardening, mobile 7-day dots on Dashboard, week pagination on Habit Board, DB ping in `/health`, DRY component extraction (`StatusBanner`, `PasswordField`), and repo cleanup (`client/errors.txt`, circular workspace refs).

---

## 12. Final Assessment

| Dimension | Score | Reasoning |
|---|---|---|
| **Architecture** | **7.5 / 10** | Clean separation between Express `app`/`routes`/`controllers`/`middleware` and React `context`/`ui`/`pages`. Penalized by missing `ErrorBoundary`, circular workspace refs, lack of route code-splitting, and broken `docker-compose`/`nginx` wiring. |
| **Functionality** | **7.5 / 10** | All major user flows (auth, habits CRUD, templates, completion toggles, board, stats, analytics, profile edit, password change, export, theme) work end-to-end with real SQLite persistence. Penalized by multi-click optimistic races, future-date toggles, unused `isActive` archive UI, and half-wired `color`/`icon` fields. |
| **Security** | **5.0 / 10** | Good foundations (`httpOnly` + `SameSite=Lax` cookies, `bcryptjs`, Zod schemas, strict user-ID ownership checks). Heavily penalized by `server/prisma/dev.db` tracked in Git, no rate limiting, no `helmet`, HTML stack-trace leaks on CORS error, unrevoked JWTs after logout/password change, and permissive `avatarUrl` URL validation. |
| **Database Integrity** | **6.5 / 10** | Good unique constraint `(habitId, date)` preventing duplicate daily logs and indexed `(userId, date)` lookups. Penalized by missing `onDelete: Cascade`, no `Habit(userId, isActive)` index, tracked `dev.db`, and absence of Prisma migrations. |
| **UI / UX** | **8.0 / 10** | Cohesive, restrained neutral-graphite + teal + mint aesthetic, consistent typography (`Space Grotesk`/`Instrument Sans`/`Space Mono`), purposeful Framer Motion transitions, and clear empty/loading/error states. Penalized by unrendered marker colors after selection, full-page skeleton flashes on navigation, and stale `today` across midnight. |
| **Performance** | **6.0 / 10** | Fast Vite build (`3.44s`), zero layout-thrashing animations, and `prefers-reduced-motion` support. Penalized by `846.57 kB` unsplit JS bundle (eager Recharts), full-history SQLite table scans on every analytics/toggle request, and refetching on every route switch. |
| **Accessibility** | **6.0 / 10** | Thoughtful `aria-label`s, `aria-pressed`/`aria-checked`, keyboard navigation, and `prefers-reduced-motion`. Penalized by verified WCAG `4.5:1` contrast failures (dark primary button `4.23:1`, muted text `4.1–4.45:1`), `9–14px` heatmap touch targets on mobile, missing `Tab` trap in `ConfirmDialog`, and `tablist`/`role="status"` misuse. |
| **Code Quality** | **7.5 / 10** | Strict TypeScript passes both client (`eslint .` 0 issues, `tsc -b`) and server (`tsc`). Penalized by analytics timezone/denominator inconsistencies, concurrent state bugs, leftover `client/errors.txt`, and minor duplicated UI/color constants. |

---

## 13. Post-Remediation Final Verification Addendum (December 29, 2026)

### Final Status Table (`AUD-01` – `AUD-29`)

| ID | Issue | Final Status | Evidence |
|---|---|---|---|
| **AUD-01** | SQLite database exposure | **FIXED AND VERIFIED** | `git ls-files server/prisma/dev.db` returns empty; `.gitignore` and `server/.gitignore` ignore `*.db` / `*.db-*`; local `dev.db` preserved (`4` users, `10` habits, `35` completions). Historical blobs remain on `origin/main` (see Git History Follow-up below). |
| **AUD-02** | Docker, Nginx & CORS | **FIXED — NOT FULLY VERIFIED** | `client/nginx.conf` proxies `/api/` and `/health`; `docker-compose.yml` sets `CLIENT_ORIGIN`, `COOKIE_SECURE`, `VITE_API_URL=/api`, and healthcheck; `client/src/lib/api.ts` defaults to `/api`; Express CORS `Origin: http://localhost:8080` verified. Release audit also fixed `server/Dockerfile` (`ARG DATABASE_URL=file:./dev.db` + copying `prisma.config.ts` and `prisma/` before `npm install` `postinstall`) and `server/.dockerignore` (ignoring `*.db`/`*.db-*`). **Docker CLI (`docker` / `docker compose`) is not installed on this host**, so runtime container build/boot could not run. |
| **AUD-03** | Backend security hardening | **FIXED AND VERIFIED** | Verified `helmet` headers (`x-content-type-options: nosniff`), auth rate limits (`429`), CORS `403` JSON, malformed JSON `400`, and sanitized `500` handler in `regression_verify.js`. |
| **AUD-04** | Authentication & session revocation | **FIXED AND VERIFIED** | `Session` model + `User.tokenVersion` deployed; verified logout revokes only the calling session (`401` reuse, other session stays `200`), and `changePassword` revokes prior sessions (`401`) while issuing a fresh valid session cookie. |
| **AUD-05** | Avatar URL validation | **FIXED AND VERIFIED** | Verified `javascript:alert(1)`, `data:text/html,...`, and `file:///etc/passwd` return `400`; `https://example.com/avatar.png` returns `200`. |
| **AUD-06** | JWT & validation hardening | **FIXED AND VERIFIED** | Verified `getJwtSecret()` throws outside explicit `NODE_ENV=development`; `HS256` pinned; Zod error payloads omit `issues` regex internals. |
| **AUD-07** | Expired session handling | **FIXED AND VERIFIED** | Verified in live Chrome (`task-996`): revoking the DB session and navigating to `/habits` triggers Axios `401` interceptor, redirects cleanly to `/login`, displays `"Your session expired or was revoked. Please sign in again."`, and clears `AuthContext` without loops. |
| **AUD-08** | Cohort retention & timezone correctness | **FIXED AND VERIFIED** | `Analytics11.tsx` sends `?today` & `?tzOffset`; backend computes pure UTC calendar cohort intervals; P0 (`100%`) and rollover math pass `regression_verify.js` and live Chrome cohort switching. |
| **AUD-09** | Analytics consistency calculations | **FIXED AND VERIFIED** | `computeCreationAwareConsistency` excludes pre-creation days and aligns numerator/denominator scope to active habits (`7d`/`14d`/`30d`/month/all-time); verified `100%` rate in `regression_verify.js` and live Dashboard/Stats views. |
| **AUD-10** | Prevent future-date completions | **FIXED AND VERIFIED** | Backend rejects `tomorrow` and `2099-12-31` (`400`); live Chrome QA verified future cells on Habit Board are disabled/locked. |
| **AUD-11** | Concurrent optimistic update races | **FIXED AND VERIFIED** | Verified rapid back-to-back 3-habit toggling on Dashboard (`3 / 3` persisted across reload), rapid Habit Board cell toggling, and concurrent `Promise.all` API toggles. |
| **AUD-12** | Database integrity | **FIXED AND VERIFIED** | Applied migrations `20261226000000_init` and `20261226110407_session_revocation_cascades_and_indexes` (`onDelete: Cascade`, `Habit(userId, isActive)` index); `npm run prisma:validate` and `migrate status` pass with zero lost records. |
| **AUD-13** | Analytics query performance | **FIXED AND VERIFIED** | Bounded `getOverview` queries + `count()`, active-only `getLedgerSummary`, `take: 15` timeline in `getProfileActivity`, and single-habit `habitSummary` returned by `POST /api/completions/toggle` verified. |
| **AUD-14** | Frontend bundle optimization | **FIXED AND VERIFIED** | Lazy route splitting + `queryCache.ts` cut main chunk from `846.57 kB` to `440.86 kB` (`BarChart` split to `328.42 kB` chunk); live multi-route navigation verified with zero errors. |
| **AUD-15** | WCAG colour contrast | **FIXED AND VERIFIED** | Verified all `13` updated light/dark token pairs meet `>= 4.5:1` WCAG AA contrast in `regression_verify.js` while retaining neutral graphite tones. |
| **AUD-16** | Mobile heatmap accessibility | **FIXED AND VERIFIED** | Fixed `.sr-only` containment + scrollable `min-w-[496px]` wrapper (`Panel` `min-w-0`); live Chrome measured `25×24px` heatmap buttons and zero overflow at `390px` and `320px`. |
| **AUD-17** | Accessible confirmation dialog | **FIXED AND VERIFIED** | Fixed `ConfirmDialog` `useEffect([isOpen])` focus-capture stability (`StateViews.tsx`) during live QA; verified `Tab`/`Shift+Tab` focus trap, `#root` `inert`+`aria-hidden`, `Escape` close, and focus return to triggering `Delete` button in Chrome. |
| **AUD-18** | ARIA & screen-reader corrections | **FIXED AND VERIFIED** | Verified auth `<nav>` `aria-current="page"`, `role="alert"` on error banners, and `role="dialog"` / `aria-modal="true"` live in Chrome DOM. |
| **AUD-19** | Habit colour & icon consistency | **FIXED AND VERIFIED** | Verified color dots & `HabitIcon` render on Dashboard, Habits, Board, and Habit Analytics, and edited color/icon persist across full Chrome reload. |
| **AUD-20** | Archive & restore habits | **FIXED AND VERIFIED** | Verified archiving moves habit to `1 ARCHIVED`, hides from active list across reload, preserves completions, and restoring returns habit cleanly (`3 ACTIVE`) in Chrome. |
| **AUD-21** | API validation & error handling | **FIXED AND VERIFIED** | Verified `P2002` catch, UUID param validation (`400`), malformed JSON `400`, and sanitized error payloads. |
| **AUD-22** | Dashboard mobile improvements | **FIXED AND VERIFIED** | Verified `21` compact mobile 7-day completion dots render cleanly on `390px` and `320px` Dashboard views with `0px` horizontal overflow and `24×24px` color swatches. |
| **AUD-23** | Error boundaries & date refresh | **FIXED AND VERIFIED** | `ErrorBoundary.tsx` wraps `App.tsx` and `useTodayString()` (`client/src/lib/useToday.ts`) schedules a `00:00:01` midnight timer plus `visibilitychange`/`focus` listeners. Controlled headless Chrome test (`aud23_verify.js` / `task-1045`) verified fake-clock rollover (`TUE · DEC 29` -> `WED · DEC 30` with automatic `today=2026-12-30` ledger refetch), `visibilitychange` sync (`THU · DEC 31`), and live `<ErrorBoundary>` crash fallback (`Something went wrong`, `Try again`, `Return to dashboard`) plus `Try again` recovery. |
| **AUD-24** | Repository cleanup | **FIXED AND VERIFIED** | Removed circular `"habit-tracker-root": "file:.."` entries, deleted verified-unreferenced `client/errors.txt`, `client/components.json`, `client/README.md`, `client/public/vite.svg`, and `client/src/assets/react.svg`, and fixed root `prisma:validate` / `prisma:migrate` scripts. |
| **AUD-25** | Component reusability | **FIXED AND VERIFIED** | Extracted shared `StatusBanner`, `PasswordField`, `HabitIcon`, `ColorSwatchPicker`, `colors.ts` (`HABIT_COLORS`, `HABIT_ICON_OPTIONS`, `isValidEmail`), and `queryCache.ts` invalidation helpers (`eslint .` & `tsc -b` pass). |
| **AUD-26** | Habit Board week navigation | **FIXED AND VERIFIED** | Verified `Prev` -> `Current week` buttons update board dates/range and `Next` disables on current week in Chrome. |
| **AUD-27** | Form validation improvements | **FIXED AND VERIFIED** | Verified inline empty/invalid email/wrong password errors live on Login, Register, Dashboard quick-add, Habits create form, and Settings password form. |
| **AUD-28** | Fonts & health checks | **FIXED AND VERIFIED** | Verified `document.fonts.status === 'loaded'` in headless Chrome with self-hosted `.woff2` assets (no Google Fonts links) and `GET /health` `SELECT 1` DB probe (`200 { status: 'ok', database: 'connected' }`). |
| **AUD-29** | Final UX reliability | **FIXED AND VERIFIED** | Verified Profile `Edit profile` post-animation focus lands directly in name input (`placeholder="Your display name"`), profile rename syncs to sidebar across reload, and sidebar/Settings Sign out flow completes cleanly. |

### Docker Verification Results

- Checked `docker`, `docker compose`, and `C:\Program Files\Docker\Docker\resources\bin\docker.exe`: **Docker is not installed** on this host, so `docker compose up --build` could not be executed. Static Dockerfiles, `docker-compose.yml`, `client/nginx.conf`, CORS, `/health`, and cookie environment logic were updated and backend HTTP behavior was verified directly via Node.

### Git History Exposure Follow-up (`server/prisma/dev.db`)

- **Exposure confirmed**: `git remote -v` points to `https://github.com/AYUSHTANDALE888/Habit-tracker.git` (`origin/main` at `9614623`). `git log --oneline --stat -- server/prisma/dev.db` shows `server/prisma/dev.db` (`40,960` bytes) was committed and pushed in `8b72780`, `70dc4e0`, and `ff33ca2` (all ancestors of `origin/main`).
- **Status**: `server/prisma/dev.db` is now removed from the Git index (`git ls-files server/prisma/dev.db` is empty) so future commits will not include it, **and history was NOT rewritten**.
- **Recommended next steps (requires explicit user approval)**:
  1. Rotate/reset any real user passwords that were stored in `server/prisma/dev.db` prior to commit `ff33ca2`.
  2. If the repository is public/shared and history must be scrubbed, run `git filter-repo --path server/prisma/dev.db --invert-paths` followed by `git push --force-with-lease origin main` (consequence: rewrites all commit SHAs on `main` and requires any collaborators/clones to re-clone or hard-reset).

### Files Deleted During Cleanup

- `client/errors.txt`
- `client/components.json`
- `client/README.md`
- `client/public/vite.svg`
- `client/src/assets/react.svg`

### Regression Suite Executed

- `npm run lint` (`client eslint .`): **PASSED (`exit 0`)**
- `npm run build` (`client tsc -b && vite build` + `server tsc`): **PASSED (`exit 0`)** (`index-DKtnM1T-.js` `440.66 kB`, `BarChart` `328.42 kB`, self-hosted `.woff2` fonts bundled)
- `npm run prisma:validate`: **PASSED (`exit 0`)**
- `node ...\regression_verify.js`: **PASSED (`exit 0`)** (WCAG contrast, UTC/TZ cohort & streak math, `/health`, `helmet`, rate limits `429`, CORS, JSON/UUID/Zod validation, session revocation on logout & password change, `avatarUrl` XSS checks, future-date rejection, archive/restore, concurrent multi-habit toggles, previous-week query, export, cascade cleanup, and `4`/`10`/`35` DB row preservation).

### Manual Browser Verification Instructions

Because `chrome_devtools` MCP automation is unavailable in this environment, verify these flows manually (`npm run dev` from repo root -> open `http://localhost:5173`):
1. **Docker topology (on a host with Docker)**: Run `JWT_SECRET=<random-secret> docker compose up --build`, open `http://localhost:8080`, register/login, confirm cookies work across refresh and `curl -H "Origin: http://evil.example" http://localhost:3000/health` returns HTTP `403` JSON.
2. **Expired session (`AUD-07`)**: Sign in, clear the `token` cookie in DevTools (or sign in elsewhere and change password), click any habit or navigate, and confirm redirect to `/login` displaying `"Your session expired or was revoked. Please sign in again."`.
3. **Concurrent toggles & Week Nav (`AUD-11`, `AUD-26`)**: Rapidly click 3+ habits on Dashboard and 3+ cells across different habits on Habit Board; confirm counts stay accurate; click `Prev` -> `Current week` on Habit Board and verify future days after today remain disabled.
4. **Habit customization, Archive/Restore & Forms (`AUD-19`, `AUD-20`, `AUD-27`, `AUD-29`)**: Create and edit a habit with a custom color and icon, confirm it renders on Dashboard/Board and survives refresh; archive it, confirm its completions remain in Analytics and restore works; test Profile `Edit profile` focus landing cleanly in the name field and Sign out button disabling during request.
5. **Responsive & Keyboard Accessibility (`AUD-16`, `AUD-17`, `AUD-18`, `AUD-22`, `AUD-23`)**: Inspect `1440px`, `1280px`, `768px`, `390px`, and `320px` in DevTools responsive mode (check mobile 7-day Dashboard dots and smooth horizontal scroll on 16-week heatmaps); open `Delete habit?` `ConfirmDialog`, press `Tab`/`Shift+Tab` to confirm focus traps inside the modal and returns to the Delete icon button on `Escape`.

---

## 14. Live Headless Chrome Browser QA Addendum (December 29, 2026)

**Test Environment:** Live Express backend (`http://127.0.0.1:3000`) + Vite dev server (`http://localhost:5173`) driven by real headless Google Chrome (`chrome.exe --headless=new`) over Chrome DevTools Protocol (`task-996`, `LIVE_QA_EXIT:0`). Database baseline (`4` users, `10` habits, `35` completions) was verified completely unchanged before and after QA.

### Pages & Fallback Routes Tested (10 / 10 Passed)

- **Login (`/login`)**: Password visibility toggle (`type="text"` <-> `"password"`), invalid email alert (`role="alert"`), wrong credentials feedback (`Invalid email or password`), and `<nav aria-label="Authentication mode">` navigation.
- **Register (`/register`)**: Active `aria-current="page"`, user creation persistence in SQLite, redirect to `/` (`Welcome back, QA.`), httpOnly cookie check (`!document.cookie.includes('token=')`), and session persistence across browser reload.
- **Dashboard (`/`)**: Quick-add autofocus & inline error (`Enter a habit name.`), marker color selection & rendering, rapid back-to-back completion across `3` habits (`3 / 3`, `100%`, `"All habits logged for today."`), undo (`2 / 3`), and reload persistence.
- **Habits (`/habits`)**: `Quick templates` (`Stretch 10 min`), inline create validation, inline edit of name + color + icon persisted across reload, `ConfirmDialog` `Tab` / `Shift+Tab` trap & `Escape` focus return, permanent delete, archive (`1 ARCHIVED`), and restore (`3 ACTIVE`).
- **Habit Analytics (`/habits/:id`)**: Metrics cards, Recharts container, and 112-cell 16-week grid.
- **Habit Board (`/board`)**: Color dots & `HabitIcon`, future day cell lock (`disabled`), rapid multi-cell toggles, and `Prev` / `Current week` navigation (`Next` disabled on current week).
- **Statistics (`/stats`)**: `7`/`14`/`30 days` chart switching, Recharts SVG rendering, `16-week consistency grid`, and `Habit adherence cohorts` (`Monthly` / `Weekly`, `% Active` / `# Habits`).
- **Profile (`/profile`)**: Overview header, `Your Activity` real metrics & `Recent Activity` timeline, post-animation autofocus into name input, and profile rename (`QA Lead`) synced to sidebar across reload.
- **Settings (`/settings`)**: `Warm White` <-> `Charcoal` theme persistence across reload, wrong current password error, valid password update, and JSON export (`Exported 3 habits`).
- **Custom 404 / Fallback (`*`)**: Unauthenticated navigation to `/non-existent-route-xyz` redirects cleanly through `/` to `/login`.

### User Journeys Tested (`8 / 8 Passed`)

1. Register -> persisted session reload -> Dashboard.
2. Dashboard rapid 3-habit completion & undo -> reload persistence.
3. Habits CRUD, quick template, color/icon edit, delete (`ConfirmDialog`), archive & restore -> reload persistence.
4. Habit Board week navigation (`Prev` / `Current week`) & cell toggling.
5. Profile edit & sidebar/reload persistence.
6. Theme toggle (`Warm White` / `Charcoal`), password change & JSON export.
7. Server-side session revocation (`revokedAt`) -> Axios `401` interceptor redirect to `/login` with notice (`"Your session expired or was revoked. Please sign in again."`).
8. Re-login using the updated password -> clean `Sign out` to `/login`.

### Viewport & Overflow Verification (`5 / 5 Viewports Passed, Zero Uncaught Exceptions / 5xx`)

| Viewport | Tested Routes | Horizontal Overflow (`scrollWidth > innerWidth`) | Verified Details |
|---|---|---|---|
| `1440×900` | `/`, `/habits`, `/stats`, `/board`, `/profile`, `/settings` | **0 routes** (`overflowers: []`) | Heatmap buttons `49×24px`; desktop sidebar active pill & theme controls crisp. |
| `1280×800` | `/`, `/habits`, `/stats`, `/board`, `/profile`, `/settings` | **0 routes** (`overflowers: []`) | Heatmap buttons `49×24px`; zero clipping or layout shift. |
| `768×1024` | `/`, `/habits`, `/stats`, `/board`, `/profile`, `/settings` | **0 routes** (`overflowers: []`) | Initial pass caught `/stats` `scrollWidth: 789 > 768` from `.sr-only` escaping `.grid-cols-16` -> **fixed & re-verified `753 <= 768`**. |
| `390×844` | `/`, `/habits`, `/stats`, `/board`, `/profile`, `/settings` | **0 routes** (`innerWidth === 390`) | Mobile nav drawer opens/closes cleanly; Dashboard shows `21` mobile 7-day dots; `/stats` heatmap buttons measure `25×24px`. |
| `320×568` | `/`, `/habits`, `/stats`, `/board`, `/profile`, `/settings` | **0 routes** (`innerWidth === 320`) | Mobile nav drawer, stacked metric cards, `/stats` `25×24px` scrollable heatmap, and forms render cleanly at `320px`. |

### Live Bugs Discovered & Fixed During Browser QA

1. **`ConfirmDialog` Focus Effect Clobbering (`client/src/components/ui/StateViews.tsx`)**: `useEffect` depended on `[isOpen, loading, onCancel]`, causing inline `onCancel` parent re-renders to re-run cleanup and overwrite `previousFocusRef`. **Fixed** by storing `onCancelRef` / `loadingRef` and scoping lifecycle strictly to `[isOpen]`; verified `Tab`/`Shift+Tab` trap and `Escape` focus return in Chrome.
2. **`/stats` Tablet Overflow & Mobile Viewport Widening (`client/src/pages/StatsPage.tsx`, `HabitAnalytics.tsx`, `Panel.tsx`, `Layout.tsx`, `Analytics11.tsx`)**: Unpositioned `.sr-only` spans inside `<button>` + unconstrained flex panel widths pushed `/stats` to `789px` at `768px` and widened Chrome mobile `innerWidth` to `525px` at `320px`/`390px`. **Fixed** via `relative overflow-hidden` on heatmap buttons, `w-full min-w-0` on `Panel`/page containers, and `overflow-x-clip` on `<main>`; verified `0px` overflow across all `1440px`–`320px` routes.
3. **`SettingsPage` Theme Button Wrapping (`client/src/pages/SettingsPage.tsx`)**: `"Warm White"` wrapped onto two lines inside `inline-flex` button (`07_settings_light_1440.png`). **Fixed** with `whitespace-nowrap shrink-0`.

### Remaining Manual Verification

- **Docker container runtime (`AUD-02`)**: Cannot be run on this host because Docker CLI/Engine is not installed; verify `docker compose up --build` on a Docker-enabled host.
- **ErrorBoundary & midnight live trigger (`AUD-23`)**: Component crash fallback and real-clock midnight rollover (`00:00:01`) remain verified by build/static inspection only.
- **Screen-reader audio & physical touch check**: Live AT announcement order (NVDA/VoiceOver) and physical phone touch scrolling should be spot-checked manually before production release.

---

## 15. Final Release Readiness & Deployment Audit (December 29, 2026)

### Summary of All 29 Audit Issues

- **`FIXED AND VERIFIED`: `28 / 29`** (`AUD-01`, `AUD-03`–`AUD-29`)
- **`FIXED — NOT FULLY VERIFIED`: `1 / 29`** (`AUD-02` — Docker build/runtime could not be executed because Docker CLI/Engine is absent on this host)
- **Open / Unresolved Blockers (`0 / 29` code defects remaining locally)**; container runtime and Git history governance remain release prerequisites below.

---

### Verification of Remaining Items (`AUD-02` & `AUD-23`)

#### `AUD-02` — Docker, Nginx & Environment Configuration

- **What was inspected**: `docker-compose.yml`, `server/Dockerfile`, `server/.dockerignore`, `client/Dockerfile`, `client/nginx.conf`, `client/.dockerignore`, `server/.env.example`, `server/package.json`, `server/prisma.config.ts`, `server/src/app.ts`, and `server/src/config/env.ts`.
- **Bugs discovered & fixed during final audit**:
  1. `server/package.json` defines `"postinstall": "prisma generate"`, which runs during `RUN npm install`. Previously, `server/Dockerfile` copied only `package*.json` before `RUN npm install`, so `prisma generate` failed inside `docker build` because `prisma/schema.prisma` and `prisma.config.ts` had not been copied yet. Furthermore, `server/prisma.config.ts` calls `env("DATABASE_URL")`, which throws `Missing required environment variable: DATABASE_URL` when `.env` is excluded from build context. **Fixed** `server/Dockerfile` to set build-only `ARG DATABASE_URL=file:./dev.db` and `COPY package*.json prisma.config.ts ./` + `COPY prisma ./prisma/` before `RUN npm install`.
  2. `server/.dockerignore` omitted SQLite database files, risking baking host `server/prisma/dev.db` into a container image layer. **Fixed** `server/.dockerignore` to exclude `*.db`, `*.db-*`, `*.sqlite`, and `*.sqlite3` while preserving `prisma/schema.prisma` and `prisma/migrations/`.
- **Architecture check**:
  - `server`: Exposes port `3000`, mounts `./server/prisma:/app/prisma` (matching `DATABASE_URL=file:./dev.db` relative to `prisma/schema.prisma`), runs `npx prisma migrate deploy && node dist/index.js`, and defines a `/health` Node `fetch` healthcheck probing SQLite (`SELECT 1`).
  - `client`: Multi-stage Node 20 -> `nginx:alpine` image exposing port `80` -> `8080`, passes `ARG VITE_API_URL=/api`, waits on `depends_on: server: condition: service_healthy`, proxies `/api/` and `= /health` to `http://server:3000`, and serves SPA fallback (`try_files $uri $uri/ /index.html`).
  - `app.ts` / `env.ts`: `app.set('trust proxy', 1)` sits behind Nginx, `getJwtSecret()` fails fast outside explicit `NODE_ENV=development`, and `isCookieSecure()` defaults to `true` in production unless overridden by `COOKIE_SECURE`.
- **Docker host status**: Docker CLI (`docker` / `docker compose`) is **not installed** on this Windows host, so `docker compose up --build` could not be executed. **`AUD-02` remains `FIXED — NOT FULLY VERIFIED`.**
- **Exact commands required on a Docker-enabled host**:
  ```bash
  # Local HTTP smoke test on port 8080
  JWT_SECRET="<strong-random-64-char-secret>" docker compose up --build -d
  docker compose ps
  curl -i http://localhost:8080/health
  curl -i -H "Origin: http://evil.example" http://localhost:3000/health

  # HTTPS production deployment (terminate TLS at reverse proxy / load balancer)
  CLIENT_ORIGIN="https://app.yourdomain.com" COOKIE_SECURE="true" JWT_SECRET="<strong-random-64-char-secret>" docker compose up --build -d
  ```

#### `AUD-23` — `ErrorBoundary` & Midnight Rollover

- **Controlled test executed**: `aud23_verify.js` (`task-1045`) running against live Vite + Express using a fake `window.Date` clock in real headless Chrome (registering and cleaning up an isolated temporary `@example.com` user so existing data remained untouched):
  - **Midnight timer rollover**: Booted Dashboard at fake `2026-12-29T23:59:57.500` local time -> observed header eyebrow `TUE · DEC 29` and ledger request `?today=2026-12-29` -> waited across simulated midnight (`00:00:01`) without user interaction -> `useTodayString` (`client/src/lib/useToday.ts`) automatically flipped the header eyebrow to `WED · DEC 30` and triggered ledger refetch `?today=2026-12-30`.
  - **Tab visibility resync**: Advanced fake clock `+24h` and dispatched `visibilitychange` (`visibilityState = 'visible'`) -> header eyebrow updated immediately to `THU · DEC 31`.
  - **`ErrorBoundary` crash & recovery**: Mounted the real `client/src/components/ui/ErrorBoundary.tsx` inside Vite's module graph, triggered a controlled child render error (`Trigger crash`), verified fallback rendering (`Something went wrong`, `Try again`, `Return to dashboard`), cleared the fault, clicked `Try again`, and confirmed healthy child re-render (`recoveredHealthy: true`).
  - **Database check**: `PRE_DB_COUNTS` and `AUD23_DB_PRESERVED` both matched `{ users: 4, habits: 10, completions: 35 }`.
- **Verdict**: **`AUD-23` promoted to `FIXED AND VERIFIED`.**

---

### Security & Git History Review

- **Historical SQLite snapshots (`server/prisma/dev.db`)**: Safe read-only inspection (`inspect_git_db_history.js`, no PII or hashes logged) of the three historical commits (`8b72780`, `70dc4e0`, `ff33ca2`) confirmed non-demo records and stored bcrypt password hashes were committed prior to untracking:
  - `8b72780`: `1` non-demo user (`gmail.com`), password hashes present, `2` habits, `2` completions.
  - `70dc4e0`: `2` non-demo users (`gmail.com`), password hashes present, `4` habits, `10` completions.
  - `ff33ca2`: `2` non-demo users (`gmail.com`), password hashes present, `5` habits, `10` completions.
- **Remote exposure & current index status**:
  - `git remote -v` confirms remote `origin` (`https://github.com/AYUSHTANDALE888/Habit-tracker.git`).
  - `git ls-files server/prisma/dev.db` returns empty (current commits no longer track `.db` files).
  - `.gitignore` excludes `*.db`, `*.db-*`, `*.sqlite`, `*.sqlite3`, and `.env*` (`*.local`, `.env`). Both root `.env` (`JWT_SECRET`) and `server/.env` (`DATABASE_URL`, `JWT_SECRET`, `PORT`, `NODE_ENV`) exist locally only.
- **Application security posture verified**:
  - `helmet()` enabled globally; strict allowlist `cors()` rejecting unauthorized origins with JSON `403`; `express.json({ limit: '100kb' })` + centralized JSON error handler returning `400` on malformed JSON and generic `500` on unhandled errors.
  - Rate limiters on `/api/auth/login` (`15 / 15m`), `/api/auth/register` (`10 / 60m`), and `/api/auth/password` (`10 / 15m`).
  - `HS256` JWT pinned, `getJwtSecret()` enforces non-dev secret, `httpOnly` + `SameSite=Lax` cookies (`COOKIE_SECURE` controls `Secure` flag), bcrypt hashing, session revocation table (`Session` + `User.tokenVersion`) on logout and password change, and strict `http://` / `https://` `avatarUrl` validation.
- **Risk & recommended next steps (NOT executed automatically — requires explicit user approval)**:
  - **Risk**: Because `8b72780`, `70dc4e0`, and `ff33ca2` were pushed to `origin`, anyone with clone access to the repo history can inspect the two `gmail.com` addresses and their bcrypt password hashes from those historical commits.
  - **Next steps**: (1) Rotate passwords for those pre-`ff33ca2` accounts and ensure production uses a freshly initialized database + unique strong `JWT_SECRET`; (2) If the GitHub repository is public or shared, obtain approval to scrub `server/prisma/dev.db` across history (`git filter-repo --path server/prisma/dev.db --invert-paths && git push --force-with-lease origin main`).

---

### Accessibility Readiness: Automated vs Manual

| Area | Automated Verification Completed | Genuine Manual Testing Still Required |
|---|---|---|
| **Colour contrast & UI tokens** | Checked `13` dark/light token pairs `>= 4.5:1` (`WCAG_ALL_PASS`, `regression_verify.js`) | Visual spot-check on calibrated user displays / high-contrast OS modes |
| **Keyboard navigation & focus** | Verified `ConfirmDialog` `Tab`/`Shift+Tab` trap, `#root` `inert`, `Escape` focus return (`StateViews.tsx`), and Profile post-animation autofocus in headless Chrome | Full manual keyboard-only walk-through (skip links/tab order across mobile drawer + Recharts tooltips + Settings forms) |
| **ARIA & announcements** | Verified `<nav aria-label="Authentication mode">`, `aria-current="page"`, `role="dialog"`, `aria-modal="true"`, `role="alert"` in Chrome DOM | Live screen-reader audio verification using NVDA / JAWS (Windows) or VoiceOver (macOS/iOS) to confirm polite/assertive timing & chart summaries |
| **Mobile touch & responsive layout** | Measured `0px` horizontal overflow across `1440×900`, `1280×800`, `768×1024`, `390×844`, and `320×568` routes + `25×24px` heatmap buttons | Physical phone touch scrolling & pinch-zoom verification on the horizontal `min-w-[496px]` heatmap and Habit Board week strip |

---

### Final Regression Verification Executed

All commands below ran **after all code/Dockerfile edits** (`task-1055`, `task-1070`), except `aud23_verify.js` (`task-1045`), which ran after the last client/server source edit (`server/Dockerfile` and `server/.dockerignore` edits came after and do not affect local Vite/Node execution):

| Check | Exact Command | Outcome | Notes |
|---|---|---|---|
| **ESLint** | `npm run lint` | **PASSED (`exit 0`)** | 0 errors/warnings in `client` (`eslint .`) |
| **Client & Server Build** | `npm run build` | **PASSED (`exit 0`)** | `tsc -b && vite build` (`index-BetNrjzS.js` `440.86 kB`, `BarChart-sI_iYz18.js` `328.42 kB`, self-hosted `.woff2` fonts) + server `tsc` |
| **Prisma Validation** | `npm run prisma:validate` | **PASSED (`exit 0`)** | Schema valid against `prisma.config.ts` |
| **Backend & Security Regression** | `node ...\regression_verify.js` | **PASSED (`exit 0`)** | Contrast math, TZ/cohort/streak math, `/health`, `helmet`, `429` rate limits, CORS, validation, session revocation, `avatarUrl`, future-date lock, archive/restore, concurrency; DB `{ 4, 10, 35 }` preserved |
| **ErrorBoundary & Midnight QA** | `node ...\aud23_verify.js` | **PASSED (`exit 0`)** | Fake midnight timer (`DEC 29 -> DEC 30`), `visibilitychange` (`DEC 31`), `<ErrorBoundary>` crash + recovery; DB `{ 4, 10, 35 }` preserved |
| **Full Live Chrome QA** | `node ...\live_browser_qa.js` | **PASSED (`exit 0`)** | 10/10 pages, 8/8 journeys, 5/5 viewports (`1440px`–`320px`, `0px` overflow, `bugsFound: []`), DB `{ 4, 10, 35 }` preserved |
| **Docker Build & Runtime** | `docker compose up --build` | **NOT EXECUTED** | Docker CLI/Engine unavailable on Windows host |

---

### Deployment Prerequisites

1. **Docker verification on target host**: Build and run `docker compose up --build` with a strong random `JWT_SECRET` (minimum 32–64 bytes), verify `GET /health` (`database: "connected"`), registration/login, cookie persistence across reload, and CORS rejection.
2. **Production HTTPS & Cookie configuration**: Serve behind TLS (`https://...`), set `CLIENT_ORIGIN` to the exact production origin, and set `COOKIE_SECURE=true` (`docker-compose.yml` defaults `COOKIE_SECURE=false` strictly for local `http://localhost:8080` testing).
3. **Database & Backup readiness**: Mount persistent storage to `/app/prisma` (or host `./server/prisma`), keep production `dev.db` separate from local QA seed data, and schedule SQLite backups.
4. **Git history hygiene decision**: Rotate affected historical account passwords and obtain user approval before any history rewrite on `origin/main`.
5. **Manual accessibility spot-check**: Run one screen-reader + physical-mobile touch check prior to public launch.

---

### Final Release-Readiness Verdict: **CONDITIONALLY READY**

HabitFlow's application codebase, database integrity, API security hardening, responsive layouts, ErrorBoundary recovery, midnight rollover, and automated regression suite (`28 / 29` verified) are solid and clean, with zero local database loss (`4` users, `10` habits, `35` completions). Release is **conditionally ready** — not unconditionally cleared — solely because:
1. Containerized runtime verification (`AUD-02`: `docker compose up --build`, Nginx `/api/` + `/health` routing, and container `prisma migrate deploy`) remains **unexecuted** on a Docker host.
2. Historical `server/prisma/dev.db` snapshots containing two real `gmail.com` addresses and bcrypt password hashes remain reachable in pushed Git history on `origin`.
3. Production TLS (`COOKIE_SECURE=true` + HTTPS `CLIENT_ORIGIN`), strong `JWT_SECRET` provisioning, and a brief manual screen-reader/physical-touch check must be completed at deployment time.

---

## 16. Production Readiness & Release Completion Addendum (December 29, 2026)

### 1. Final Status Summary (`AUD-01` – `AUD-29` + Release Workstreams)

- **Codebase Audit Issues (`28 / 29` `FIXED AND VERIFIED`, `1 / 29` `FIXED — NOT FULLY VERIFIED`):**
  - **AUD-01 (`FIXED AND VERIFIED`):** `server/prisma/dev.db` is untracked (`git ls-files` empty), ignored by `.gitignore`, and eliminated from GitHub history (`bd0201a` -> `5c39ecf` via `git-filter-repo` + lease-guarded force-push, confirmed absent in fresh clone). Previously cloned copies, forks, or GitHub server caches may still retain historical copies until purged/rotated.
  - **AUD-02 (`FIXED — NOT FULLY VERIFIED`):** Docker Compose, Nginx proxy, `server/Dockerfile`, and `server/.dockerignore` are inspected and corrected, while live container build/execution is **PENDING** on a Docker-enabled host (Docker CLI is absent here).
  - **AUD-03 through AUD-29 (`FIXED AND VERIFIED`):** All verified via production builds, `regression_verify.js`, `aud23_verify.js`, `phase5_a11y_check.js`, and `live_browser_qa.js`.
- **Release Workstream Statuses:**
  - **Phase 1A (Session & `tokenVersion` Hardening):** **FIXED AND VERIFIED**
  - **Phase 1B (Administrator-Assisted Password Recovery Infrastructure):** **IMPLEMENTED & VERIFIED ON DISPOSABLE TEST ACCOUNTS** (`PasswordResetToken` migration `20261229104525_password_reset_tokens`, `POST /api/auth/reset-password`, protected CLI `server/scripts/issue-reset-token.ts`, and `/reset-password` page). **Issuing tokens / resetting the two real accounts (`3b69414e...`, `85a6a864...`) remains `PENDING` separate explicit approval.**
  - **Phase 2 (Git History Cleanup & Remote Verification):** **FIXED AND VERIFIED** (mirror `C:\VIBECODE\Habit-tracker-clean.git` force-pushed via `--force-with-lease` `bd0201a -> 5c39ecf`; fresh GitHub clone verified `0` `dev.db` objects/logs across all `15` commits)
  - **Phase 3 (Docker Container Runtime):** **FIXED — NOT FULLY VERIFIED** / **PENDING** (Docker CLI absent on host)
  - **Phase 4 (Production Environment Config):** **VERIFIED IN CODE / PENDING HOST PROVISIONING**
  - **Phase 5 (Accessibility & Regression Suite):** **FIXED AND VERIFIED** (automated keyboard/ARIA/viewport/browser/backend suites); **NVDA/VoiceOver audio & physical mobile touch scrolling: `PENDING` manual spot-check**

---

### 2. Password Remediation Status (Accounts Documented Separately, No PII)

- **Account `3b69414e-e518-40bf-ad07-9ef6a7703122` (`createdAt: 2026-02-08T09:03:33.017Z`, real/non-demo, `2` habits, `2` completions):**
  - **Phase 1A:** `FIXED AND VERIFIED` (`tokenVersion` incremented `0` -> `1`, active sessions `0`).
  - **Recovery Infrastructure:** `FIXED AND VERIFIED` on disposable test accounts (additive migration `20261229104525_password_reset_tokens`, `POST /api/auth/reset-password` enforcing `12–128` char passphrases, SHA-256 hashed tokens at rest, 20-minute TTL, atomic single-use claim, `tokenVersion` + `Session` revocation, PII-free `[SECURITY_AUDIT]` logging, no auto-login, immediate URL `?token=` clearing, and `<meta name="referrer" content="no-referrer">`).
  - **Real Account Credential Execution:** **`PENDING`** — password hash remains untouched and **no reset token has been issued** for this real user ID yet (awaiting separate explicit approval). Recommend rotating any external service passwords if reused.
- **Account `85a6a864-5975-438a-8db6-3640b1e6882e` (`createdAt: 2026-08-15T15:13:32.863Z`, real/non-demo, `3` habits, `8` completions):**
  - **Phase 1A:** `FIXED AND VERIFIED` (`tokenVersion` incremented `0` -> `1`, active sessions `0`).
  - **Recovery Infrastructure:** `FIXED AND VERIFIED` (same verified recovery workflow above).
  - **Real Account Credential Execution:** **`PENDING`** — password hash remains untouched and **no reset token has been issued** for this real user ID yet (awaiting separate explicit approval). Recommend rotating any external service passwords if reused.

---

### 3. Session Security Verification (Phase 1A Results)

- Executed inside a single `prisma.$transaction` on [server/prisma/dev.db](file:///c:/VIBECODE/Habit-tracker/server/prisma/dev.db) targeting only the two approved user IDs:
  - Both `3b69414e-e518-40bf-ad07-9ef6a7703122` and `85a6a864-5975-438a-8db6-3640b1e6882e` incremented `tokenVersion` `0` -> `1` and show `0` active unrevoked `Session` rows.
  - `GET /api/auth/me` HTTP probes with `tv: 0` signed cookies returned **`HTTP 401`** (`Session expired or revoked`), and [authenticateToken](file:///c:/VIBECODE/Habit-tracker/server/src/middleware/auth.ts#L71-L80) rejects any token whose `tv` mismatches `User.tokenVersion`.
  - Unrelated accounts (`86ee240c-1d9c-4270-a21c-46082ef0df3b`, `0fc186e7-e323-4b33-a6d2-91ffe01d4d0c`) and all DB counts (`{ users: 4, habits: 10, completions: 35, sessions: 2 }`) remained completely untouched.

---

### 4. Git History Cleanup Status (Phase 2 — `FIXED AND VERIFIED`)

- **Backups Created & Verified:**
  - Pre-Phase-1B backup: `C:\VIBECODE\Habit-tracker-backup-20261229` (`565` files).
  - Pre-cleanup Phase-1B backup: `C:\VIBECODE\Habit-tracker-backup-phase1b-20261229` (`584` files, `0` failures; SHA-256 checksums match for `.git/HEAD`, `server/prisma/dev.db`, `.env`, `server/.env`, and all Phase 1B files).
- **Rewritten Mirror & Lease-Guarded Force-Push Executed:**
  - Confirmed pre-push remote `refs/heads/main` matched `bd0201aa8289d2c6553a89b30d90268b1f4d66a5`.
  - Executed `git push --force-with-lease=refs/heads/main:bd0201aa8289d2c6553a89b30d90268b1f4d66a5 origin refs/heads/main:refs/heads/main` from `C:\VIBECODE\Habit-tracker-clean.git`.
  - **Original `origin/main` SHA:** `bd0201aa8289d2c6553a89b30d90268b1f4d66a5` (`15` commits)
  - **Rewritten `origin/main` SHA:** `5c39ecf6ff93e49b98540fb022fe2e284b6aa024` (`15` commits)
  - **Final Tree Parity:** `ORIG_TREE === CLEAN_TREE === 673ba0acc96b26d0dfde770cb541c68b21764d8e` (`TREE_IDENTICAL=True`)
- **Fresh GitHub Clone Verification (`C:\VIBECODE\Habit-tracker-fresh-work`):**
  - `FRESH_CLONE_HEAD=5c39ecf6ff93e49b98540fb022fe2e284b6aa024`, `FRESH_CLONE_COMMITS=15`, `FRESH_CLONE_DB_LOG_COUNT=0`, `FRESH_CLONE_DB_OBJS_COUNT=0`, `FRESH_CLONE_DB_ON_DISK=False`, `FRESH_CLONE_UNRELATED_SRC_OK=True`.
- **Remaining Caveat:** Previously cloned local copies, forks, or GitHub cached commit views may still hold historical snapshots; real account password rotation (selected target `85a6a864-5975-438a-8db6-3640b1e6882e`, plus `3b69414e...`) remains mandatory.

---

### 5. Docker Verification Status (Phase 3)

- **Inspected Files:** [docker-compose.yml](file:///c:/VIBECODE/Habit-tracker/docker-compose.yml), [server/Dockerfile](file:///c:/VIBECODE/Habit-tracker/server/Dockerfile), [server/.dockerignore](file:///c:/VIBECODE/Habit-tracker/server/.dockerignore), [client/Dockerfile](file:///c:/VIBECODE/Habit-tracker/client/Dockerfile), [client/nginx.conf](file:///c:/VIBECODE/Habit-tracker/client/nginx.conf), [client/.dockerignore](file:///c:/VIBECODE/Habit-tracker/client/.dockerignore), [server/.env.example](file:///c:/VIBECODE/Habit-tracker/server/.env.example), [server/src/config/env.ts](file:///c:/VIBECODE/Habit-tracker/server/src/config/env.ts), and [client/src/lib/api.ts](file:///c:/VIBECODE/Habit-tracker/client/src/lib/api.ts).
- **Status:** **`FIXED — NOT FULLY VERIFIED`** (`DOCKER_NOT_INSTALLED` on host). Runtime container checks (1–10 in Phase 3) cannot be marked passed until executed on a Docker-enabled host.

---

### 6. Production Environment Readiness Checklist (Phase 4)

| Requirement | Code / Repo Verification | Host Status |
|---|---|---|
| `NODE_ENV=production` & no dev JWT fallback | Verified in [env.ts](file:///c:/VIBECODE/Habit-tracker/server/src/config/env.ts#L10-L26) (`getJwtSecret()` throws outside explicit `development`) | Set in target environment (`docker-compose.yml` defaults `production`) |
| Strong random `JWT_SECRET` (not logged) | `docker-compose.yml` fails fast if `JWT_SECRET` unset; rotation optional dev / required prod | Provision fresh 64-byte hex secret on deploy host |
| `COOKIE_SECURE=true` & HTTPS-only | `isCookieSecure()` defaults `true` in `production` unless `COOKIE_SECURE=false` | Override `docker-compose.yml` default (`COOKIE_SECURE=false` for local HTTP `:8080`) with `COOKIE_SECURE=true` behind TLS |
| Production `CLIENT_ORIGIN` & strict CORS | `cors()` in [app.ts](file:///c:/VIBECODE/Habit-tracker/server/src/app.ts#L30-L42) denies unlisted origins with JSON `403` | Set `CLIENT_ORIGIN="https://app.yourdomain.com"` |
| No committed `.env` files | Verified via `git log --all` (`only server/.env.example` tracked) & [.gitignore](file:///c:/VIBECODE/Habit-tracker/.gitignore) | Passed |
| HTTP-only, `SameSite=Lax`, `HS256` JWT | Verified in [controllers/auth.ts](file:///c:/VIBECODE/Habit-tracker/server/src/controllers/auth.ts#L13-L55) & [middleware/auth.ts](file:///c:/VIBECODE/Habit-tracker/server/src/middleware/auth.ts#L38-L40) | Passed |
| Helmet, rate limiting, bcrypt, Zod, session revocation | Verified in `app.ts`, `routes/auth.ts`, `controllers/auth.ts`, `schema.prisma` | Passed |
| Persistent SQLite storage & backup | Volume `./server/prisma:/app/prisma` configured; initialize fresh production DB (not QA data) | Schedule periodic SQLite hot backup (`sqlite3 .backup`) on host |

---

### 7. Accessibility Verification (Phase 5)

- **Automated Browser Accessibility (`phase5_a11y_check.js`, Chrome CDP):** **PASSED (`exit 0`)**
  - Verified keyboard `Tab` focus-visible rings (`6/6` focused controls on `/login`), `0` unnamed interactive controls across `/`, `/habits`, `/stats`, `/board`, `/profile`, `/settings`, `<h1>` present on every route, mobile horizontal scroll containers active at `390px` (`/stats` `scrollerClientW: 308 < scrollerScrollW: 496`, `/board` `356 < 649`) with `docOverflow: false`, and `0` uncaught JS exceptions.
  - Verified `ConfirmDialog` focus trap, `inert`/`aria-hidden`, `Escape` focus return, `13` WCAG `>= 4.5:1` pairs, and `1440px`–`320px` overflow across `regression_verify.js` and `live_browser_qa.js`.
- **Manual-Only Spot-Checks (`PENDING` before public launch):**
  - Live NVDA / JAWS / VoiceOver audio announcement check across forms, charts, and `role="alert"` banners.
  - Physical phone touch-scroll & pinch-zoom verification on `/stats` heatmap and `/board`.

---

### 8. Final Regression Results

| Suite | Outcome | Details |
|---|---|---|
| `npm run lint` | **PASSED (`exit 0`)** | 0 ESLint errors/warnings (`task-1174`) |
| `npm run build` | **PASSED (`exit 0`)** | Client `tsc -b && vite build` (`index-BetNrjzS.js` `440.86 kB`, `BarChart` `328.42 kB`) + Server `tsc` (`task-1174`) |
| `npm run prisma:validate` | **PASSED (`exit 0`)** | Schema valid against `prisma.config.ts` (`task-1174`) |
| `regression_verify.js` | **PASSED (`exit 0`)** | WCAG math, TZ/cohort/streak math, security headers/rate-limits/CORS/session-revocation/concurrency; DB preserved (`task-1174`) |
| `aud23_verify.js` | **PASSED (`exit 0`)** | Fake midnight rollover + `visibilitychange` + `<ErrorBoundary>` crash & recovery (`task-1045`) |
| `phase5_a11y_check.js` | **PASSED (`exit 0`)** | Keyboard `Tab` focus rings, 0 unnamed controls, mobile horizontal scroll containers, 0 uncaught errors (`task-1205`) |
| `phase1b_reset_verify.js` | **PASSED (`exit 0`)** | Isolated `@example.com` backend/CLI + Chrome `/reset-password` E2E: CLI CI/confirm-id guards, no URL/PII stdout leaks, SHA-256 hash storage, `revoked`/`expired`/concurrent single-use `400`, `12+` char passphrase policy, `429` rate limit, no auto-login, URL `?token=` strip + `no-referrer` meta, and old cookie `401` (`task-1289`) |
| `live_browser_qa.js` | **PASSED (`exit 0`)** | 10/10 pages, 8/8 journeys, 5/5 viewports (`1440px`–`320px`), `bugsFound: []` (`task-1220`) |
| **Database Integrity Check** | **PASSED** | `{ users: 4, habits: 10, completions: 35, sessions: 2, passwordResetTokens: 0 }` verified preserved; migration `20261229104525_password_reset_tokens` applied |
| `docker compose up --build` | **NOT EXECUTED (`PENDING`)** | Docker CLI not installed on this Windows host |

---

### 9. Remaining Risks

1. **Unrotated Exposed Hashes (P0 Blocker):** Historical `server/prisma/dev.db` has been scrubbed from `origin/main` (`5c39ecf`), **however** both affected accounts (`85a6a864-5975-438a-8db6-3640b1e6882e` selected for upcoming recovery, plus `3b69414e-e518-40bf-ad07-9ef6a7703122`) still carry their original `passwordHash` values while any prior clones/GitHub caches remain external risks until Phase 1B password rotation runs.
2. **GitHub Cache / Fork Persistence:** After force-pushing, GitHub commit caches or existing external clones/forks can retain prior objects; password rotation + `JWT_SECRET` rotation in production remain mandatory regardless of Git cleanup.
3. **Unverified Container Runtime (`AUD-02`):** Docker Compose multi-container networking, volume permissions, and startup migrations remain verified by config inspection only until executed on a Docker host.
4. **Manual AT / Physical Device Check:** Screen-reader speech output and physical mobile touch scrolling have not been checked manually.

---

### 10. Deployment Instructions (Post-Approval Sequence)

1. **Complete Phase 1B:** Rotate passwords for `3b69414e-e518-40bf-ad07-9ef6a7703122` and `85a6a864-5975-438a-8db6-3640b1e6882e` (via `/settings` -> **Account Security** or an approved emergency reset).
2. **Complete Phase 2 (after explicit force-push approval):**
   ```powershell
   Set-Location C:\VIBECODE\Habit-tracker-clean.git
   git push --force-with-lease origin main
   Set-Location c:\VIBECODE\Habit-tracker
   git fetch origin
   git reset --hard origin/main
   git reflog expire --expire=now --all
   git gc --prune=now --aggressive
   ```
   *(If any local uncommitted doc updates exist in `c:\VIBECODE\Habit-tracker`, commit and push cleanly after aligning with rewritten `origin/main`.)*
3. **Verify & Deploy on Docker Host (Phase 3 & 4):**
   ```bash
   # Smoke test
   JWT_SECRET="$(openssl rand -hex 64)" docker compose up --build -d
   docker compose ps
   curl -i http://localhost:8080/health
   curl -i -H "Origin: http://evil.example" http://localhost:3000/health

   # Production HTTPS deploy behind TLS terminator
   NODE_ENV="production" CLIENT_ORIGIN="https://app.yourdomain.com" COOKIE_SECURE="true" JWT_SECRET="<64-byte-hex-secret>" docker compose up --build -d
   ```

---

### 11. Backup & Recovery Instructions

- **Pre-Cleanup Full Backup:** `C:\VIBECODE\Habit-tracker-backup-20261229` (contains `.git`, `.env`, `server/.env`, `server/prisma/dev.db`, and all source files).
- **To restore local repo & untracked files:** `robocopy C:\VIBECODE\Habit-tracker-backup-20261229 c:\VIBECODE\Habit-tracker /MIR` (excluding `node_modules` if already present, or re-run `npm run install:all`).
- **To roll back remote `main` (only if required before credential rotation):** run `git push --force-with-lease origin main` from `C:\VIBECODE\Habit-tracker-backup-20261229`.
- **Clean up temporary backup/mirror directories** (`Habit-tracker-backup-20261229`, `Habit-tracker-clean.git`) only after GitHub rewrite verification succeeds and fresh production backups are active.

---

### Final Release Verdict (Phase 7): **NOT READY** *(Blocker-Gated Prior to Approval)*

HabitFlow passes all codebase, security architecture, build, accessibility, ErrorBoundary/midnight-rollover, Phase 1B recovery infrastructure, GitHub history scrub (`bd0201a` -> `5c39ecf`), and live Chromium regression checks (**`28 / 29`** issues `FIXED AND VERIFIED`). Under the strict production-readiness gate, the release verdict today remains **`NOT READY`** until these remaining blockers are completed:
1. **Exposed account credentials (`Phase 1B` execution):** Confirm ownership/delivery and rotate password for `85a6a864-5975-438a-8db6-3640b1e6882e` (and `3b69414e-e518-40bf-ad07-9ef6a7703122`).
2. **Production secrets & TLS (`Phase 4`):** Configure fresh `JWT_SECRET`, `COOKIE_SECURE=true`, and HTTPS `CLIENT_ORIGIN` on the target host.
3. **Docker / production runtime verification (`Phase 3`):** Execute `docker compose up --build` on a Docker host and verify health, auth cookies, CORS rejection, and DB persistence.
4. **Manual accessibility spot-check (`Phase 5`):** Perform a quick NVDA/VoiceOver and physical mobile touch check.
