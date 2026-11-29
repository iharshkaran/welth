import type { TransactionFilters } from "@/lib/services/transactions";

export const queryKeys = {
  accounts: (userId?: string) => ["accounts", userId] as const,
  transactions: (userId?: string, filters: TransactionFilters = {}) =>
    ["transactions", userId, filters] as const,
  budget: (userId?: string) => ["budget", userId] as const,
  categoryBudgets: (userId?: string) => ["category-budgets", userId] as const,
  savingsGoals: (userId?: string) => ["savings-goals", userId] as const,
  subscriptions: (userId?: string) => ["subscriptions", userId] as const,
};
