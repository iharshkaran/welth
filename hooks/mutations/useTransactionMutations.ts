import { useSupabase } from "@/hooks/useSupabase";
import { getCategoryConfig } from "@/constants/categories";
import { getCategoryBudgetThreshold } from "@/lib/services/categoryBudgets";
import { formatPrice } from "@/lib/utils";
import { useUserStore } from "@/store/userStore";
import { useUser } from "@clerk/expo";
import {
  createTransaction,
  deleteTransaction,
  NewTransaction,
  Transaction,
  TransactionType,
} from "@/lib/services/transactions";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert } from "react-native";

export function useCreateTransaction() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();
  const { user } = useUser();
  const currency = useUserStore((state) => state.currency);

  return useMutation({
    mutationFn: (payload: NewTransaction) => createTransaction(supabase, payload),
    onSuccess: async (result, payload) => {
      if (result.error) return;
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });

      if (payload.type !== "EXPENSE" || !user?.id) return;
      try {
        const alert = await getCategoryBudgetThreshold(
          supabase,
          user.id,
          payload.category,
          payload.date
        );
        if (!alert) return;

        const category = getCategoryConfig(payload.category);
        const reachedLimit = alert.threshold === 100;
        Alert.alert(
          reachedLimit ? `${category.label} budget reached` : `${category.label} budget alert`,
          reachedLimit
            ? `You've spent ${formatPrice(alert.spent, currency)} of your ${formatPrice(alert.amount, currency)} monthly limit.`
            : `You've used 80% of your ${formatPrice(alert.amount, currency)} monthly limit for ${category.label}.`
        );
      } catch (error) {
        console.error("Couldn't check category budget alert:", error);
      }
    },
  });
}

export function useDeleteTransaction() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (tx: Pick<Transaction, "id" | "account_id" | "amount" | "type">) =>
      deleteTransaction(supabase, tx.id, tx.account_id, tx.amount, tx.type as TransactionType),
    onSuccess: (result) => {
      if (result.error) return;
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
    },
  });
}
