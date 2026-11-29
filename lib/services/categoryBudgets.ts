import type { SupabaseClient } from "@supabase/supabase-js";

import type { CategoryKey } from "@/constants/categories";
import type { CategoryBudget } from "@/types/categoryBudget";

export type { CategoryBudget } from "@/types/categoryBudget";

export async function getCategoryBudgets(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("category_budgets")
    .select("*")
    .eq("user_id", userId)
    .order("category", { ascending: true });

  if (error) throw error;
  return (data ?? []) as CategoryBudget[];
}

export async function upsertCategoryBudget(
  supabase: SupabaseClient,
  userId: string,
  category: CategoryKey,
  amount: number
) {
  const { data, error } = await supabase
    .from("category_budgets")
    .upsert({ user_id: userId, category, amount }, { onConflict: "user_id,category" })
    .select()
    .single();

  if (error) throw error;
  return data as CategoryBudget;
}

export async function deleteCategoryBudget(
  supabase: SupabaseClient,
  userId: string,
  category: CategoryKey
) {
  const { error } = await supabase
    .from("category_budgets")
    .delete()
    .eq("user_id", userId)
    .eq("category", category);

  if (error) throw error;
}

export async function getCategoryBudgetThreshold(
  supabase: SupabaseClient,
  userId: string,
  category: CategoryKey,
  transactionDate: string
) {
  const date = new Date(transactionDate);
  const now = new Date();
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== now.getFullYear() ||
    date.getMonth() !== now.getMonth()
  ) {
    return null;
  }

  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  const monthStart = new Date(date.getFullYear(), date.getMonth(), 1).toISOString();
  const nextMonthStart = new Date(date.getFullYear(), date.getMonth() + 1, 1).toISOString();

  const { data: budget, error: budgetError } = await supabase
    .from("category_budgets")
    .select("id, amount, alerted_month, alerted_threshold")
    .eq("user_id", userId)
    .eq("category", category)
    .maybeSingle();

  if (budgetError) throw budgetError;
  if (!budget || budget.amount <= 0) return null;

  const { data: transactions, error: transactionsError } = await supabase
    .from("transactions")
    .select("amount")
    .eq("user_id", userId)
    .eq("category", category)
    .eq("type", "EXPENSE")
    .gte("date", monthStart)
    .lt("date", nextMonthStart);

  if (transactionsError) throw transactionsError;

  const spent = (transactions ?? []).reduce((sum, transaction) => sum + Number(transaction.amount), 0);
  const percent = (spent / Number(budget.amount)) * 100;
  const previousThreshold = budget.alerted_month === month ? Number(budget.alerted_threshold ?? 0) : 0;
  const threshold = percent >= 100 && previousThreshold < 100
    ? 100
    : percent >= 80 && previousThreshold < 80
      ? 80
      : null;

  if (!threshold) return null;

  const { error: updateError } = await supabase
    .from("category_budgets")
    .update({ alerted_month: month, alerted_threshold: threshold, updated_at: new Date().toISOString() })
    .eq("id", budget.id);

  if (updateError) throw updateError;
  return { amount: Number(budget.amount), spent, threshold };
}
