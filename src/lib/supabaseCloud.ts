import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Cloud, CloudSet, CloudWorkout } from "./cloud";
import type { SharedWeek } from "./streak";

const LAST_USER = "workout-last-user";
const PAGE = 500;

export class SupabaseCloud implements Cloud {
  readonly demo = false;
  private client: SupabaseClient;
  constructor(url: string, key: string) { this.client = createClient(url, key); }

  async signIn(email: string, password: string) {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    localStorage.setItem(LAST_USER, data.user.id);
    return data.user.id;
  }
  async signOut() {
    localStorage.removeItem(LAST_USER);
    await this.client.auth.signOut({ scope: "local" });
  }
  async userId() {
    // Offline with an expired session there is no user to read, but the log
    // on this phone must still open. The server checks the session on sync.
    const { data } = await this.client.auth.getSession();
    return data.session?.user.id ?? localStorage.getItem(LAST_USER);
  }
  async pushWorkouts(rows: CloudWorkout[]) {
    const { error } = await this.client.from("workouts").upsert(rows);
    if (error) throw error;
  }
  async pushSets(rows: CloudSet[]) {
    const { error } = await this.client.from("sets").upsert(rows);
    if (error) throw error;
  }
  pullWorkouts(since: string) { return this.pull<CloudWorkout>("workouts", since); }
  pullSets(since: string) { return this.pull<CloudSet>("sets", since); }

  private async pull<T>(table: string, since: string): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.client.from(table).select("*")
        .gt("synced_at", since).order("synced_at").order("id").range(from, from + PAGE - 1);
      if (error) throw error;
      out.push(...(data as T[]));
      if (data.length < PAGE) return out;
    }
  }
  async sharedWeeks() {
    const { data, error } = await this.client.rpc("shared_weeks");
    if (error) throw error;
    return data as SharedWeek[];
  }
  async partnerName() {
    const { data, error } = await this.client.rpc("partner_name");
    if (error) throw error;
    return data as string | null;
  }
}
