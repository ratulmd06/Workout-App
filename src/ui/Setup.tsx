import { useLiveQuery } from "dexie-react-hooks";
import { type ReactNode, useState } from "react";
import type { Cloud, Me } from "../lib/cloud";
import { localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { goodAge, goodWeight, GOALS, LEVELS, type Profile } from "../lib/profile";
import { save, setSetting, setting } from "../lib/records";
import { Choice, num } from "./bits";
import { HeightFields } from "./HeightFields";

/** Asks for a starting point once, after the first sign-in. Everything is optional and can change later in Manage Profile. */
export function Setup({ db, cloud, onSync }: { db: LocalDb; cloud: Cloud; onSync: () => Promise<void> }) {
  const start = useLiveQuery(async () => ({ me: await db.get<Me>("me", { name: "", goal: 4 }), unit: await setting<Unit>(db, "unit", "lb") }), [db]);
  return start ? <Steps db={db} cloud={cloud} onSync={onSync} {...start} /> : null;
}

function Steps({ db, cloud, onSync, me, unit: oldUnit }: { db: LocalDb; cloud: Cloud; onSync: () => Promise<void>; me: Me; unit: Unit }) {
  const today = localDate();
  const [step, setStep] = useState(0);
  // A new login is called "Lifter" until its owner picks a name.
  const [name, setName] = useState(me.name === "Lifter" ? "" : me.name);
  const [birth, setBirth] = useState("");
  const [unit, setUnit] = useState(oldUnit);
  const [heightCm, setHeight] = useState<number | null | undefined>(undefined);
  const [weight, setWeight] = useState("");
  const [level, setLevel] = useState("");
  const [goal, setGoal] = useState("");
  const [perWeek, setPerWeek] = useState(String(me.goal));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const kilos = num(weight);

  const finish = async () => {
    setBusy(true);
    if (!problem) {
      try {
        if (name.trim() && name.trim() !== me.name) await cloud.setName(name.trim());
        if (Number(perWeek) !== me.goal) await cloud.setGoal(weekStart(today), Number(perWeek));
      } catch {
        setProblem("Your name and weekly goal need a connection. Tap again to go on without them, and set them later under More.");
        setBusy(false);
        return;
      }
    }
    if (unit !== oldUnit) await setSetting(db, "unit", unit);
    if (kilos !== null) await save(db, "weigh", { weight: kilos, unit, at: new Date().toISOString() }, today);
    // Last, because this is what closes the setup.
    await setSetting(db, "profile", { ...(birth && { birth }), ...(heightCm && { heightCm }), ...(level && { level }), ...(goal && { goal }) } satisfies Profile);
    void onSync();
  };

  const steps: { title: string; about: string; ok: boolean; body: ReactNode }[] = [
    { title: "About you", about: "A few basics, so your progress has a starting point.", ok: birth === "" || goodAge(birth, today), body: <>
      <label>Name your partner sees<input maxLength={40} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Date of birth<input type="date" max={today} value={birth} onChange={(e) => setBirth(e.target.value)} /></label>
    </> },
    { title: "Your starting point", about: "Your weight today is the first point on your chart.", ok: heightCm !== null && (weight.trim() === "" || goodWeight(kilos)), body: <>
      <Choice label="Units" value={unit} onChange={(u) => { setUnit(u); setHeight(undefined); }} options={[["lb", "US"], ["kg", "Metric"]]} />
      <div className="inline"><HeightFields key={unit} unit={unit} cm={heightCm ?? undefined} onChange={setHeight} /></div>
      <label>Weight ({unit})<input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
      <p className="field">Fitness level</p><Choice label="Fitness level" value={level} onChange={setLevel} options={LEVELS.map((l) => [l, l] as const)} />
    </> },
    { title: "Your goal", about: "What you train for, and how often you plan to.", ok: true, body: <>
      <p className="field">Main goal</p><div className="goals"><Choice label="Main goal" value={goal} onChange={setGoal} options={GOALS.map((g) => [g, g] as const)} /></div>
      <p className="field">Workouts a week</p><Choice label="Workouts a week" value={perWeek} onChange={setPerWeek} options={["2", "3", "4", "5", "6"].map((n) => [n, n] as const)} />
      <p className="muted">Your partner sees whether you hit this number. The rest stays private.</p>
    </> },
  ];
  const now = steps[step], last = step === steps.length - 1;
  return (
    <main className="setup">
      <div className="steps-bar" role="img" aria-label={`Step ${step + 1} of ${steps.length}`}>{steps.map((s, i) => <i key={s.title} className={i <= step ? "on" : ""} />)}</div>
      <h1>{now.title}</h1><p className="muted">{now.about}</p>
      <form onSubmit={(e) => { e.preventDefault(); if (!now.ok || busy) return; if (last) void finish(); else { setStep(step + 1); window.scrollTo(0, 0); } }}>
        {now.body}
        {problem && last && <p role="alert" className="error">{problem}</p>}
        <button className="primary" disabled={!now.ok || busy}>{last ? "Finish" : "Next"}</button>
      </form>
      <div className="split">{step > 0 ? <button className="link" onClick={() => setStep(step - 1)}>‹ Back</button> : <span />}
        <button className="link" onClick={() => void setSetting(db, "profile", {})}>Skip for now</button></div>
    </main>
  );
}
