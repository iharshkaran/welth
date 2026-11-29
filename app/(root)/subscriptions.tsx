import { useDeleteSubscription, useSaveSubscription } from "@/hooks/mutations/useSubscriptionMutations";
import { useSubscriptionsQuery } from "@/hooks/queries/useSubscriptionsQuery";
import { getMonthlyEquivalent, type BillingCycle, type Subscription, type SubscriptionInput, type SubscriptionStatus } from "@/lib/services/subscriptions";
import { formatPrice } from "@/lib/utils";
import { useUserStore } from "@/store/userStore";
import { SubscriptionBrandIcon } from "@/components/SubscriptionBrandIcon";
import { CalendarPicker } from "@/components/CalendarPicker";
import { useCreateTransaction } from "@/hooks/mutations/useTransactionMutations";
import { useAccountsQuery } from "@/hooks/queries/useAccountsQuery";
import { Feather } from "@expo/vector-icons";
import { addMonths, addWeeks, addYears, differenceInCalendarDays, format, isValid, parseISO } from "date-fns";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const CYCLES: { value: BillingCycle; label: string }[] = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
];
const STATUSES: { value: SubscriptionStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "trial", label: "Trial" },
  { value: "paused", label: "Paused" },
  { value: "cancelled", label: "Cancelled" },
];

function renewalLabel(date: string) {
  const days = differenceInCalendarDays(parseISO(date), new Date());
  if (days < 0) return `Overdue by ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"}`;
  if (days === 0) return "Renews today";
  if (days === 1) return "Renews tomorrow";
  return `Renews in ${days} days`;
}

function Field({ label, value, onChangeText, placeholder, keyboardType = "default" }: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: "default" | "decimal-pad";
}) {
  return (
    <View className="mb-4">
      <Text className="text-brand-text-secondary text-xs mb-1.5">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9A9DA5"
        keyboardType={keyboardType}
        className="bg-white border border-[#E8E6DF] rounded-xl px-3.5 py-3 text-brand-bg text-sm"
      />
    </View>
  );
}

