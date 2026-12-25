import { type KeyboardEvent, type PointerEvent, type RefObject, useRef, useState } from "react";

/** Drag a row to another place by its handle, or use the arrow keys. The first `fixed` rows stay where they are. */
export function useReorder<L extends HTMLElement>(count: number, fixed: number, onMove: (from: number, to: number) => void) {
  const list: RefObject<L | null> = useRef<L>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const move = (from: number, to: number) => { if (to >= fixed && to < count && from !== to) onMove(from, to); };
  const under = (e: PointerEvent) => {
    const rows = [...(list.current?.children ?? [])];
    const at = rows.findIndex((r) => e.clientY < r.getBoundingClientRect().bottom);
    return Math.max(fixed, at < 0 ? rows.length - 1 : at);
  };
  return {
    list,
    /** The class of a row: whether it is being dragged, or where the dragged one will land. */
    row: (i: number) => [drag && drag.from !== drag.to && drag.to === i ? (drag.to > drag.from ? "drop-after" : "drop-before") : "", drag?.from === i ? "dragging" : ""].join(" "),
    grip: (i: number) => ({
      className: "grip",
      onPointerDown: (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, to: i }); },
      onPointerMove: (e: PointerEvent) => { if (drag) setDrag({ ...drag, to: under(e) }); },
      onPointerUp: () => { if (drag) move(drag.from, drag.to); setDrag(null); },
      onPointerCancel: () => setDrag(null),
      onKeyDown: (e: KeyboardEvent) => { const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0; if (by) { e.preventDefault(); move(i, i + by); } },
    }),
  };
}
/** A copy of the list with one item in another place. */
export function moved<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
