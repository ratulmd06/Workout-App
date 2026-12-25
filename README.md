# Workout App

A training log for exactly two people. Each has a private account. The only thing they share is a streak that grows when both hit their weekly goal.

![Today, on-demand workouts, a workout and the dashboard](docs/screens.png)

**[Try the demo](https://ratulmd06.github.io/Workout-App/?demo)** with two made-up people. Nothing you enter leaves your browser.

## What it does

- **Your own programs.** Rest days and phases included, and the app opens on the next workout. See every day up front, drag days into a new order, mark one off or restart. A program can't be deleted, and changes made during a workout count for that day only. They are stored only in your account.
- **On-demand workouts.** Single sessions, warm-ups and stretches for any day, with tabs by type and favorites. Timed holds have their own timer.
- **A workout builder**, an exercise library with a 3D animation and step-by-step instructions for every exercise, a calendar, 11 set types, supersets, notes, swaps and personal records.
- **A picture for everything.** Programs, workouts and exercises show a still of the same 3D figure that is in the animations, with a glow and a badge in the color of the level. `tools/pictures` draws them.
- **A dashboard** with the active program, body weight, habits, personal records, sets per muscle, lifetime stats and medals. Drag the parts into your own order or switch them off.
- **Offline first.** Every value is saved on the phone as it is typed and synced when there is a connection.
- **Two copies of everything.** Logs live on the phone and in the database, including a workout still in progress. You can also download a backup file and bring it back. The database also keeps the old version of anything that changes, and deleted entries can be brought back from the app.
- **A rest timer that keeps time.** It stores when the rest ends, so locking the phone doesn't stop it. It beeps while the app is open, but can't alert you while it is closed.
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
VITE_STRESS=500 npx vitest run src/lib/stress.test.ts   # 500 random histories on two phones with a bad connection
npm run test:db                            # privacy rules, on a throwaway Postgres
npm run build && npx playwright install chromium && npm run test:e2e   # the app in a phone-sized browser
```

The database tests need Postgres installed. They use a small stand-in for Supabase's login tables.

## How the numbers work

| Number | Formula |
|---|---|
| Estimated 1-rep max | Weight ÷ (1 − 0.025 × reps), up to 12 reps |
| Shared streak | Weeks when both people hit their goal. A missed week uses a freeze, and four in a row earn one, up to two |

The 1-rep max is an estimate.

## Built with

React, TypeScript, Vite, Dexie (IndexedDB), three.js and Supabase.