export default function SubscriptionsScreen() {
  const router = useRouter();
  const currency = useUserStore((state) => state.currency);
  const { data: subscriptions = [], isLoading, isError, refetch } = useSubscriptionsQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const saveSubscription = useSaveSubscription();
  const deleteSubscription = useDeleteSubscription();
  const { mutateAsync: createTransaction, isPending: recordingPayment } = useCreateTransaction();
  const [modalOpen, setModalOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [payingSubscription, setPayingSubscription] = useState<Subscription | null>(null);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [nextDate, setNextDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [status, setStatus] = useState<SubscriptionStatus>("active");

  const activeSubscriptions = useMemo(
    () => subscriptions.filter((item) => item.status === "active" || item.status === "trial"),
    [subscriptions]
  );
  const monthlyTotal = useMemo(
    () => activeSubscriptions.reduce((sum, item) => sum + getMonthlyEquivalent(Number(item.amount), item.billing_cycle), 0),
    [activeSubscriptions]
  );
  const annualTotal = monthlyTotal * 12;
  const nextRenewal = activeSubscriptions
    .filter((item) => item.next_billing_date >= format(new Date(), "yyyy-MM-dd"))
    .sort((a, b) => a.next_billing_date.localeCompare(b.next_billing_date))[0];
  const needsAttention = activeSubscriptions
    .map((item) => ({ item, days: differenceInCalendarDays(parseISO(item.next_billing_date), new Date()) }))
    .filter(({ days }) => days <= 7)
    .sort((a, b) => a.days - b.days);

  const openNew = () => {
    setEditing(null);
    setName("");
    setAmount("");
    setCycle("monthly");
    setNextDate(format(new Date(), "yyyy-MM-dd"));
    setStatus("active");
    setCalendarOpen(false);
    setModalOpen(true);
  };

  const openEdit = (item: Subscription) => {
    setEditing(item);
    setName(item.name);
    setAmount(String(item.amount));
    setCycle(item.billing_cycle);
    setNextDate(item.next_billing_date);
    setStatus(item.status);
    setCalendarOpen(false);
    setModalOpen(true);
  };

  const handleSave = async () => {
    const parsedAmount = Number(amount);
    const parsedDate = parseISO(nextDate);
    if (!name.trim()) return Alert.alert("Name required", "Enter the service or subscription name.");
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return Alert.alert("Check the amount", "Enter a price greater than zero.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || !isValid(parsedDate) || format(parsedDate, "yyyy-MM-dd") !== nextDate) {
      return Alert.alert("Check the renewal date", "Enter a valid date in YYYY-MM-DD format.");
    }

    const input: SubscriptionInput = {
      name: name.trim(),
      amount: parsedAmount,
      billing_cycle: cycle,
      next_billing_date: nextDate,
      status,
    };
    try {
      await saveSubscription.mutateAsync({ subscriptionId: editing?.id, input });
      setModalOpen(false);
    } catch (error) {
      console.error("Couldn't save subscription:", error);
      Alert.alert("Couldn't save", "Please try again. Check that the subscriptions database migration has been applied.");
    }
  };

  const handleDelete = (item: Subscription) => {
    Alert.alert("Delete subscription?", `Remove ${item.name} from your list?`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteSubscription.mutate(item.id, {
          onError: (error) => {
            console.error("Couldn't delete subscription:", error);
            Alert.alert("Couldn't delete", "Please try again.");
          },
          onSuccess: () => setModalOpen(false),
        }),
      },
    ]);
  };

  const advanceRenewal = (date: string, billingCycle: BillingCycle) => {
    const today = new Date();
    let nextDate = parseISO(date);
    const advance = () => {
      if (billingCycle === "weekly") nextDate = addWeeks(nextDate, 1);
      else if (billingCycle === "quarterly") nextDate = addMonths(nextDate, 3);
      else if (billingCycle === "yearly") nextDate = addYears(nextDate, 1);
      else nextDate = addMonths(nextDate, 1);
    };
    while (nextDate <= today) advance();
    return format(nextDate, "yyyy-MM-dd");
  };

  const recordPayment = async (item: Subscription, accountId: string) => {
    try {
      const result = await createTransaction({
        user_id: item.user_id,
        account_id: accountId,
        type: "EXPENSE",
        amount: Number(item.amount),
        category: "subscriptions",
        description: `${item.name} subscription payment`,
        date: new Date().toISOString(),
        input_method: "MANUAL",
      });
      if (result.error) throw result.error;
      await saveSubscription.mutateAsync({
        subscriptionId: item.id,
        input: {
          name: item.name,
          amount: Number(item.amount),
          billing_cycle: item.billing_cycle,
          next_billing_date: advanceRenewal(item.next_billing_date, item.billing_cycle),
          status: item.status,
        },
      });
      setPayingSubscription(null);
      Alert.alert("Payment recorded", `${formatPrice(Number(item.amount), currency)} was added to expenses and the next renewal date was updated.`);
    } catch (error) {
      console.error("Couldn't record subscription payment:", error);
      Alert.alert("Payment entry incomplete", "Check your transactions and subscription date. If the expense was saved, avoid recording it again.");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-brand-body" edges={["top"]}>
      <View className="px-5 pt-3 pb-4 flex-row items-center justify-between">
        <TouchableOpacity onPress={() => router.back()} className="w-10 h-10 rounded-full bg-white items-center justify-center border border-[#E8E6DF]">
          <Feather name="arrow-left" size={18} color="#1A1D26" />
        </TouchableOpacity>
        <Text className="text-brand-bg text-lg font-semibold">Subscriptions</Text>
        <TouchableOpacity onPress={openNew} className="w-10 h-10 rounded-full bg-brand-blue items-center justify-center">
          <Feather name="plus" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View className="bg-brand-bg rounded-[22px] p-5 mb-4">
          <View className="flex-row items-center gap-2 mb-2">
            <Feather name="repeat" size={15} color="#4A9EFF" />
            <Text className="text-brand-text-secondary text-xs">Active monthly commitment</Text>
          </View>
          <View className="flex-row items-baseline flex-wrap">
            <Text className="text-white text-[30px] font-semibold">{formatPrice(monthlyTotal, currency)}</Text>
            <Text className="text-brand-text-secondary text-sm font-normal"> / month</Text>
          </View>
          <View className="flex-row justify-between mt-3 pt-3 border-t border-white/10">
            <View>
              <Text className="text-brand-text-muted text-[11px] mb-1">Annual estimate</Text>
              <Text className="text-white text-sm font-medium">{formatPrice(annualTotal, currency)}</Text>
            </View>
            <View className="items-end">
              <Text className="text-brand-text-muted text-[11px] mb-1">Next renewal</Text>
              <Text className="text-white text-sm font-medium">
                {nextRenewal ? format(parseISO(nextRenewal.next_billing_date), "d MMM") : "None scheduled"}
              </Text>
            </View>
          </View>
          <Text className="text-brand-text-muted text-[10px] mt-2">Expected charges only · balances stay unchanged</Text>
        </View>

        {needsAttention.length > 0 && (
          <View className="bg-[#FFF4E8] border border-[#F3D9B9] rounded-[16px] p-3.5 mb-4">
            <View className="flex-row items-center gap-2 mb-1.5">
              <Feather name="bell" size={15} color="#B76B19" />
              <Text className="text-[#7B4C17] text-xs font-semibold">Renewal reminders</Text>
            </View>
            {needsAttention.slice(0, 3).map(({ item, days }) => (
              <Text key={item.id} className="text-[#7B4C17] text-[11px] leading-[17px]">
                {item.name}: {days < 0 ? `overdue by ${Math.abs(days)} day${days === -1 ? "" : "s"}` : days === 0 ? "renews today" : `renews in ${days} day${days === 1 ? "" : "s"}`}
              </Text>
            ))}
            {needsAttention.length > 3 && <Text className="text-[#7B4C17] text-[10px] mt-1">and {needsAttention.length - 3} more upcoming</Text>}
          </View>
        )}

        <View className="flex-row items-center justify-between mb-3 mt-2">
          <Text className="text-brand-bg text-base font-semibold">Your services</Text>
          <Text className="text-brand-text-muted text-xs">{subscriptions.length} tracked</Text>
        </View>

        {isLoading ? (
          <View className="py-12 items-center"><ActivityIndicator color="#4A9EFF" /></View>
        ) : isError ? (
          <View className="bg-white rounded-[18px] p-5 items-center">
            <Text className="text-brand-text-secondary text-sm text-center mb-3">Couldn’t load subscriptions.</Text>
            <TouchableOpacity onPress={() => refetch()}><Text className="text-brand-blue text-sm font-semibold">Try again</Text></TouchableOpacity>
          </View>
        ) : subscriptions.length === 0 ? (
          <View className="bg-white rounded-[18px] border border-[#E8E6DF] p-6 items-center">
            <View className="w-12 h-12 rounded-full bg-[#EEF5FF] items-center justify-center mb-3"><Feather name="repeat" size={20} color="#4A9EFF" /></View>
            <Text className="text-brand-bg text-sm font-semibold mb-1">Keep recurring costs in view</Text>
            <Text className="text-brand-text-secondary text-xs text-center mb-4">Add a subscription to see its monthly cost and next renewal.</Text>
            <TouchableOpacity onPress={openNew} className="bg-brand-blue px-4 py-2.5 rounded-xl"><Text className="text-white text-xs font-semibold">Add subscription</Text></TouchableOpacity>
          </View>
        ) : subscriptions.map((item) => {
          const isCurrent = item.status === "active" || item.status === "trial";
          const monthly = getMonthlyEquivalent(Number(item.amount), item.billing_cycle);
          return (
            <View key={item.id} className="bg-white rounded-[18px] border border-[#E8E6DF] p-4 mb-2.5">
              <TouchableOpacity onPress={() => openEdit(item)} activeOpacity={0.8}>
              <View className="flex-row items-center">
              <SubscriptionBrandIcon name={item.name} />
                <View className="flex-1 mr-2">
                  <Text className="text-brand-bg text-sm font-semibold" numberOfLines={1}>{item.name}</Text>
                  <Text className="text-brand-text-muted text-[11px] mt-1 capitalize">{item.status} · {item.billing_cycle}</Text>
                </View>
                <View className="items-end">
                  <Text className="text-brand-bg text-sm font-semibold">{formatPrice(Number(item.amount), currency)}</Text>
                  <Text className="text-brand-text-muted text-[10px] mt-1">{item.billing_cycle === "monthly" ? "per month" : `${formatPrice(monthly, currency)} / mo eq.`}</Text>
                </View>
              </View>
              <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-[#F0EEE7]">
                <Text className={`text-[11px] ${isCurrent && differenceInCalendarDays(parseISO(item.next_billing_date), new Date()) <= 7 ? "text-[#B76B19]" : isCurrent ? "text-brand-blue" : "text-brand-text-muted"}`}>
                  {isCurrent ? renewalLabel(item.next_billing_date) : `Next date · ${format(parseISO(item.next_billing_date), "d MMM yyyy")}`}
                </Text>
                <View className="flex-row items-center gap-1"><Text className="text-brand-text-muted text-[10px]">Edit</Text><Feather name="chevron-right" size={13} color="#9A9DA5" /></View>
              </View>
              </TouchableOpacity>
              {isCurrent && (
                <TouchableOpacity
                  onPress={() => accounts.length === 0
                    ? Alert.alert("Account needed", "Add an account before recording a subscription payment.")
                    : setPayingSubscription(item)}
                  className="mt-3 bg-[#EEF5FF] rounded-xl py-2.5 items-center"
                >
                  <Text className="text-brand-blue text-xs font-semibold">Record payment</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
        {activeSubscriptions.length > 0 && (
          <View className="bg-[#EEF5FF] rounded-[16px] p-4 mt-2 flex-row items-start gap-2.5">
            <Feather name="info" size={15} color="#347ED1" />
            <Text className="flex-1 text-[#42627F] text-[11px] leading-[17px]">Your subscriptions add up to about {formatPrice(annualTotal, currency)} per year. Review paused or unused services to spot costs you may want to change.</Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={!!payingSubscription} animationType="slide" transparent onRequestClose={() => setPayingSubscription(null)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="bg-brand-body rounded-t-[26px] p-5 pb-9">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-brand-bg text-lg font-semibold">Record payment</Text>
              <TouchableOpacity onPress={() => setPayingSubscription(null)} className="w-8 h-8 rounded-full bg-white items-center justify-center"><Feather name="x" size={17} color="#5C5F68" /></TouchableOpacity>
            </View>
            <Text className="text-brand-text-secondary text-xs mb-4">{payingSubscription?.name} · {formatPrice(Number(payingSubscription?.amount ?? 0), currency)} will be added as an expense. Choose the account charged.</Text>
            {accounts.map((account) => (
              <TouchableOpacity key={account.id} disabled={recordingPayment} onPress={() => payingSubscription && recordPayment(payingSubscription, account.id)} className="flex-row items-center justify-between bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 mb-2">
                <View className="flex-row items-center gap-3"><Feather name={account.type === "CASH" ? "dollar-sign" : account.type === "CREDIT_CARD" ? "credit-card" : "briefcase"} size={16} color="#4A9EFF" /><Text className="text-brand-bg text-sm font-medium">{account.name}</Text></View>
                <Text className="text-brand-text-secondary text-xs">{formatPrice(account.balance, currency)}</Text>
              </TouchableOpacity>
            ))}
            {recordingPayment && <ActivityIndicator className="mt-2" color="#4A9EFF" />}
          </View>
        </View>
      </Modal>

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/40">
          <View className="bg-brand-body rounded-t-[26px] max-h-[90%]">
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 34 }}>
              <View className="flex-row items-center justify-between mb-5">
                <Text className="text-brand-bg text-lg font-semibold">{editing ? "Edit subscription" : "Add subscription"}</Text>
                <TouchableOpacity onPress={() => setModalOpen(false)} className="w-8 h-8 rounded-full bg-white items-center justify-center"><Feather name="x" size={17} color="#5C5F68" /></TouchableOpacity>
              </View>
              <Field label="Service name" value={name} onChangeText={setName} placeholder="e.g. Netflix" />
              <Field label="Price" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" />
              <Text className="text-brand-text-secondary text-xs mb-2">Billing cycle</Text>
              <View className="flex-row flex-wrap gap-2 mb-4">
                {CYCLES.map((item) => <TouchableOpacity key={item.value} onPress={() => setCycle(item.value)} className={`px-3 py-2 rounded-full border ${cycle === item.value ? "bg-brand-blue border-brand-blue" : "bg-white border-[#E8E6DF]"}`}><Text className={`text-xs ${cycle === item.value ? "text-white font-semibold" : "text-brand-text-secondary"}`}>{item.label}</Text></TouchableOpacity>)}
              </View>
              <Text className="text-brand-text-secondary text-xs mb-1.5">Next renewal date</Text>
              <TouchableOpacity
                onPress={() => setCalendarOpen((open) => !open)}
                className="flex-row items-center justify-between bg-white border border-[#E8E6DF] rounded-xl px-3.5 py-3 mb-3"
                accessibilityRole="button"
                accessibilityLabel={`Choose renewal date, currently ${format(parseISO(nextDate), "d MMMM yyyy")}`}
              >
                <Text className="text-brand-bg text-sm">{format(parseISO(nextDate), "d MMM yyyy")}</Text>
                <Feather name={calendarOpen ? "chevron-up" : "calendar"} size={17} color="#5C5F68" />
              </TouchableOpacity>
              {calendarOpen && (
                <View className="bg-white border border-[#E8E6DF] rounded-xl p-2 mb-4">
                  <CalendarPicker
                    value={parseISO(nextDate)}
                    onChange={(selectedDate) => {
                      setNextDate(format(selectedDate, "yyyy-MM-dd"));
                      setCalendarOpen(false);
                    }}
                  />
                </View>
              )}
              <Text className="text-brand-text-secondary text-xs mb-2">Status</Text>
              <View className="flex-row flex-wrap gap-2 mb-5">
                {STATUSES.map((item) => <TouchableOpacity key={item.value} onPress={() => setStatus(item.value)} className={`px-3 py-2 rounded-full border ${status === item.value ? "bg-brand-bg border-brand-bg" : "bg-white border-[#E8E6DF]"}`}><Text className={`text-xs capitalize ${status === item.value ? "text-white font-semibold" : "text-brand-text-secondary"}`}>{item.label}</Text></TouchableOpacity>)}
              </View>
              <TouchableOpacity disabled={saveSubscription.isPending} onPress={handleSave} className="bg-brand-blue rounded-xl py-3.5 items-center">
                {saveSubscription.isPending ? <ActivityIndicator color="#FFFFFF" /> : <Text className="text-white text-sm font-semibold">{editing ? "Save changes" : "Add subscription"}</Text>}
              </TouchableOpacity>
              {editing && <TouchableOpacity disabled={deleteSubscription.isPending} onPress={() => handleDelete(editing)} className="mt-3 rounded-xl py-3 items-center"><Text className="text-brand-coral text-sm font-semibold">Delete subscription</Text></TouchableOpacity>}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
