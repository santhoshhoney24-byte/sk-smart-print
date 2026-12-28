import type { Db } from "mongodb";

export type IntakeSettings = { paused: boolean; message: string | null };

export async function getIntake(db: Db): Promise<IntakeSettings> {
  const doc = await db
    .collection<{ _id: string; paused?: boolean; message?: string | null }>("settings")
    .findOne({ _id: "intake" });
  return { paused: !!doc?.paused, message: doc?.message ?? null };
}

export const DEFAULT_PAUSE_MESSAGE =
  "We are not accepting new print requests right now. Please check back soon.";
