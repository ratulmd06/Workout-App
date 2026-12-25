import { useState } from "react";
import type { Unit } from "../lib/metrics";
import { fromFeet, toFeet } from "../lib/profile";
import { num } from "./bits";

/** Gives the height in centimeters, null when it can't be right, and undefined when it's left empty. */
export function HeightFields({ cm, unit, onChange }: { cm?: number; unit: Unit; onChange: (cm: number | null | undefined) => void }) {
  const old = cm ? toFeet(cm) : null;
  const [ft, setFt] = useState(old ? String(old.ft) : ""), [inch, setInch] = useState(old ? String(old.in) : ""), [text, setText] = useState(cm ? String(Math.round(cm)) : "");
  const send = (value: number | null) => onChange(value !== null && value >= 100 && value <= 250 ? value : null);
  const imperial = (f: string, i: string) => {
    setFt(f); setInch(i);
    if (!f.trim() && !i.trim()) return onChange(undefined);
    const feet = num(f), inches = i.trim() ? num(i) : 0;
    send(feet === null || inches === null || inches < 0 || inches >= 12 ? null : fromFeet(feet, inches));
  };
  return unit === "kg"
    ? <label>Height (cm)<input inputMode="decimal" value={text} onChange={(e) => { setText(e.target.value); if (e.target.value.trim()) send(num(e.target.value)); else onChange(undefined); }} /></label>
    : <><label>Height (feet)<input inputMode="numeric" value={ft} onChange={(e) => imperial(e.target.value, inch)} /></label><label>Inches<input inputMode="decimal" value={inch} onChange={(e) => imperial(ft, e.target.value)} /></label></>;
}
