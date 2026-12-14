# FlowTrack — AI budget tracker for Kazakhstan

**Course:** Full Stack Development, Narxoz University, 2026
**Team:** Beksultan Yersainov (individual project)
**Repository:** https://github.com/Beksu1taan/flowtrack

FlowTrack is a full stack web application for personal budgeting. A user uploads a bank statement (PDF, CSV or Excel). The system reads the transactions, assigns categories automatically, forecasts the rest of the month, tracks a savings goal and gives advice through an AI assistant. An administrator manages users and the shared merchant dictionary but never sees anyone's money.

---

## 1. Problem and target users

**Problem.** Most people in Kazakhstan already have a bank statement, but it is just a long list of rows. Sorting hundreds of transactions by hand takes time, so people give up. A bank app shows what was spent, but not what will be left at the end of the month or whether a savings goal is realistic.

**Target users.**
- Students and young professionals (18–30) in Almaty who pay mostly by card and want to save for something specific.
- People who don't want to keep a spreadsheet: the only manual step is uploading a file.

## 2. Aim and objectives

**Aim:** turn a raw bank statement into a clear monthly plan in under a minute.

**Objectives:**
1. Import statements in PDF, CSV and Excel without duplicates.
2. Categorise transactions automatically (user rules → merchant dictionary → AI) and learn from user corrections.
3. Forecast the month-end balance and a safe daily spending limit.
4. Track a savings goal with an estimated completion date.
5. Answer questions about spending through an AI agent and suggest real discounts based on habits.
6. Protect financial data: hashing, encryption, strict access control, consent for AI.

## 3. Requirements

### Functional requirements

| ID | Requirement | Implementation |
|---|---|---|
| F1 | Registration, login, logout | JWT authentication, bcrypt passwords, logout clears the token |
| F2 | Roles and permissions | `user` and `admin`; `/api/admin/*` is protected by `requireRole("admin")` |
| F3 | CRUD for the main entity | Transactions: create, read, full update (PUT), category change (PATCH), delete |
| F4 | Related data | `users` 1–N `transactions` and `category_rules`, 1–1 `goals`; foreign keys with `ON DELETE CASCADE` |
| F5 | Search and filtering | Transactions: search, type/category/month filters. Admin: search, filters, sorting, pagination |
| F6 | Validation | Client-side form validation plus server-side validators with field-level `details` |
| F7 | States | Loading, empty, success, validation and error states on every page |
| F8 | Administration | Admin panel: service statistics, user management, merchant dictionary |

### Non-functional requirements

| Area | Requirement |
|---|---|
| Security | Hashed passwords, parameterised SQL, rate limits, Helmet headers, AES-256-GCM encryption of transaction descriptions |
| Privacy | Admin cannot see amounts, descriptions or goals of users; AI only with separate consent; personal data removed before sending to AI |
| Accuracy | All money is calculated by server code, never by the language model |
| Usability | Responsive layout (desktop and mobile), keyboard navigation, labels for every form control, RU/EN interface, dark/light theme |
| Performance | Index on `(user_id, date)`, AI answers cached, statements parsed in memory |
| Maintainability | Layered backend, reusable React components, 84 automated tests |

## 4. User roles

| Role | Can do | Cannot do |
|---|---|---|
| **Guest** | Register, log in, read the privacy policy | Anything else |
| **User** | Import statements, manage own transactions, set a goal, see analytics and forecast, use the AI assistant and "Where to save", export or delete own data | See other users' data, open the admin panel |
| **Admin** | Everything a user can do with own data, plus: service statistics, search/filter/sort users, change roles, block/unblock, delete accounts, edit the shared merchant dictionary | See other users' amounts, descriptions, goals or statements (by design) |

## 5. Main use cases

1. **Import a statement.** User uploads a PDF → server parses it in memory → preview with suggested categories → user fixes a category ("remember" creates a rule) → saves. Duplicates are skipped.
2. **Check the month.** Dashboard shows the projected month-end balance, safe daily limit, goal progress and where the money goes.
3. **Edit a transaction.** User opens a transaction, changes amount, category or date and saves; the list and forecast reload from the server.
4. **Ask the AI assistant.** "How much did I spend on taxis in November?" → the agent calls server tools and answers with exact numbers.
5. **Find savings.** "Find deals nearby" → server builds a habit profile (favourite places, frequency, average check) and budget → Claude searches the web for current Almaty deals and returns three tips with sources.
6. **Administer the service.** Admin finds a user, blocks a spam account (the token stops working immediately) or fixes a wrong merchant category for everyone.

