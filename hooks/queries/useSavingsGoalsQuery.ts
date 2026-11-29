import { useSupabase } from "@/hooks/useSupabase";
import { queryKeys } from "@/lib/query/keys";
import { getSavingsGoals } from "@/lib/services/savingsGoals";
import { useUser } from "@clerk/expo";
import { useQuery } from "@tanstack/react-query";

export function useSavingsGoalsQuery() {
  const { user } = useUser();
  const supabase = useSupabase();

  return useQuery({
    queryKey: queryKeys.savingsGoals(user?.id),
    queryFn: () => getSavingsGoals(supabase, user!.id),
    enabled: !!user,
  });
}
