import { useUser } from "@clerk/expo";
import { useQuery } from "@tanstack/react-query";
import { useSupabase } from "@/hooks/useSupabase";
import { queryKeys } from "@/lib/query/keys";
import { getSubscriptions } from "@/lib/services/subscriptions";

export function useSubscriptionsQuery() {
  const { user } = useUser();
  const supabase = useSupabase();

  return useQuery({
    queryKey: queryKeys.subscriptions(user?.id),
    queryFn: () => getSubscriptions(supabase, user!.id),
    enabled: !!user,
  });
}
