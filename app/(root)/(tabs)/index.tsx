import { BudgetModal } from "@/components/BudgetModal";
import { CategoryBudgetModal } from "@/components/CategoryBudgetModal";
import { SavingsGoalModal } from "@/components/SavingsGoalModal";
import { TransactionRow } from "@/components/TransactionRow";
import { getCategoryConfig } from "@/constants/categories";
import { useAccountsQuery } from "@/hooks/queries/useAccountsQuery";
import { useBudgetQuery } from "@/hooks/queries/useBudgetQuery";
import { useCategoryBudgetsQuery } from "@/hooks/queries/useCategoryBudgetsQuery";
import { useSavingsGoalsQuery } from "@/hooks/queries/useSavingsGoalsQuery";
import { useSubscriptionsQuery } from "@/hooks/queries/useSubscriptionsQuery";
import { useTransactionsQuery } from "@/hooks/queries/useTransactionsQuery";
import type { CategoryBudget } from "@/lib/services/categoryBudgets";
import type { SavingsGoal } from "@/lib/services/savingsGoals";
import { Transaction } from "@/lib/services/transactions";
import { getMonthlyEquivalent } from "@/lib/services/subscriptions";
import { formatPrice } from "@/lib/utils";
import { useUserStore } from "@/store/userStore";
import { useUser } from "@clerk/expo";
import { Feather } from "@expo/vector-icons";
import { format, isSameMonth } from "date-fns";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { PieChart } from "react-native-gifted-charts";
import { SafeAreaView } from "react-native-safe-area-context";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

const QUICK_ACTIONS = [
  {
    icon: "camera",
    label: "AI Receipt Scan",
    action: "scan",
    color: "#1A85FF",
  },
  {
    icon: "mic",
    label: "Voice Entry",
    action: "voice",
    color: "#FF6B4A",
  },
  {
    icon: "plus",
    label: "Add Manually",
    action: "manual",
    color: "#3DDC84",
  },
] as const;

