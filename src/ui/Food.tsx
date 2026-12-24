import { useLiveQuery } from "dexie-react-hooks";
import { type FormEvent, useState } from "react";
import { FOODS, searchOnline } from "../data/foods";
import { addDays, localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { macroCalories, scale, targets, total } from "../lib/nutrition";
import { all, between, type Body, type Food as FoodData, type Macros, onDay, type Rec, remove, save, type SavedFood, setting } from "../lib/records";
import { currentRun } from "../lib/stats";
import { Choice, nice, num, Sheet } from "./bits";

export async function currentTargets(db: LocalDb, today: string): Promise<Macros | null> {
  const own = await setting<Macros | null>(db, "macros", null);
  if (own) return own;
  const body = await setting<Body | null>(db, "body", null);
  const last = (await all(db, "weigh")).sort((a, b) => a.data.at.localeCompare(b.data.at)).at(-1);
  return body && last ? targets(body, last.data.weight, last.data.unit, today) : null;
}

const hourName = (h: number) => new Date(2020, 0, 1, h).toLocaleTimeString(undefined, { hour: "numeric" });
type Pick = SavedFood & { items?: FoodData[] };

export function Food({ db, onSetUp }: { db: LocalDb; onSetUp: () => void }) {
  const today = localDate();
  const [day, setDay] = useState(today);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Rec<"food"> | null>(null);
  const [mealName, setMealName] = useState<string | null>(null);
  const data = useLiveQuery(async () => ({
    foods: (await onDay(db, "food", day)).sort((a, b) => a.data.hour - b.data.hour || a.updated_at.localeCompare(b.updated_at)),
    goal: await currentTargets(db, today),
    streak: currentRun((await between(db, "food", addDays(today, -400), today)).map((f) => f.day!), today),
  }), [db, day, today]);
  if (!data) return null;
  const { foods, goal, streak } = data;
  const sum = total(foods.map((f) => f.data));
  const hours = [...new Set(foods.map((f) => f.data.hour))];
  const bar = (name: string, value: number, target?: number) => (
    <li key={name}><span>{name}</span><b>{Math.round(value)}{target !== undefined && <small> of {target}{name === "Calories" ? "" : " g"}</small>}</b>
      {target !== undefined && <progress aria-label={name} max={Math.max(1, target)} value={Math.min(value, Math.max(1, target))} />}</li>
  );
  const saveMeal = async (e: FormEvent) => {
    e.preventDefault();
    if (!mealName?.trim()) return;
    await save(db, "savedFood", { ...sum, name: mealName.trim(), serving: "1 meal", items: foods.map((f) => f.data) });
    setMealName(null);
  };
  return (
    <section>
      <div className="daybar">
        <button aria-label="Day before" onClick={() => setDay(addDays(day, -1))}>‹</button>
        <h1>{day === today ? "Today" : nice(day)}</h1>
        <button aria-label="Day after" disabled={day >= today} onClick={() => setDay(addDays(day, 1))}>›</button>
      </div>
      <ul className="macros">
        {bar("Calories", sum.kcal, goal?.kcal)}{bar("Protein", sum.protein, goal?.protein)}{bar("Carbs", sum.carbs, goal?.carbs)}{bar("Fat", sum.fat, goal?.fat)}
      </ul>
      <p className="muted">Fiber {Math.round(sum.fiber)} g, sugar {Math.round(sum.sugar)} g, sodium {Math.round(sum.sodium).toLocaleString()} mg. {streak} {streak === 1 ? "day" : "days"} logged in a row.</p>
      {!goal && <button onClick={onSetUp}>Set up your targets</button>}
      <button className="primary" onClick={() => setAdding(true)}>Search Food</button>
      {foods.length === 0 && <p className="muted">Nothing logged {day === today ? "yet today" : "this day"}.</p>}
      {hours.map((h) => (
        <div key={h}>
          <h2 className="hour">{hourName(h)}<span>{Math.round(total(foods.filter((f) => f.data.hour === h).map((f) => f.data)).kcal)} cal</span></h2>
          <ul className="rows">
            {foods.filter((f) => f.data.hour === h).map((f) => {
              const n = scale(f.data, f.data.qty);
              return <li key={f.id}><button onClick={() => setEditing(f)}><b>{f.data.name}</b>
                <span>{f.data.qty} × {f.data.serving}. {Math.round(n.kcal)} cal, {n.protein} P, {n.carbs} C, {n.fat} F</span></button></li>;
            })}
          </ul>
        </div>
      ))}
      {foods.length > 1 && (mealName === null
        ? <button onClick={() => setMealName("")}>Save this day's food as a meal</button>
        : <form className="inline" onSubmit={saveMeal}><input aria-label="Meal name" autoFocus maxLength={80} value={mealName} onChange={(e) => setMealName(e.target.value)} placeholder="Meal name" /><button>Save</button></form>)}
      {adding && <AddFood db={db} day={day} onClose={() => setAdding(false)} />}
      {editing && (
        <Sheet title={editing.data.name} onClose={() => setEditing(null)}>
          <Amount food={editing.data} qty={editing.data.qty} hour={editing.data.hour} action="Save"
            onDone={async (qty, hour) => { await save(db, "food", { ...editing.data, qty, hour }, editing.day, editing.id); setEditing(null); }} />
          <button className="danger" onClick={async () => { await remove(db, editing.id); setEditing(null); }}>Remove</button>
        </Sheet>
      )}
    </section>
  );
}

function Amount({ food, qty, hour, action, onDone }: { food: SavedFood; qty: number; hour: number; action: string; onDone: (qty: number, hour: number) => void }) {
  const [text, setText] = useState(String(qty));
  const [at, setAt] = useState(hour);
  const q = num(text);
  const ok = q !== null && q > 0 && q <= 100;
  const n = scale(food, ok ? q : 0);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onDone(q, at); }}>
      <div className="pair">
        <label>Servings of {food.serving}<input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <label>Time<select value={at} onChange={(e) => setAt(Number(e.target.value))}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourName(h)}</option>)}</select></label>
      </div>
      <p>{Math.round(n.kcal)} calories. {n.protein} g protein, {n.carbs} g carbs, {n.fat} g fat</p>
      {!ok && <p role="alert" className="error">Enter an amount between 0 and 100</p>}
      <button className="primary" disabled={!ok}>{action}</button>
    </form>
  );
}

