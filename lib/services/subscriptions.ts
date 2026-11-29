import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subscription, SubscriptionInput } from "@/types/subscription";

export type { BillingCycle, Subscription, SubscriptionInput, SubscriptionStatus } from "@/types/subscription";

export async function getSubscriptions(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("user_id", userId)
    .order("next_billing_date", { ascending: true });

  if (error) throw error;
  return (data ?? []) as Subscription[];
}

export async function saveSubscription(
  supabase: SupabaseClient,
  userId: string,
  input: SubscriptionInput,
  subscriptionId?: string
) {
  if (subscriptionId) {
    const { data, error } = await supabase
      .from("subscriptions")
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq("id", subscriptionId)
      .eq("user_id", userId)
      .select()
      .single();
    if (error) throw error;
    return data as Subscription;
  }

  const { data, error } = await supabase
    .from("subscriptions")
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data as Subscription;
}

export async function deleteSubscription(
  supabase: SupabaseClient,
  userId: string,
  subscriptionId: string
) {
  const { error } = await supabase
    .from("subscriptions")
    .delete()
    .eq("id", subscriptionId)
    .eq("user_id", userId);
  if (error) throw error;
}

export function getMonthlyEquivalent(amount: number, cycle: Subscription["billing_cycle"]) {
  switch (cycle) {
    case "weekly": return amount * 52 / 12;
    case "quarterly": return amount / 3;
    case "yearly": return amount / 12;
    default: return amount;
  }
}