## 6. Technologies and why

| Layer | Technology | Why |
|---|---|---|
| Frontend | React 19, React Router 7 | Component-based SPA, large ecosystem |
| Charts | Recharts | Declarative React charts |
| Backend | Node.js, Express 5 | Same language as the frontend, simple middleware model for layers |
| Database | MySQL 8 + mysql2 | Relational data with strict keys and foreign keys; parameterised queries |
| Auth | bcryptjs, jsonwebtoken | Standard password hashing and stateless tokens |
| Security | Helmet, express-rate-limit, Node crypto (AES-256-GCM) | Secure headers, brute-force protection, encryption at rest |
| Files | Multer, pdf-parse, ExcelJS | Upload in memory, read PDF and XLSX statements |
| AI | Claude API (Anthropic SDK) | Tool use for the agent, built-in web search for deals |
| Docs | OpenAPI 3 + Swagger UI | Interactive API documentation |
| Tests | node:test, Supertest | Built-in test runner; real HTTP tests against a test database |

## 7. System architecture

```mermaid
flowchart LR
  subgraph Client["Presentation — React SPA :3000"]
    P[Pages] --> C[Components]
    P --> X[Contexts: auth, transactions, language, theme]
    X --> S[services/api.js]
  end

  subgraph Server["Application — Express API :5000"]
    R[routes] --> M[middleware: auth, roles, rate limits, upload]
    M --> V[validators]
    V --> CT[controllers]
    CT --> SV[services]
    SV --> RP[repositories]
    SV --> L[lib: parsers, forecast, habits, privacy, AI]
    E[central error handler]
  end

  DB[(MySQL 8)]
  AI[[Claude API — only with consent]]

  S -- "HTTP JSON + JWT" --> R
  RP -- "parameterised SQL" --> DB
  L -- "redacted data" --> AI
```

### Modules

| Module | Location | Responsibility |
|---|---|---|
| Auth | `server/middleware/auth.js`, `services/authService.js` | Register, login, JWT check, blocked accounts, roles |
| Transactions | `controllers/transactionController.js`, `services/transactionService.js` | CRUD, encryption of descriptions, category rules |
| Import | `services/importService.js`, `lib/parsers.js` | Parse PDF/CSV/XLSX, preview, deduplicate by hash |
| Categorisation | `lib/categorize.js`, `lib/categories.js` | User rules → merchant dictionary → AI |
| Forecast | `lib/forecast.js`, `services/insightsService.js` | Recurring payments, one-off purchases, daily rate, goal ETA |
| AI agent | `services/assistantService.js`, `lib/assistantTools.js` | Chat with 6 server tools; numbers come only from tools |
| Where to save | `services/savingsService.js`, `lib/habits.js` | Habit profile + web search for deals, links verified |
| Admin | `controllers/adminController.js`, `services/adminService.js`, `repositories/adminRepository.js` | Statistics, users, merchant dictionary |
| Privacy | `lib/privacy.js` | AES-256-GCM, PII redaction, name shortening |
| Frontend | `src/pages`, `src/components`, `src/context`, `src/services/api.js` | Screens, reusable UI, state, single API client |

### Project structure

```
src/                      React frontend
  pages/                  Login, Register, Dashboard, Import, Transactions, TransactionDetail,
                          Analytics, Forecast, Assistant, Admin, Settings, Privacy
  components/             TransactionForm, TxRow, SavingsCard, GoalCard, Header, Icon, ...
  context/                AuthContext, TransactionsContext, LanguageContext, ThemeContext
  services/api.js         all API calls, base URL from REACT_APP_API_URL
server/
  routes/ middleware/ validators/ controllers/ services/ repositories/
  db/                     connection pool + schema migrations
  lib/                    parsers, forecast, habits, privacy, AI
  docs/openapi.js         Swagger specification
  scripts/                setup-db.js, seed.js, make-admin.js
  tests/unit, tests/api   automated tests
```

## 8. Data model (ER diagram)

