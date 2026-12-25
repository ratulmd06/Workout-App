import { type ReactNode, useState } from "react";
import { exerciseInfo } from "../data/exercises";
import { groupSeries } from "../lib/series";
import { Icon, Sheet } from "./bits";
import { Picture } from "./Picture";
import { useReorder } from "./useReorder";

export type MenuPick = "rearrange" | "swap" | "info" | "notes";
const ITEMS: [MenuPick, Parameters<typeof Icon>[0]["name"], string, string][] = [
  ["rearrange", "order", "Rearrange Series", "Change the order for today"],
  ["swap", "swap", "Swap Exercise", "Pick another one for today"],
  ["info", "info", "Exercise Info", "How to do it, history and records"],
  ["notes", "note", "Notes", "Seat height, grip, how it felt"],
];

/** What the three dots next to an exercise open. */
export function ExerciseMenu({ title, off = [], onPick, onClose, children }: { title: string; /** Choices that make no sense right now. */ off?: MenuPick[]; onPick: (p: MenuPick) => void; onClose: () => void; children?: ReactNode }) {
  return (
    <Sheet title={title} short onClose={onClose}>
      <ul className="rows menu">{ITEMS.map(([id, icon, name, hint]) => <li key={id}><button disabled={off.includes(id)} onClick={() => onPick(id)}><Icon name={icon} /><b>{name}</b><span>{hint}</span></button></li>)}</ul>
      {children}
    </Sheet>
  );
}

/** The series of a workout, to drag into another order. */
export function Rearrange({ items, onMove, onClose }: { items: { series: string; exerciseId: string }[]; onMove: (from: number, to: number) => void; onClose: () => void }) {
  const groups = groupSeries(items);
  const { list, row, grip } = useReorder<HTMLUListElement>(groups.length, 0, onMove);
  return (
    <Sheet title="Rearrange Series" onClose={onClose}>
      <p className="muted">Drag a series to another place. This counts for today only.</p>
      <ul className="parts" ref={list}>
        {groups.map((group, i) => (
          <li key={i} className={row(i)}>
            <button aria-label={`Move series ${group[0].series[0]}`} {...grip(i)}><Icon name="grip" /></button>
            <Picture exercise={group[0].exerciseId} />
            <span>{group.map((e, n) => <span key={n}><b>{e.series}</b> {exerciseInfo(e.exerciseId).name}</span>)}</span>
          </li>
        ))}
      </ul>
      <button className="primary" onClick={onClose}>Done</button>
    </Sheet>
  );
}

/** A note is saved while it is typed. */
export function Notes({ title, note, onNote, onClose }: { title: string; note: string; onNote: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(note);
  return (
    <Sheet title="Notes" short onClose={onClose}>
      <label>{title}<textarea rows={4} maxLength={500} aria-label="Note" autoFocus value={text} placeholder="Seat height, grip, how it felt" onChange={(e) => { setText(e.target.value); onNote(e.target.value); }} /></label>
      <button className="primary" onClick={onClose}>Done</button>
    </Sheet>
  );
}
