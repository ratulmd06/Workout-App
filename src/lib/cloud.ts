import type { RecordRow, SetRow, WorkoutRow } from "./db";
import type { SharedWeek } from "./streak";

export type CloudWorkout = Omit<WorkoutRow, "dirty" | "finished_at"> & { finished_at: string; synced_at?: string };
export type CloudSet = Pick<SetRow, "id" | "workout_id" | "exercise_id" | "position" | "set_type" | "unit" | "deleted" | "updated_at">
  & { reps: number; weight: number; done_at: string; note: string; synced_at?: string };
export type CloudRecord = Omit<RecordRow, "dirty"> & { synced_at?: string };
export interface Me { name: string; goal: number }

export interface Cloud {
  readonly demo: boolean;
  signIn(email: string, password: string): Promise<string>;
  signOut(): Promise<void>;
  changePassword(password: string): Promise<void>;
  /** The signed-in person's id, or null. Works without a connection. */
  userId(): Promise<string | null>;
  /** The address they sign in with, for their own profile. */
  email(): Promise<string | null>;
  /** True when the sign-in has run out, so nothing can be saved to the cloud. */
  needsSignIn(): Promise<boolean>;
  pushWorkouts(rows: CloudWorkout[]): Promise<void>;
  pushSets(rows: CloudSet[]): Promise<void>;
  /** Rows changed on the server after `since`, oldest first. */
  pullWorkouts(since: string): Promise<CloudWorkout[]>;
  pullSets(since: string): Promise<CloudSet[]>;
  pushRecords(rows: CloudRecord[]): Promise<void>;
  pullRecords(since: string): Promise<CloudRecord[]>;
  me(): Promise<Me>;
  setName(name: string): Promise<void>;
  /** The goal counts from this week on. Past weeks keep the goal they had. */
  setGoal(week: string, goal: number): Promise<void>;
  /** Per week: did each person hit their goal? Nothing else about the partner. */
  sharedWeeks(): Promise<SharedWeek[]>;
  partnerName(): Promise<string | null>;
}