```mermaid
erDiagram
  USERS ||--o{ TRANSACTIONS : owns
  USERS ||--o| GOALS : sets
  USERS ||--o{ CATEGORY_RULES : creates

  USERS {
    int id PK
    varchar name "NOT NULL"
    varchar email "UNIQUE NOT NULL"
    varchar password "bcrypt hash"
    varchar role "user or admin"
    timestamp blocked_at "NULL means active"
    tinyint ai_consent
    timestamp consent_at
    varchar privacy_version
    timestamp created_at
  }
  TRANSACTIONS {
    int id PK
    int user_id FK "NOT NULL, cascade"
    decimal amount "NOT NULL"
    varchar type "income or expense"
    varchar category "NOT NULL"
    date date
    text description "AES-256-GCM encrypted"
    varchar source "manual, import, seed"
    varchar hash "UNIQUE with user_id"
    timestamp created_at
    timestamp updated_at
  }
  GOALS {
    int id PK
    int user_id FK "UNIQUE, cascade"
    varchar title
    decimal target_amount
    decimal start_amount
    date start_date
    date deadline
  }
  CATEGORY_RULES {
    int id PK
    int user_id FK "cascade"
    varchar pattern "UNIQUE with user_id"
    varchar category
  }
  MERCHANT_CACHE {
    varchar merchant_key PK
    varchar category
    timestamp created_at
  }
```

| Table | Keys, constraints, indexes |
|---|---|
| users | PK `id`, UNIQUE `email` |
| transactions | PK `id`, FK `user_id`, UNIQUE (`user_id`, `hash`), INDEX (`user_id`, `date`) |
| goals | PK `id`, FK + UNIQUE `user_id` |
| category_rules | PK `id`, FK `user_id`, UNIQUE (`user_id`, `pattern`) |
| merchant_cache | PK `merchant_key` (shared dictionary managed by the admin) |

The schema is created and migrated automatically on server start (`server/db/schema.js`): missing columns, indexes and foreign keys are added; orphan rows are removed first.

## 9. API documentation

Swagger UI: **http://localhost:5000/api/docs** · OpenAPI JSON: http://localhost:5000/api/openapi.json

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | /api/register, /api/login | public | Sign up / log in, returns JWT |
| GET, PATCH, DELETE | /api/me | user | Profile, consents, delete own account |
| GET | /api/me/export | user | Export all own data |
| GET, POST, DELETE | /api/transactions | user | List, create, delete all |
| GET, PUT, PATCH, DELETE | /api/transactions/:id | user | Read, full update, change category, delete |
| POST | /api/import/preview, /api/import/commit | user | Parse a statement, save selected rows |
| GET, DELETE | /api/rules, /api/rules/:id | user | Category rules |
| GET, PUT, DELETE | /api/goal | user | Savings goal |
| GET | /api/insights | user | Month forecast and tip |
| POST | /api/assistant/chat | user + AI consent | AI agent answer based on user data |
| POST | /api/assistant/deals | user + AI consent | "Where to save": deals based on habits |
| GET | /api/admin/stats | admin | Aggregated service statistics |
| GET | /api/admin/users | admin | Search, filter, sort, paginate users |
| PATCH, DELETE | /api/admin/users/:id | admin | Change role, block/unblock, delete |
| GET, POST | /api/admin/merchants | admin | Merchant dictionary: list / add |
| PUT, DELETE | /api/admin/merchants/:key | admin | Change category / remove |

**Response format.** Success: JSON resource. Error: `{ "error": "message", "details": { "field": "message" } }`.
**Status codes:** 200, 201, 204, 400 (validation), 401 (no or expired token), 403 (wrong role or blocked), 404, 409, 413, 422, 429, 500 (no stack traces are returned).

## 10. Running locally

**Requirements:** Node.js 20+, MySQL 8.

```bash
git clone https://github.com/Beksu1taan/flowtrack.git
cd flowtrack
npm run setup                 # installs frontend and backend packages
```

Create `server/local-settings.txt` (or `server/.env`, see `server/.env.example`):

```
MYSQLHOST=localhost
MYSQLPORT=3306
MYSQLUSER=root
MYSQLPASSWORD=your_password
MYSQLDATABASE=flowtrack
JWT_SECRET=any_long_random_string
DATA_KEY=64_hex_characters
```

Create the database and demo data, then start everything:

```bash
cd server
npm run db:setup              # creates database "flowtrack" and all tables
npm run db:seed               # demo accounts, 3 months of transactions, goal, merchant dictionary
cd ..
npm run dev                   # API http://localhost:5000, website http://localhost:3000
```

