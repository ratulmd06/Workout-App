# Workout App

A training log for exactly two people. Each has a private account. The only thing they share is a streak that grows when both hit their weekly goal.

![Today, a program and the set logger](docs/screens.png)

**Status: proof of concept.** Training, offline logging, sync and the shared streak work. Nutrition, body weight, the workout builder and exercise demos come next.

## What it does

- **Seven original programs**, each at three levels with every workout written out, in [`src/data/programs.ts`](src/data/programs.ts).
- **Offline first.** Every value is saved on the phone as it is typed and synced when there is a connection.
- **A rest timer that keeps time.** It stores when the rest ends, so locking the phone doesn't stop it. It can't alert you while the app is closed yet.
- **Private by database rule.** Row-level security limits every row to its owner. A third account can't be created.
- **A shared streak.** Each person can see whether the other hit the goal each week, and nothing else about their training.

## Run it

```bash
npm install
npm run dev
```

Without any settings the app runs as a demo with two made-up people, and all data stays in the browser.

To use real accounts:

1. Create a [Supabase](https://supabase.com) project and run [`supabase/setup.sql`](supabase/setup.sql) in its SQL editor.
2. Add the two people under Authentication, then turn off new sign-ups.
3. Copy `.env.example` to `.env.local` and fill in the project URL and the publishable key. Never use the secret key here.

## Tests

```bash
npm test                                   # logic, programs, storage and sync
npm run test:db                            # privacy rules, on a throwaway Postgres
npm run build && npx playwright install chromium && npm run test:e2e   # the app in a phone-sized browser
```

The database tests need Postgres installed. They use a small stand-in for Supabase's login tables.

## Built with

React, TypeScript, Vite, Dexie (IndexedDB) and Supabase.
