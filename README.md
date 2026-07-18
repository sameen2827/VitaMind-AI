# VitaMind AI

An AI-powered mental wellness platform designed to help users monitor their emotional well-being, access personalized mental health insights, and generate comprehensive wellness reports through an intuitive and modern interface.

## 🌐 Live Demo

🔗 https://vita-mind-ai-tw96-mu.vercel.app

## Setup

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```

2. Apply database migrations to a new database:
   ```bash
   npm run db:deploy
   ```

   For a database that already contains the application tables, follow
   [the baseline instructions](docs/database-migrations.md) first.

3. Start development server:
   ```bash
   npm run dev
   ```

## Quality checks

Run `npm run check` for lint, type checking, and unit tests. Browser smoke tests
are available through `npm run test:e2e` after installing the Playwright
browser with `npx playwright install chromium`.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `GROQ_API_KEY` | Groq API key for AI features |
| `AUTH_SECRET` | Auth.js secret (`openssl rand -base64 32`) |
| `AUTH_URL` | App URL (e.g. `http://localhost:3000`) |
| `AUTH_GOOGLE_ID` | Google OAuth client ID (optional) |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret (optional) |

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── (marketing)/        # Public pages
│   ├── (auth)/             # Login, register, onboarding
│   ├── (dashboard)/        # Protected app pages
│   └── api/v1/             # REST API routes
├── components/
│   ├── ui/                 # shadcn primitives
│   ├── layout/             # Shell, sidebar, header
│   ├── dashboard/          # Dashboard widgets
│   ├── auth/               # Auth forms
│   ├── coach/              # AI chat
│   ├── trackers/           # Health trackers
│   ├── planners/           # Diet & exercise
│   ├── medicine/           # OpenFDA search
│   ├── analytics/          # Charts
│   ├── reports/            # PDF reports
│   └── shared/             # Glass cards, motion, etc.
├── lib/                    # Clients, auth, AI, FDA
├── server/
│   ├── actions/            # Server Actions
│   └── services/           # Business logic
└── types/                  # TypeScript definitions
```

## Features

- Authentication (email + Google OAuth)
- Dashboard with wellness score & charts
- AI Health Coach, Symptom Checker, Diet/Exercise Planners
- BMI & Water calculators
- Sleep, Weight, Mood trackers
- OpenFDA medicine search
- Weekly & Monthly AI reports with PDF export

## Disclaimer

VitaMind AI provides educational wellness guidance only. It does not diagnose conditions or prescribe medications.