function AddFood({ db, day, onClose }: { db: LocalDb; day: string; onClose: () => void }) {
  const [tab, setTab] = useState<"search" | "saved" | "quick">("search");
  const [query, setQuery] = useState("");
  const [online, setOnline] = useState<SavedFood[] | null>(null);
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<Pick | null>(null);
  const saved = useLiveQuery(() => all(db, "savedFood"), [db], []);
  const recent = useLiveQuery(async () => {
    const rows = (await between(db, "food", addDays(day, -30), day)).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return [...new Map(rows.map((r) => [r.data.name, r.data] as const).reverse()).values()].reverse().slice(0, 8);
  }, [db, day], []);
  const hour = new Date().getHours();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (f: SavedFood) => words.every((w) => f.name.toLowerCase().includes(w));
  const local = words.length ? [...saved.map((s) => s.data), ...FOODS].filter(match).slice(0, 25) : recent;

  const add = async (food: Pick, qty: number, at: number) => {
    // A saved meal is logged as its separate foods, so each stays editable.
    for (const item of food.items ?? [food]) {
      const { items: _items, ...plain } = item as Pick;
      await save(db, "food", { ...plain, qty: qty * ((item as FoodData).qty && food.items ? (item as FoodData).qty : 1), hour: at }, day);
    }
    onClose();
  };
  const lookUp = async () => {
    setNote("Searching…");
    try { const r = await searchOnline(query); setOnline(r); setNote(r.length ? "" : "No packaged food found"); }
    catch { setOnline(null); setNote("Couldn't reach Open Food Facts. Try again, or use Quick Cals."); }
  };
  const list = (foods: SavedFood[]) => (
    <ul className="rows">{foods.map((f, i) => <li key={i}><button onClick={() => setPicked(f)}><b>{f.name}</b><span>{f.serving}. {Math.round(f.kcal)} cal, {Math.round(f.protein)} P, {Math.round(f.carbs)} C, {Math.round(f.fat)} F</span></button></li>)}</ul>
  );
  return (
    <Sheet title={picked ? picked.name : "Search Food"} onClose={picked ? () => setPicked(null) : onClose}>
      {picked ? <Amount food={picked} qty={1} hour={hour} action="Log food" onDone={(q, h) => add(picked, q, h)} /> : (
        <>
          <Choice label="Source" value={tab} onChange={setTab} options={[["search", "Search"], ["saved", "Saved"], ["quick", "Quick Cals"]]} />
          {tab === "search" && (
            <>
              <form className="inline" onSubmit={(e) => { e.preventDefault(); if (query.trim()) void lookUp(); }}>
                <input type="search" aria-label="Food or barcode number" placeholder="Food or barcode number" value={query} onChange={(e) => { setQuery(e.target.value); setOnline(null); setNote(""); }} />
                <button disabled={!query.trim()}>Packaged</button>
              </form>
              {!words.length && recent.length > 0 && <h2>Recent</h2>}
              {list(local)}
              {note && <p role="status" className="muted">{note}</p>}
              {online && online.length > 0 && <><h2>Packaged foods</h2>{list(online)}<p className="muted">From <a href="https://openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, entered by volunteers. Check the label.</p></>}
            </>
          )}
          {tab === "saved" && (
            <>
              {saved.length === 0 && <p className="muted">Foods and meals you save show up here.</p>}
              <ul className="rows">{saved.map((s) => <li key={s.id} className="split"><button onClick={() => setPicked(s.data)}><b>{s.data.name}</b><span>{s.data.serving}. {Math.round(s.data.kcal)} cal</span></button>
                <button className="link danger" aria-label={`Delete ${s.data.name}`} onClick={() => remove(db, s.id)}>Delete</button></li>)}</ul>
            </>
          )}
          {tab === "quick" && <QuickAdd onLog={(f) => add(f, 1, hour)} onSave={async (f) => { await save(db, "savedFood", f); setTab("saved"); }} />}
        </>
      )}
    </Sheet>
  );
}

function QuickAdd({ onLog, onSave }: { onLog: (f: SavedFood) => void; onSave: (f: SavedFood) => void }) {
  const [v, setV] = useState({ name: "", serving: "", protein: "", carbs: "", fat: "", alcohol: "" });
  const field = (key: "protein" | "carbs" | "fat" | "alcohol", label: string) =>
    <label>{label} (g)<input inputMode="decimal" value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} /></label>;
  const [p, c, f, a] = [v.protein, v.carbs, v.fat, v.alcohol].map((x) => (x.trim() === "" ? 0 : num(x)));
  const ok = [p, c, f, a].every((x) => x !== null && x >= 0 && x <= 2000) && p! + c! + f! + a! > 0;
  const kcal = ok ? macroCalories(p!, c!, f!, a!) : 0;
  const food = (): SavedFood => ({ name: v.name.trim() || "Quick Cals", serving: v.serving.trim() || "1 serving", kcal, protein: p!, carbs: c!, fat: f! });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onLog(food()); }}>
      <div className="pair"><label>Name (optional)<input maxLength={80} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
        <label>Serving (optional)<input maxLength={40} value={v.serving} onChange={(e) => setV({ ...v, serving: e.target.value })} /></label></div>
      <div className="pair">{field("protein", "Protein")}{field("carbs", "Carbs")}</div>
      <div className="pair">{field("fat", "Fat")}{field("alcohol", "Alcohol")}</div>
      <p>{kcal} calories</p>
      <button className="primary" disabled={!ok}>Log food</button>
      <button type="button" disabled={!ok || !v.name.trim()} onClick={() => onSave(food())}>Save for later</button>
    </form>
  );
}
