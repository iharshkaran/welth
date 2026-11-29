import { CalendarPicker } from "@/components/CalendarPicker";
import { FormSheetModal } from "@/components/FormSheetModal";
import {
  useDeleteSavingsGoal,
  useSaveSavingsGoal,
} from "@/hooks/mutations/useSavingsGoalMutations";
import type { SavingsGoal } from "@/lib/services/savingsGoals";
import { COLORS } from "@/constants/theme";
import { addMonths, format, startOfDay } from "date-fns";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export function SavingsGoalModal({
  visible,
  goal,
  onClose,
  onSaved,
}: {
  visible: boolean;
  goal: SavingsGoal | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [savedAmount, setSavedAmount] = useState("0");
  const [deadline, setDeadline] = useState(addMonths(new Date(), 3));
  const [showCalendar, setShowCalendar] = useState(false);
  const [error, setError] = useState("");
  const { mutateAsync: saveGoal, isPending: saving } = useSaveSavingsGoal();
  const { mutateAsync: removeGoal, isPending: deleting } = useDeleteSavingsGoal();

  useEffect(() => {
    if (!visible) return;
    setName(goal?.name ?? "");
    setTargetAmount(goal ? String(goal.target_amount) : "");
    setSavedAmount(goal ? String(goal.saved_amount) : "0");
    setDeadline(goal ? new Date(`${goal.deadline}T00:00:00`) : addMonths(new Date(), 3));
    setShowCalendar(false);
    setError("");
  }, [visible, goal]);

  const handleSave = async () => {
    const target = Number(targetAmount.replace(/,/g, ""));
    const saved = Number(savedAmount.replace(/,/g, ""));
    if (!name.trim()) {
      setError("Give your goal a name.");
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setError("Enter a valid target amount.");
      return;
    }
    if (!Number.isFinite(saved) || saved < 0) {
      setError("Enter a valid amount saved so far.");
      return;
    }
    if (startOfDay(deadline) < startOfDay(new Date())) {
      setError("Choose a deadline today or later.");
      return;
    }

    try {
      await saveGoal({
        goalId: goal?.id,
        input: {
          name: name.trim(),
          target_amount: target,
          saved_amount: saved,
          deadline: format(deadline, "yyyy-MM-dd"),
        },
      });
      onSaved();
    } catch (saveError) {
      console.error("Error saving savings goal:", saveError);
      setError("Couldn't save this goal. Please try again.");
    }
  };

  const handleDelete = () => {
    if (!goal) return;
    Alert.alert("Delete savings goal?", `“${goal.name}” will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await removeGoal(goal.id);
            onSaved();
          } catch (deleteError) {
            console.error("Error deleting savings goal:", deleteError);
            setError("Couldn't delete this goal. Please try again.");
          }
        },
      },
    ]);
  };

  return (
    <FormSheetModal
      visible={visible}
      title={goal ? "Update savings goal" : "Create savings goal"}
      onClose={onClose}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: showCalendar ? 570 : 440 }}
      >
        <Text className="text-brand-bg text-xs font-medium mb-1.5">Goal name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. New laptop"
          placeholderTextColor={COLORS.placeholder}
          className="bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 mb-4 text-sm text-brand-bg"
        />

        <Text className="text-brand-bg text-xs font-medium mb-1.5">Target amount</Text>
        <TextInput
          value={targetAmount}
          onChangeText={setTargetAmount}
          placeholder="e.g. 20000"
          placeholderTextColor={COLORS.placeholder}
          keyboardType="numeric"
          className="bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 mb-4 text-sm text-brand-bg"
        />

        <Text className="text-brand-bg text-xs font-medium mb-1.5">Amount saved so far</Text>
        <TextInput
          value={savedAmount}
          onChangeText={setSavedAmount}
          placeholder="0"
          placeholderTextColor={COLORS.placeholder}
          keyboardType="numeric"
          className="bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 mb-4 text-sm text-brand-bg"
        />

        <Text className="text-brand-bg text-xs font-medium mb-1.5">Deadline</Text>
        <TouchableOpacity
          onPress={() => setShowCalendar((open) => !open)}
          className="bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 mb-3"
        >
          <Text className="text-brand-bg text-sm">{format(deadline, "d MMM yyyy")}</Text>
        </TouchableOpacity>

        {showCalendar && (
          <View className="bg-white rounded-xl border border-[#E8E6DF] p-2 mb-4">
            <CalendarPicker value={deadline} onChange={setDeadline} />
          </View>
        )}

        {error ? <Text className="text-brand-coral text-xs mb-3">{error}</Text> : null}

        <TouchableOpacity
          onPress={handleSave}
          disabled={saving || deleting}
          className="bg-brand-bg rounded-xl py-4 items-center mb-2"
          activeOpacity={0.85}
        >
          <Text className="text-white text-sm font-semibold">
            {saving ? "Saving…" : goal ? "Save goal" : "Create goal"}
          </Text>
        </TouchableOpacity>

        {goal ? (
          <TouchableOpacity
            onPress={handleDelete}
            disabled={saving || deleting}
            className="py-2 items-center"
          >
            <Text className="text-brand-coral text-sm font-medium">
              {deleting ? "Deleting…" : "Delete goal"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </FormSheetModal>
  );
}
