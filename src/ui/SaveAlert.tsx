import { useEffect, useState } from "react";
import { saveProblem } from "../lib/problem";

/** Says so when anything couldn't be saved on the phone, whichever screen it came from. */
export function SaveAlert() {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const failed = (e: PromiseRejectionEvent) => { const problem = saveProblem(e.reason); if (problem) setText(problem); };
    window.addEventListener("unhandledrejection", failed);
    return () => window.removeEventListener("unhandledrejection", failed);
  }, []);
  return text && <p role="alert" className="alert">{text} <button onClick={() => setText(null)}>OK</button></p>;
}
