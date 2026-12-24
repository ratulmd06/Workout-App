import { Component, type ReactNode } from "react";
import { makeBackup } from "../lib/backup";
import { localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { download } from "./bits";

/** Shown in place of a screen that failed, so the rest of the app keeps working. */
export class Trouble extends Component<{ db: LocalDb; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    const { db } = this.props;
    return (
      <section role="alert">
        <h1>This screen couldn't open</h1>
        <p>Your log is still on this phone.</p>
        <button className="primary" onClick={() => this.setState({ failed: false })}>Try again</button>
        <button onClick={async () => download(`workout-backup-${localDate()}.json`, await makeBackup(db))}>Download a backup</button>
      </section>
    );
  }
}
