import { useUser } from "@clerk/expo";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSupabase } from "@/hooks/useSupabase";
import { queryKeys } from "@/lib/query/keys";
import {
  deleteSubscription,
  saveSubscription,
  type SubscriptionInput,
} from "@/lib/services/subscriptions";

export function useSaveSubscription() {
  const supabase = useSupabase();
  const { user } = useUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ subscriptionId, input }: { subscriptionId?: string; input: SubscriptionInput }) =>
      saveSubscription(supabase, user!.id, input, subscriptionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions(user?.id) }),
  });
}

export function useDeleteSubscription() {
  const supabase = useSupabase();
  const { user } = useUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (subscriptionId: string) => deleteSubscription(supabase, user!.id, subscriptionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions(user?.id) }),
  });
}