On Windows you can also run `start-flowtrack.bat`.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE` | yes | Database connection |
| `JWT_SECRET` | yes | Token signing key (random if missing in development, required in production) |
| `DATA_KEY` | production | 64 hex characters, key for AES-256-GCM encryption of descriptions |
| `ANTHROPIC_API_KEY` | no | Enables AI categories, the AI assistant and "Where to save". Without it the app works on the built-in dictionary and templates |
| `AI_MODEL_FAST`, `AI_MODEL` | no | Model names (default `claude-haiku-5-5`, `claude-sonnet-5-5`) |
| `ADMIN_EMAILS` | no | Comma-separated emails promoted to admin on server start |
| `APP_TZ` | no | Time zone, default `Asia/Almaty` |
| `CORS_ORIGIN` | no | Allowed frontend origin |
| `MYSQLDATABASE_TEST` | no | Test database name, default `flowtrack_test` |
| `REACT_APP_API_URL` | frontend | API base URL (`.env.development`, `.env.production`) |

Secrets live only in `server/local-settings.txt` / `.env`; both are in `.gitignore`.

### Make an existing account admin

```bash
cd server
npm run admin -- your@email.kz
```

Then log out and log in again — "Administration" appears in the menu.

## 11. Test accounts

Created by `npm run db:seed`:

| Role | Email | Password | Data |
|---|---|---|---|
| Admin | `admin@flowtrack.kz` | `Demo12345` | Access to the admin panel |
| User | `user@flowtrack.kz` | `Demo12345` | 3 months of transactions, goal "MacBook", AI enabled |

**Production URL:** not deployed online — the course requires a local deployment (section 5.8). Run locally as described above.

## 12. Tests

```bash
cd server
npm test              # all tests
npm run test:unit     # unit tests, no database needed
npm run test:api      # API / integration tests, MySQL must be running
```

API tests use a separate database `flowtrack_test` (created automatically); the working database is not touched.

### Results (14.12.2026)

| Suite | Tests | Result | What it checks |
|---|---|---|---|
| Unit | 36 | ✅ pass | Statement parsers, merchant categories, forecast with recurring payments, encryption, PII redaction, AI agent tools, habit profile, parsing of AI answers |
| api/auth | 9 | ✅ pass | Register, bcrypt hash, duplicate email 409, login, forged / expired / `alg=none` tokens, brute force 429, cascade delete |
| api/transactions | 10 | ✅ pass | CRUD, PUT, validation, encryption in DB, access to other users' rows (404), remember rule, foreign key |
| api/import | 6 | ✅ pass | CSV import, duplicates, unsafe and fake files |
| api/goal-insights | 6 | ✅ pass | Goal CRUD, forecast from DB data, Swagger, JSON 404 |
| api/admin | 9 | ✅ pass | 403 for users, admin sees no amounts, filters / sort / pages, block closes login and token, cannot demote self, merchant CRUD |
| api/assistant | 8 | ✅ pass | Auth, validation, 503 without key, 403 without consent, tool call, AI failure 502, deals with verified links, cache |
| **Total** | **84** | **84 passed, 0 failed** | |

**Critical user scenario (checked manually in the browser):** log in → add a transaction on the dashboard → it appears in the list and the forecast updates → log in as admin → block a user → that user loses access immediately.

## 13. Security

| Threat | Protection |
|---|---|
| SQL injection | Only parameterised queries (`?` placeholders), no string concatenation |
| XSS | React escapes output, no `innerHTML`; Helmet CSP and `nosniff` |
| CSRF | The token is sent in the `Authorization` header, not in cookies |
| Brute force | 10 failed logins per IP+email and 50 per IP in 15 min → 429; constant-time response for unknown emails |
| Token theft | 1-day expiry, HS256 fixed, `alg=none` rejected; blocked users rejected on every request |
| Broken access control | Every query is scoped by `user_id`; admin routes require the `admin` role; the admin has no route to user finances |
| File upload | Extension + MIME whitelist, file signature check, 15 MB limit, kept in memory only |
| Data leakage | bcrypt passwords, AES-256-GCM descriptions, secrets only in env files, no card numbers stored |
| AI privacy | Separate consent; names, IIN, card / account numbers, phones and emails are removed before sending |

## 14. Known limitations and future work

- **Not deployed online.** For a public launch, Kazakhstan's personal data law requires storing data on servers in Kazakhstan — the next step is a local cloud with HTTPS.
- **Bank formats.** The parser is tuned for common statement layouts; more real statements are needed for testing.
- **AI features need an API key** and internet; without them the app falls back to the dictionary and templates.
- **Deals search** depends on what is published online; links are verified against search results, but offers can expire.
- **End-to-end tests** are run manually in the browser; an automated Playwright suite is planned.
- **Future:** mobile version, reminders before recurring payments, shared family budgets.

## 15. Contribution

| Member | Contribution |
|---|---|
| Beksultan Yersainov | Whole project: idea and requirements, UI design, React frontend, Express API, MySQL schema, AI agent and deals search, admin panel, security, tests, documentation, presentation |
