import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { localDate } from "../lib/dates";
import { bringBack, recentlyDeleted } from "../lib/deleted";
import type { LocalDb } from "../lib/db";
import { nice } from "./bits";

const PAGE = 30;

export function RecentlyDeleted({ db }: { db: LocalDb }) {
  const items = useLiveQuery(() => recentlyDeleted(db), [db]);
  const [shown, setShown] = useState(PAGE);
  if (!items) return null;
  return (
    <section>
      <h1>Recently Deleted</h1>
      <p className="muted">{items.length ? "Nothing here is gone. Bring back anything you deleted by mistake." : "Nothing is deleted. Anything you delete shows up here, and you can bring it back."}</p>
      <ul className="deleted">{items.slice(0, shown).map((x) => (
        <li key={x.id}><span className="about"><b>{x.name}</b><small>{x.what}{x.day && ` of ${nice(x.day)}`}. Deleted {nice(localDate(new Date(x.at)), { month: "short", day: "numeric" })}</small></span>
          <button aria-label={`Bring back ${x.name}`} onClick={() => void bringBack(db, x)}>Bring back</button></li>
      ))}</ul>
      {items.length > shown && <button className="wide" onClick={() => setShown(shown + PAGE)}>Show older ones</button>}
    </section>
  );
}
