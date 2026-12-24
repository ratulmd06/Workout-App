# Workout App

A training log for exactly two people. Each has a private account. The only thing they share is a streak that grows when both hit their weekly goal.

![Today, a program and the set logger](docs/screens.png)

**[Try the demo](https://ratulmd06.github.io/Workout-App/?demo)** with two made-up people. Nothing you enter leaves your browser.

## What it does

- **Thirteen original programs**, each at three levels with every workout written out, in [`src/data/programs.ts`](src/data/programs.ts).
- **Private programs.** Put your own workouts in order and follow them like a built-in program. They are stored only in your account.
- **A workout builder**, an exercise library, a calendar, 11 set types, supersets, notes, swaps and personal records.
- **Nutrition.** Calorie and macro targets with the math shown, common foods offline, packaged foods and barcodes from [Open Food Facts](https://openfoodfacts.org), saved foods and meals.
- **A dashboard** with body weight and strength charts, habits, lifetime stats and medals.
- **Offline first.** Every value is saved on the phone as it is typed and synced when there is a connection.
- **Two copies of everything.** Logs live on the phone and in the database, including a workout still in progress. You can also download a backup file and bring it back.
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
npm run test:db                            # privacy rules, on a throwaway Postgres
npm run build && npx playwright install chromium && npm run test:e2e   # the app in a phone-sized browser
```

The database tests need Postgres installed. They use a small stand-in for Supabase's login tables.

## How the numbers work

| Number | Formula |
|---|---|
| Resting calories | Harris-Benedict |
| Target | Resting × activity (1.2 to 1.9) + goal, never below resting |
| Macros | Protein 1.2 g/lb, fat 30% of calories, carbs the rest |
| Estimated 1-rep max | Weight ÷ (1 − 0.025 × reps), up to 12 reps |
| Shared streak | Weeks when both people hit their goal. A missed week uses a freeze, and four in a row earn one, up to two |

These are estimates, not medical advice.

## Built with

React, TypeScript, Vite, Dexie (IndexedDB) and Supabase.