export default function HomeScreen() {
  const { user } = useUser();
  const router = useRouter();
  const currency = useUserStore((s) => s.currency);

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [categoryBudgetModalOpen, setCategoryBudgetModalOpen] = useState(false);
  const [editingCategoryBudget, setEditingCategoryBudget] =
    useState<CategoryBudget | null>(null);
  const [savingsGoalModalOpen, setSavingsGoalModalOpen] = useState(false);
  const [editingSavingsGoal, setEditingSavingsGoal] = useState<SavingsGoal | null>(null);

  const {
    data: accounts = [],
    isLoading: accountsLoading,
    isRefetching: accountsRefetching,
    refetch: refetchAccounts,
  } = useAccountsQuery();
  const {
    data: transactions = [],
    isLoading: transactionsLoading,
    isRefetching: transactionsRefetching,
    refetch: refetchTransactions,
  } = useTransactionsQuery();
  const { data: budget = null, refetch: refetchBudget } = useBudgetQuery();
  const {
    data: categoryBudgets = [],
    refetch: refetchCategoryBudgets,
  } = useCategoryBudgetsQuery();
  const {
    data: savingsGoals = [],
    isRefetching: savingsGoalsRefetching,
    refetch: refetchSavingsGoals,
  } = useSavingsGoalsQuery();
  const {
    data: subscriptions = [],
    isRefetching: subscriptionsRefetching,
    refetch: refetchSubscriptions,
  } = useSubscriptionsQuery();

  const loading = accountsLoading || transactionsLoading;
  const refreshing = accountsRefetching || transactionsRefetching || savingsGoalsRefetching || subscriptionsRefetching;

  const onRefresh = () => {
    refetchAccounts();
    refetchTransactions();
    refetchBudget();
    refetchCategoryBudgets();
    refetchSavingsGoals();
    refetchSubscriptions();
  };

  const totalBalance = useMemo(
    () => accounts.reduce((sum, account) => sum + account.balance, 0),
    [accounts]
  );

  const monthTransactions = useMemo(() => {
    const now = new Date();
    return transactions.filter((tx) => isSameMonth(new Date(tx.date), now));
  }, [transactions]);

  const monthIncome = useMemo(
    () =>
      monthTransactions
        .filter((tx) => tx.type === "INCOME")
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions]
  );
  const monthExpense = useMemo(
    () =>
      monthTransactions
        .filter((tx) => tx.type === "EXPENSE")
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions]
  );

  const recentTransactions = useMemo(
    () => transactions.slice(0, 5),
    [transactions]
  );

  const expenseBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    monthTransactions
      .filter((tx) => tx.type === "EXPENSE")
      .forEach((tx) => {
        map[tx.category] = (map[tx.category] ?? 0) + tx.amount;
      });

    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => ({
        category: category as Transaction["category"],
        amount,
        color: getCategoryConfig(category as Transaction["category"]).color,
      }));
  }, [monthTransactions]);

  const activeSubscriptions = useMemo(
    () => subscriptions.filter((item) => item.status === "active" || item.status === "trial"),
    [subscriptions]
  );
  const monthlySubscriptionSpend = useMemo(
    () => activeSubscriptions.reduce((sum, item) => sum + getMonthlyEquivalent(Number(item.amount), item.billing_cycle), 0),
    [activeSubscriptions]
  );
  const nextSubscription = activeSubscriptions
    .filter((item) => item.next_billing_date >= format(new Date(), "yyyy-MM-dd"))
    .sort((a, b) => a.next_billing_date.localeCompare(b.next_billing_date))[0];

  return (
    <SafeAreaView className="flex-1 bg-brand-bg" edges={["top"]}>
      <ScrollView
        className="flex-1 bg-brand-body"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Dark hero header */}
        <View className="bg-brand-bg rounded-b-[28px] px-5 pt-5 pb-[22px]">
          <View className="flex-row justify-between items-center mb-[22px]">
            <Image
              source={require("../../../assets/images/welth-light.png")}
              style={{ width: 80, height: "100%" }}
              contentFit="contain"
            />
            <View className="flex-row items-center gap-2.5">
              <View className="items-end">
                <Text className="text-brand-text-secondary text-xs">
                  {getGreeting()}
                </Text>
                <Text className="text-brand-text-primary text-base font-medium">
                  {user?.firstName ?? "there"}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push("/(root)/(tabs)/profile")}
                className="w-[38px] h-[38px] rounded-full bg-[#1A1D26] items-center justify-center overflow-hidden"
              >
                {user?.imageUrl && user.hasImage ? (
                  <Image
                    source={{ uri: user.imageUrl }}
                    style={{ width: 38, height: 38 }}
                    contentFit="cover"
                  />
                ) : (
                  <Feather name="user" size={18} color="#8A8D96" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View className="mb-[22px]">
            <Text className="text-brand-text-secondary text-xs mb-1.5">
              Total balance
            </Text>
            <Text className="text-brand-text-primary text-[38px] font-medium tracking-tight">
              {formatPrice(totalBalance, currency)}
            </Text>
            <View className="flex-row gap-3.5 mt-2.5">
              <View className="flex-row items-center gap-1.5">
                <Feather name="arrow-up-right" size={14} color="#3DDC84" />
                <Text className="text-brand-success text-[13px]">
                  {formatPrice(monthIncome, currency)}
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                <Feather name="arrow-down-right" size={14} color="#FF6B4A" />
                <Text className="text-brand-coral text-[13px]">
                  {formatPrice(monthExpense, currency)}
                </Text>
              </View>
            </View>
          </View>

          <View className="flex-row gap-2.5">
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.label}
                onPress={() =>
                  router.push({
                    pathname: "/(root)/(tabs)/add-transaction",
                    params: { action: action.action },
                  })
                }
                activeOpacity={0.75}
                className="flex-1 bg-brand-surface rounded-2xl border border-brand-surface-border py-4 items-center gap-2"
              >
                <View
                  className="w-9 h-9 rounded-full items-center justify-center"
                  style={{ backgroundColor: `${action.color}26` }}
                >
                  <Feather name={action.icon} size={17} color={action.color} />
                </View>
                <Text className="text-[#B8BAC2] text-[11px] font-medium text-center">
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Light body */}
        <View className="px-5 pt-[18px] pb-5">
          <TouchableOpacity
            onPress={() => router.push("/(root)/(tabs)/assistant")}
            className="bg-white rounded-[18px] border border-[#E8E6DF] p-3.5 flex-row items-center gap-2.5 mb-[18px]"
          >
            <View className="w-[26px] h-[26px] rounded-full bg-[#4A9EFF1A] items-center justify-center">
              <View className="w-[7px] h-[7px] rounded-full bg-brand-blue" />
            </View>
            <Text className="text-brand-text-muted text-[13px] flex-1">
              Ask AI anything about your money
            </Text>
            <Feather name="arrow-right" size={16} color="#4A9EFF" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/(root)/subscriptions")}
            activeOpacity={0.85}
            className="bg-white rounded-[18px] border border-[#E8E6DF] p-4 mb-[18px]"
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <View className="w-8 h-8 rounded-full bg-[#EEF5FF] items-center justify-center">
                  <Feather name="repeat" size={15} color="#4A9EFF" />
                </View>
                <View>
                  <Text className="text-[#1A1D26] text-sm font-medium">Subscriptions</Text>
                  <Text className="text-brand-text-muted text-[11px] mt-0.5">
                    {nextSubscription
                      ? `Next: ${nextSubscription.name} · ${format(new Date(`${nextSubscription.next_billing_date}T00:00:00`), "d MMM")}`
                      : "Track upcoming recurring costs"}
                  </Text>
                </View>
              </View>
              <View className="items-end flex-row gap-2">
                <View className="items-end">
                  <Text className="text-brand-bg text-sm font-semibold">{formatPrice(monthlySubscriptionSpend, currency)}</Text>
                  <Text className="text-brand-text-muted text-[10px]">per month</Text>
                </View>
                <Feather name="chevron-right" size={15} color="#9A9DA5" />
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setBudgetModalOpen(true)}
            activeOpacity={0.85}
            className="bg-white rounded-[18px] border border-[#E8E6DF] p-4 mb-[18px]"
          >
            <View className="flex-row items-center justify-between mb-2.5">
              <Text className="text-[#1A1D26] text-sm font-medium">
                Monthly budget
              </Text>
              <Feather name="edit-2" size={13} color="#8A8D96" />
            </View>

            {budget ? (
              <>
                <Text className="text-brand-text-secondary text-xs mb-2">
                  {formatPrice(monthExpense, currency)} of{" "}
                  {formatPrice(budget.amount, currency)} spent
                </Text>
                <View className="h-2 rounded-full bg-[#F0EEE7] overflow-hidden">
                  <View
                    className="h-2 rounded-full"
                    style={{
                      width: `${Math.min(
                        Math.round((monthExpense / budget.amount) * 100),
                        100
                      )}%`,
                      backgroundColor:
                        monthExpense >= budget.amount
                          ? "#FF6B4A"
                          : monthExpense >= budget.amount * 0.8
                          ? "#F7DC6F"
                          : "#3DDC84",
                    }}
                  />
                </View>
              </>
            ) : (
              <Text className="text-brand-text-secondary text-xs">
                Tap to set a monthly spending budget
              </Text>
            )}
          </TouchableOpacity>

          <View className="bg-white rounded-[18px] border border-[#E8E6DF] p-4 mb-[18px]">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-[#1A1D26] text-sm font-medium">Category budgets</Text>
              <TouchableOpacity
                onPress={() => {
                  setEditingCategoryBudget(null);
                  setCategoryBudgetModalOpen(true);
                }}
                className="flex-row items-center gap-1"
              >
                <Feather name="plus" size={14} color="#4A9EFF" />
                <Text className="text-brand-blue text-xs font-semibold">Add</Text>
              </TouchableOpacity>
            </View>
            {categoryBudgets.length === 0 ? (
              <Text className="text-brand-text-secondary text-xs">
                Set a monthly limit for categories like Food or Shopping.
              </Text>
            ) : (
              categoryBudgets.map((categoryBudget, index) => {
                const config = getCategoryConfig(categoryBudget.category);
                const spent = monthTransactions
                  .filter((tx) => tx.type === "EXPENSE" && tx.category === categoryBudget.category)
                  .reduce((sum, tx) => sum + tx.amount, 0);
                const progress = Math.min(spent / categoryBudget.amount, 1);
                const color = spent >= categoryBudget.amount
                  ? "#FF6B4A"
                  : spent >= categoryBudget.amount * 0.8
                    ? "#F7B731"
                    : config.color;

                return (
                  <TouchableOpacity
                    key={categoryBudget.id}
                    onPress={() => {
                      setEditingCategoryBudget(categoryBudget);
                      setCategoryBudgetModalOpen(true);
                    }}
                    activeOpacity={0.8}
                    className={index > 0 ? "border-t border-[#F0EEE7] pt-3 mt-3" : ""}
                  >
                    <View className="flex-row items-center justify-between mb-2">
                      <View className="flex-row items-center gap-2">
                        <Text>{config.icon}</Text>
                        <Text className="text-brand-bg text-xs font-medium">{config.label}</Text>
                      </View>
                      <Text className="text-brand-text-secondary text-[11px]">
                        {formatPrice(spent, currency)} / {formatPrice(categoryBudget.amount, currency)}
                      </Text>
                    </View>
                    <View className="h-2 rounded-full bg-[#F0EEE7] overflow-hidden">
                      <View
                        className="h-2 rounded-full"
                        style={{ width: `${progress * 100}%`, backgroundColor: color }}
                      />
                    </View>
                    <Text className="text-brand-text-muted text-[10px] mt-1">
                      {spent >= categoryBudget.amount
                        ? "Limit reached"
                        : `${Math.floor((spent / categoryBudget.amount) * 100)}% used`}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          <View className="bg-white rounded-[18px] border border-[#E8E6DF] p-4 mb-[18px]">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-[#1A1D26] text-sm font-medium">Savings goals</Text>
              <TouchableOpacity
                onPress={() => {
                  setEditingSavingsGoal(null);
                  setSavingsGoalModalOpen(true);
                }}
                className="flex-row items-center gap-1"
              >
                <Feather name="plus" size={14} color="#4A9EFF" />
                <Text className="text-brand-blue text-xs font-semibold">Add goal</Text>
              </TouchableOpacity>
            </View>

            {savingsGoals.length === 0 ? (
              <Text className="text-brand-text-secondary text-xs">
                Set a target and deadline, then update your saved amount as you go.
              </Text>
            ) : (
              savingsGoals.map((goal, index) => {
                const progress = Math.min(goal.saved_amount / goal.target_amount, 1);
                const complete = goal.saved_amount >= goal.target_amount;
                const deadline = new Date(`${goal.deadline}T00:00:00`);

                return (
                  <View
                    key={goal.id}
                    className={index > 0 ? "border-t border-[#F0EEE7] pt-3 mt-3" : ""}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        setEditingSavingsGoal(goal);
                        setSavingsGoalModalOpen(true);
                      }}
                      activeOpacity={0.8}
                    >
                      <View className="flex-row items-center justify-between mb-1">
                        <Text className="text-brand-bg text-sm font-semibold flex-1" numberOfLines={1}>
                          {goal.name}
                        </Text>
                        <Feather name="edit-2" size={13} color="#8A8D96" />
                      </View>
                      <Text className="text-brand-text-secondary text-[11px] mb-2">
                        {formatPrice(goal.saved_amount, currency)} saved of {formatPrice(goal.target_amount, currency)}
                      </Text>
                      <View className="h-2 rounded-full bg-[#F0EEE7] overflow-hidden">
                        <View
                          className="h-2 rounded-full"
                          style={{
                            width: `${progress * 100}%`,
                            backgroundColor: complete ? "#3DDC84" : "#4A9EFF",
                          }}
                        />
                      </View>
                      <View className="flex-row justify-between items-center mt-1.5">
                        <Text className="text-brand-text-muted text-[10px]">
                          {complete
                            ? "Goal reached 🎉"
                            : `${formatPrice(Math.max(goal.target_amount - goal.saved_amount, 0), currency)} to go`}
                        </Text>
                        <Text className="text-brand-text-muted text-[10px]">
                          Due {format(deadline, "d MMM yyyy")}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingSavingsGoal(goal);
                        setSavingsGoalModalOpen(true);
                      }}
                      className="self-start mt-2"
                    >
                      <Text className="text-brand-blue text-xs font-semibold">Update progress</Text>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>

          {expenseBreakdown.length > 0 && (
            <View className="bg-white rounded-[18px] border border-[#E8E6DF] p-4 mb-[18px]">
              <Text className="text-[#1A1D26] text-sm font-medium mb-3">
                Expense breakdown (this month)
              </Text>
              <View className="flex-row items-center">
                <PieChart
                  data={expenseBreakdown.map((c) => ({
                    value: c.amount,
                    color: c.color,
                  }))}
                  radius={60}
                  innerRadius={38}
                  innerCircleColor="#fff"
                />
                <View className="flex-1 ml-4 gap-1.5">
                  {expenseBreakdown.slice(0, 6).map((c) => (
                    <View
                      key={c.category}
                      className="flex-row items-center justify-between"
                    >
                      <View className="flex-row items-center gap-1.5">
                        <View
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        <Text className="text-brand-text-secondary text-[11px]">
                          {getCategoryConfig(c.category).label}
                        </Text>
                      </View>
                      <Text className="text-brand-bg text-[11px] font-medium">
                        {formatPrice(c.amount, currency)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-[#1A1D26] text-sm font-medium">
              Recent transactions
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/(root)/(tabs)/transactions")}
            >
              <Text className="text-brand-text-secondary text-xs">See all</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <View className="items-center py-6">
              <ActivityIndicator color="#4A9EFF" />
            </View>
          ) : recentTransactions.length === 0 ? (
            <View className="items-center py-6">
              <Feather name="inbox" size={28} color="#BDC3C7" />
              <Text className="text-brand-text-muted text-sm mt-3">
                No transactions yet
              </Text>
            </View>
          ) : (
            recentTransactions.map((tx) => (
              <TransactionRow key={tx.id} tx={tx} />
            ))
          )}
        </View>
      </ScrollView>

      {user && (
        <BudgetModal
          visible={budgetModalOpen}
          budget={budget}
          onClose={() => setBudgetModalOpen(false)}
          onSaved={() => setBudgetModalOpen(false)}
        />
      )}
      {user && (
        <CategoryBudgetModal
          visible={categoryBudgetModalOpen}
          budget={editingCategoryBudget}
          budgets={categoryBudgets}
          onClose={() => setCategoryBudgetModalOpen(false)}
          onSaved={() => setCategoryBudgetModalOpen(false)}
        />
      )}
      {user && (
        <SavingsGoalModal
          visible={savingsGoalModalOpen}
          goal={editingSavingsGoal}
          onClose={() => setSavingsGoalModalOpen(false)}
          onSaved={() => setSavingsGoalModalOpen(false)}
        />
      )}
    </SafeAreaView>
  );
}
