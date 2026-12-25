import { useState } from "react";
import type { Phase, Program } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { startPlan } from "../lib/plan";
import { Ask, Sheet } from "./bits";

/** Goes back to day 1 of the phase or the program. The logs are never touched. */
export function Restart({ db, prog, phase, what, onClose }: { db: LocalDb; prog: Program; phase: Phase; what?: "phase" | "program"; onClose: () => void }) {
  const [picked, setPicked] = useState(what ?? null);
  if (!picked) return (
    <Sheet title="Restart" onClose={onClose}>
      <ul className="rows"><li><button onClick={() => setPicked("phase")}><b>Restart phase</b><span>Back to day 1 of {phase.name}</span></button></li>
        <li><button onClick={() => setPicked("program")}><b>Restart program</b><span>Back to day 1 of {prog.name}</span></button></li></ul>
    </Sheet>
  );
  const whole = picked === "program";
  return <Ask title={`Restart ${whole ? prog.name : phase.name}?`} text="You go back to day 1. Everything you finished stays in your logs." yes="Restart" onClose={onClose}
    onYes={async () => { await startPlan(db, prog, whole ? prog.phases[0] : phase); onClose(); }} />;
}
