# Workout App

[![Test and publish](https://github.com/ratulmd06/Workout-App/actions/workflows/site.yml/badge.svg)](https://github.com/ratulmd06/Workout-App/actions/workflows/site.yml)

An offline-first workout tracker for two people who train apart and keep each other going. Each person has a private account. The only thing they share is a streak that grows when both hit their weekly goal.

**[Try the live demo](https://ratulmd06.github.io/Workout-App/?demo)**. There is nothing to install and no sign-up. Pick one of two made-up people and look around. What you enter stays in your browser.

<p align="center"><img src="docs/demo.gif" width="300" alt="Opening the demo, starting a workout, watching the 3D animation of an exercise and logging a set that breaks a record"></p>

## At a glance

| | |
|---|---|
| **What it is** | An installable web app, designed for two iPhones |
| **Front end** | React, TypeScript, Vite, three.js |
| **Data** | IndexedDB on the phone (Dexie), Postgres in the cloud (Supabase) |
| **Privacy** | Row-level security in the database, tested on every push |
| **Quality** | Unit, randomized sync, database and browser tests, which must all pass before a version goes live |

## What it does

![The next workout, exercise instructions, logging sets, and the dashboard](docs/screens.png)

- **Programs and single workouts.** Programs have phases and rest days, and the app opens on the next workout. There are also on-demand sessions and a workout builder.
- **Fast logging.** Last time's numbers are filled in as hints, the rest timer starts by itself, and new records are called out. It supports 11 set types, supersets, timed holds, notes and exercise swaps.
- **3D exercise animations.** All 112 built-in exercises have an animation and step-by-step instructions. The figure, the equipment and the movements are drawn in code, with no video files.
- **A dashboard** with body weight, habits, records, sets per muscle, lifetime stats and medals, in the order you choose.
- **A shared streak.** Each person sees whether the other hit the goal that week, and nothing else about their training. A missed week can use a freeze, and four good weeks in a row earn one.

## How it works

```mermaid
flowchart LR
  subgraph phone["Each person's phone"]
    ui["React app"] <--> local[("IndexedDB")]
    local <--> sync["Sync"]
  end
  subgraph cloud["Supabase"]
    rls{{"Row-level security"}} <--> tables[("Workouts, sets, records")]
    tables -- "on every change" --> history[("Old versions")]
    tables --> streak["Weekly goal: hit or not"]
  end
  sync <--> rls
  streak -- "all the other person can see" --> sync
```

The screens only talk to the database on the phone, so the app works the same with no signal. Sync runs in the background and sends what's new.

## Decisions worth a look

**The phone comes first.** Gyms have bad reception. Every value is written to IndexedDB as it is typed, so closing the app in the middle of a set loses nothing. The cloud is a second copy, not something to wait for. See [`db.ts`](src/lib/db.ts) and [`session.ts`](src/lib/session.ts).

**Sync that can fail at any point.** Rows have ids made on the phone, so sending one twice is harmless. The newest edit wins, and the database itself rejects an older edit that arrives late. If the server refuses one bad row, the rest still go through. The trade-off is that two edits of the same row on two phones keep only the newer one, which suits an account used by one person. See [`sync.ts`](src/lib/sync.ts).

**Privacy lives in the database, not in the app.** Even a changed app can't read the other person's rows. The streak comes from one database function that returns hit or not for each week. See [`0001_init.sql`](supabase/migrations/0001_init.sql) and [its tests](supabase/tests/privacy.sql).

**Mistakes can be undone.** Deleting only marks a row, and a database trigger keeps the version before every change. Deleted entries can be brought back in the app, and a backup file holds everything. See [`0003_history.sql`](supabase/migrations/0003_history.sql).

**A timer that survives a locked phone.** It stores the time when the rest ends instead of counting down, so it is right when the phone wakes up.

**Animations as code.** Each movement is a short code such as a press or a hinge with its options. One set of functions poses the figure, places the equipment and keeps hands and feet in contact. See [`patterns.ts`](src/lib/patterns.ts) and [`stage.ts`](src/lib/stage.ts).

## Testing

| Layer | What it checks |
|---|---|
| Logic | Programs, streaks, records, storage and sync, with Vitest |
| Randomized sync | Random edits on two phones with a connection that drops before or after the server saves. No logged set may be lost. |
| Database | Privacy rules, late edits and old versions, on a real Postgres |
| Browser | Whole flows in a phone-sized Chromium with Playwright, including logging offline, restarting and syncing later |

The longest randomized run covered 500 histories without losing a logged set. It also turned up real problems. For example, with years of history, ticking a set waited on a search through all of it before saving. Now the set is saved first.

```bash
npm test             # logic, storage and randomized sync
npm run test:db      # database rules, needs Postgres installed
npm run build && npx playwright install chromium && npm run test:e2e
VITE_STRESS=500 npx vitest run src/lib/stress.test.ts   # the long randomized run
```

## Limits

- It is made for exactly two accounts. The database refuses a third.
- The rest timer beeps while the app is open, but can't alert you while it is closed.
- The estimated 1-rep max is an estimate: weight ÷ (1 − 0.025 × reps), up to 12 reps.

## Run it yourself

```bash
npm install
npm run dev
```

Without any settings the app runs as the demo. To use real accounts:

1. Create a [Supabase](https://supabase.com) project and run [`supabase/setup.sql`](supabase/setup.sql) in its SQL editor.
2. Add the two people under Authentication, then turn off new sign-ups.
3. Copy `.env.example` to `.env.local` and fill in the project URL and the publishable key. Never use the secret key here.

## Find your way around

| Folder | Contents |
|---|---|
| `src/ui` | Screens and components |
| `src/lib` | Storage, sync, stats, streak and the 3D engine, with their tests |
| `src/data` | Built-in exercises, instructions and movements |
| `supabase` | Database schema, privacy rules and their tests |
| `e2e` | Browser tests |
| `tools/pictures` | Draws the still pictures from the 3D figure |

## How it was made

I set the goals and rules, picked the design and directed each change. The code was written with [Claude Code](https://claude.com/claude-code), Anthropic's coding agent, as the commit history shows.
