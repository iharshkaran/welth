export type BillingCycle = "weekly" | "monthly" | "quarterly" | "yearly";
export type SubscriptionStatus = "active" | "trial" | "paused" | "cancelled";

export type Subscription = {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  billing_cycle: BillingCycle;
  next_billing_date: string;
  status: SubscriptionStatus;
  created_at: string;
  updated_at: string;
};

export type SubscriptionInput = Pick<
  Subscription,
  "name" | "amount" | "billing_cycle" | "next_billing_date" | "status"
>;
