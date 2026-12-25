import type { ReactNode } from "react";
import { Icon } from "./bits";

type IconName = Parameters<typeof Icon>[0]["name"];
export const Tile = ({ icon }: { icon: IconName }) => <span className="tile"><Icon name={icon} /></span>;

/** A settings row that opens under itself. */
export function OpenRow({ icon, label, value, open, onToggle, children }:
  { icon?: IconName; label: string; value: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <>
      <button className="row" aria-expanded={open} onClick={onToggle}>{icon && <Tile icon={icon} />}<span className="about">{label}</span><span className="value">{value}</span><Icon name="down" /></button>
      {open && <div className="opened">{children}</div>}
    </>
  );
}
