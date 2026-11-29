import { useSupabase } from "@/hooks/useSupabase";
import { queryKeys } from "@/lib/query/keys";
import {
  deleteSavingsGoal,
  saveSavingsGoal,
  type SavingsGoalInput,
} from "@/lib/services/savingsGoals";
import { useUser } from "@clerk/expo";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSaveSavingsGoal() {
  const supabase = useSupabase();
  const { user } = useUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ goalId, input }: { goalId?: string; input: SavingsGoalInput }) =>
      saveSavingsGoal(supabase, user!.id, input, goalId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savingsGoals(user?.id) }),
  });
}

export function useDeleteSavingsGoal() {
  const supabase = useSupabase();
  const { user } = useUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (goalId: string) => deleteSavingsGoal(supabase, user!.id, goalId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savingsGoals(user?.id) }),
  });
}
