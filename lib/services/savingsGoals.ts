import type { SupabaseClient } from "@supabase/supabase-js";

import type { SavingsGoal } from "@/types/savingsGoal";

export type { SavingsGoal } from "@/types/savingsGoal";

export type SavingsGoalInput = Pick<
  SavingsGoal,
  "name" | "target_amount" | "saved_amount" | "deadline"
>;

export async function getSavingsGoals(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("savings_goals")
    .select("*")
    .eq("user_id", userId)
    .order("deadline", { ascending: true });

  if (error) throw error;
  return (data ?? []) as SavingsGoal[];
}

export async function saveSavingsGoal(
  supabase: SupabaseClient,
  userId: string,
  input: SavingsGoalInput,
  goalId?: string
) {
  if (goalId) {
    const { data, error } = await supabase
      .from("savings_goals")
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq("id", goalId)
      .eq("user_id", userId)
      .select()
      .single();
    if (error) throw error;
    return data as SavingsGoal;
  }

  const { data, error } = await supabase
    .from("savings_goals")
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as SavingsGoal;
}

export async function deleteSavingsGoal(
  supabase: SupabaseClient,
  userId: string,
  goalId: string
) {
  const { error } = await supabase
    .from("savings_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId);

  if (error) throw error;
}
