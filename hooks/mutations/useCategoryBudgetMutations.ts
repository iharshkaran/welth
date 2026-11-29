import { useSupabase } from "@/hooks/useSupabase";
import { queryKeys } from "@/lib/query/keys";
import { deleteCategoryBudget, upsertCategoryBudget } from "@/lib/services/categoryBudgets";
import type { CategoryKey } from "@/constants/categories";
import { useUser } from "@clerk/expo";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useUpsertCategoryBudget() {
  const supabase = useSupabase();
  const { user } = useUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ category, amount }: { category: CategoryKey; amount: number }) =>
      upsertCategoryBudget(supabase, user!.id, category, amount),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categoryBudgets(user?.id) }),
  });
}

export function useDeleteCategoryBudget() {
  const supabase = useSupabase();
  const { user } = useUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (category: CategoryKey) => deleteCategoryBudget(supabase, user!.id, category),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categoryBudgets(user?.id) }),
  });
}
