import { FormSheetModal } from "@/components/FormSheetModal";
import { EXPENSE_CATEGORIES, getCategoryConfig, type CategoryKey } from "@/constants/categories";
import {
  useDeleteCategoryBudget,
  useUpsertCategoryBudget,
} from "@/hooks/mutations/useCategoryBudgetMutations";
import type { CategoryBudget } from "@/lib/services/categoryBudgets";
import { COLORS } from "@/constants/theme";
import { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";

export function CategoryBudgetModal({
  visible,
  budget,
  budgets,
  onClose,
  onSaved,
}: {
  visible: boolean;
  budget: CategoryBudget | null;
  budgets: CategoryBudget[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [category, setCategory] = useState<CategoryKey>(budget?.category ?? EXPENSE_CATEGORIES[0].key);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const { mutateAsync: saveBudget, isPending: saving } = useUpsertCategoryBudget();
  const { mutateAsync: removeBudget, isPending: deleting } = useDeleteCategoryBudget();
  const selectedBudget = useMemo(
    () => budgets.find((item) => item.category === category) ?? null,
    [budgets, category]
  );

  useEffect(() => {
    if (!visible) return;
    const initialCategory = budget?.category ?? EXPENSE_CATEGORIES[0].key;
    setCategory(initialCategory);
    const existing = budgets.find((item) => item.category === initialCategory);
    setAmount(existing ? String(existing.amount) : "");
    setError("");
  }, [visible, budget, budgets]);

  const selectCategory = (key: CategoryKey) => {
    setCategory(key);
    const existing = budgets.find((item) => item.category === key);
    setAmount(existing ? String(existing.amount) : "");
    setError("");
  };

  const handleSave = async () => {
    const parsedAmount = Number(amount.replace(/,/g, ""));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid monthly limit.");
      return;
    }

    try {
      await saveBudget({ category, amount: parsedAmount });
      onSaved();
    } catch (err) {
      console.error("Error saving category budget:", err);
      setError("Couldn't save this budget. Please try again.");
    }
  };

  const handleDelete = () => {
    if (!selectedBudget) return;
    Alert.alert("Remove category budget?", `Your ${getCategoryConfig(category).label} limit will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await removeBudget(category);
            onSaved();
          } catch (err) {
            console.error("Error deleting category budget:", err);
            setError("Couldn't remove this budget. Please try again.");
          }
        },
      },
    ]);
  };

  return (
    <FormSheetModal
      visible={visible}
      title={selectedBudget ? "Edit category budget" : "Set category budget"}
      onClose={onClose}
    >
      <Text className="text-brand-bg text-xs font-medium mb-2">Expense category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
        <View className="flex-row gap-2">
          {EXPENSE_CATEGORIES.map((item) => {
            const isSelected = item.key === category;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => selectCategory(item.key)}
                className={`rounded-full border px-3 py-2 ${isSelected ? "bg-brand-bg border-brand-bg" : "bg-white border-[#E8E6DF]"}`}
              >
                <Text className={`text-xs ${isSelected ? "text-white font-semibold" : "text-brand-text-secondary"}`}>
                  {item.icon} {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <Text className="text-brand-bg text-xs font-medium mb-1.5">Monthly limit</Text>
      <TextInput
        value={amount}
        onChangeText={(value) => {
          setAmount(value);
          setError("");
        }}
        placeholder="e.g. 5000"
        placeholderTextColor={COLORS.placeholder}
        keyboardType="numeric"
        className="bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 mb-3 text-sm text-brand-bg"
      />

      {error ? <Text className="text-brand-coral text-xs mb-3">{error}</Text> : null}

      <TouchableOpacity
        onPress={handleSave}
        disabled={saving || deleting}
        className="bg-brand-bg rounded-xl py-4 items-center mb-2"
        activeOpacity={0.85}
      >
        <Text className="text-white text-sm font-semibold">
          {saving ? "Saving…" : selectedBudget ? "Update budget" : "Save budget"}
        </Text>
      </TouchableOpacity>

      {selectedBudget ? (
        <TouchableOpacity onPress={handleDelete} disabled={saving || deleting} className="py-2 items-center">
          <Text className="text-brand-coral text-sm font-medium">{deleting ? "Removing…" : "Remove budget"}</Text>
        </TouchableOpacity>
      ) : null}
    </FormSheetModal>
  );
}
