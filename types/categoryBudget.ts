import type { CategoryKey } from "@/constants/categories";

export type CategoryBudget = {
  id: string;
  user_id: string;
  category: CategoryKey;
  amount: number;
  alerted_month: string | null;
  alerted_threshold: number | null;
  created_at: string;
  updated_at: string;
};
