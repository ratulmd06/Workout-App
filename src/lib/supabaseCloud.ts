import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Cloud, CloudRecord, CloudSet, CloudWorkout, Me } from "./cloud";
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
  async changePassword(password: string) {
    const { error } = await this.client.auth.updateUser({ password });
    if (error) throw error;
  }
  async userId() {
    // Offline with an expired session there is no user to read, but the log
    // on this phone must still open. The server checks the session on sync.
    const { data } = await this.client.auth.getSession();
    return data.session?.user.id ?? localStorage.getItem(LAST_USER);
  }
  async email() { return (await this.client.auth.getSession()).data.session?.user.email ?? null; }
  async needsSignIn() {
    const { data, error } = await this.client.auth.getSession();
    // A failed refresh with a connection problem is not a sign-out.
    return !data.session && error?.name !== "AuthRetryableFetchError";
  }
  async pushWorkouts(rows: CloudWorkout[]) {
    const { error } = await this.client.from("workouts").upsert(rows);
    if (error) throw error;
  }
  async pushSets(rows: CloudSet[]) {
    const { error } = await this.client.from("sets").upsert(rows);
    if (error) throw error;
  }
  async pushRecords(rows: CloudRecord[]) {
    const { error } = await this.client.from("records").upsert(rows, { onConflict: "user_id,id" });
    if (error) throw error;
  }
  async me(): Promise<Me> {
    const [profile, goal] = await Promise.all([
      this.client.from("profiles").select("display_name").single(),
      this.client.from("weekly_goals").select("goal").order("effective_week", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (profile.error) throw profile.error;
    if (goal.error) throw goal.error;
    return { name: profile.data.display_name, goal: goal.data?.goal ?? 4 };
  }
  async setName(name: string) {
    const id = await this.userId();
    const { error } = await this.client.from("profiles").update({ display_name: name }).eq("id", id!);
    if (error) throw error;
  }
  async setGoal(week: string, goal: number) {
    const { error } = await this.client.from("weekly_goals")
      .upsert({ user_id: await this.userId(), effective_week: week, goal }, { onConflict: "user_id,effective_week" });
    if (error) throw error;
  }
  pullRecords(since: string) { return this.pull<CloudRecord>("records", since); }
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
