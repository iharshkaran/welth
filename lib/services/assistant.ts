import { getCategoryConfig } from "@/constants/categories";
import type { Budget } from "@/lib/services/budgets";
import type { CategoryBudget } from "@/lib/services/categoryBudgets";
import type { SavingsGoal } from "@/lib/services/savingsGoals";
import type { Transaction } from "@/lib/services/transactions";
import { formatPrice } from "@/lib/utils";
import { format, isSameMonth, subDays } from "date-fns";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent";

function buildContext(
  transactions: Transaction[],
  budget: Budget | null,
  categoryBudgets: CategoryBudget[],
  savingsGoals: SavingsGoal[],
  currency: string
) {
  const now = new Date();
  const cutoff = subDays(now, 30);
  const recent = transactions.filter((tx) => new Date(tx.date) >= cutoff);
  const thisMonthExpense = transactions
    .filter((tx) => tx.type === "EXPENSE" && isSameMonth(new Date(tx.date), now))
    .reduce((sum, tx) => sum + tx.amount, 0);

  const spentByCategory: Record<string, number> = {};
  let income = 0;
  let expense = 0;

  recent.forEach((tx) => {
    if (tx.type === "EXPENSE") {
      expense += tx.amount;
      spentByCategory[tx.category] = (spentByCategory[tx.category] ?? 0) + tx.amount;
    } else {
      income += tx.amount;
    }
  });

  const categoryLines = Object.entries(spentByCategory)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([category, amount]) =>
        `- ${getCategoryConfig(category as any).label}: ${formatPrice(amount, currency)}`
    )
    .join("\n");

  const budgetLine = budget
    ? `${formatPrice(thisMonthExpense, currency)} spent of ${formatPrice(
        budget.amount,
        currency
      )} monthly budget`
    : "No monthly budget set.";

  const categoryBudgetLines = categoryBudgets
    .map((categoryBudget) => {
      const spent = transactions
        .filter(
          (tx) =>
            tx.type === "EXPENSE" &&
            tx.category === categoryBudget.category &&
            isSameMonth(new Date(tx.date), now)
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      const percent = Math.round((spent / categoryBudget.amount) * 100);
      const remaining = Math.max(categoryBudget.amount - spent, 0);
      const label = getCategoryConfig(categoryBudget.category).label;
      return `- ${label}: ${formatPrice(spent, currency)} spent of ${formatPrice(
        categoryBudget.amount,
        currency
      )} (${percent}% used, ${formatPrice(remaining, currency)} remaining)`;
    })
    .join("\n");

  const savingsGoalLines = savingsGoals
    .map((goal) => {
      const percent = Math.min(Math.round((goal.saved_amount / goal.target_amount) * 100), 100);
      const remaining = Math.max(goal.target_amount - goal.saved_amount, 0);
      return `- ${goal.name}: ${formatPrice(goal.saved_amount, currency)} saved of ${formatPrice(
        goal.target_amount,
        currency
      )} (${percent}%), deadline ${format(new Date(`${goal.deadline}T00:00:00`), "d MMM yyyy")}, ${formatPrice(
        remaining,
        currency
      )} remaining`;
    })
    .join("\n");

  const txLines = recent
    .slice(0, 40)
    .map(
      (tx) =>
        `- ${format(new Date(tx.date), "d MMM yyyy")} | ${tx.type} | ${
          getCategoryConfig(tx.category).label
        } | ${formatPrice(tx.amount, currency)}${
          tx.description ? ` | ${tx.description}` : ""
        }`
    )
    .join("\n");

  return `Last 30 days summary:
Total income: ${formatPrice(income, currency)}
Total expense: ${formatPrice(expense, currency)}

Spending by category:
${categoryLines || "No expenses recorded."}

Monthly budget:
${budgetLine}

Category budgets for this calendar month:
${categoryBudgetLines || "No category-specific budgets are set."}

Savings goals:
${savingsGoalLines || "No savings goals are set."}

Recent transactions:
${txLines || "No transactions recorded."}`;
}

function isBudgetStatusQuestion(question: string) {
  return /\b(am i|are we|do i|did i|have i|how much|what(?:'s| is) my|anywhere|status|remaining)\b.*\b(budget|limit)\b|\b(budget|limit)\b.*\b(over|within|near|reached|remaining|left|status|anywhere)\b/i.test(
    question
  );
}

function answerBudgetStatus(
  transactions: Transaction[],
  budget: Budget | null,
  categoryBudgets: CategoryBudget[],
  currency: string
) {
  const now = new Date();
  const monthExpenses = transactions.filter(
    (tx) => tx.type === "EXPENSE" && isSameMonth(new Date(tx.date), now)
  );
  const totalSpent = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);
  const lines: string[] = [];

  if (budget) {
    const remaining = budget.amount - totalSpent;
    const percent = Math.round((totalSpent / budget.amount) * 100);
    lines.push(
      `Overall: ${formatPrice(totalSpent, currency)} of ${formatPrice(budget.amount, currency)} used (${percent}%). ${remaining >= 0 ? `${formatPrice(remaining, currency)} left.` : `${formatPrice(Math.abs(remaining), currency)} over the limit.`}`
    );
  } else {
    lines.push("No overall monthly budget is set.");
  }

  if (categoryBudgets.length === 0) {
    lines.push("No category budgets are set.");
  } else {
    for (const categoryBudget of categoryBudgets) {
      const spent = monthExpenses
        .filter((tx) => tx.category === categoryBudget.category)
        .reduce((sum, tx) => sum + tx.amount, 0);
      const remaining = categoryBudget.amount - spent;
      const percent = Math.round((spent / categoryBudget.amount) * 100);
      const status = remaining < 0
        ? `${formatPrice(Math.abs(remaining), currency)} over the limit`
        : remaining === 0
          ? "limit reached"
          : percent >= 80
            ? `near the limit, ${formatPrice(remaining, currency)} left`
            : `${formatPrice(remaining, currency)} left`;
      lines.push(
        `${getCategoryConfig(categoryBudget.category).label}: ${formatPrice(spent, currency)} of ${formatPrice(categoryBudget.amount, currency)} (${percent}%) — ${status}.`
      );
    }
  }

  return lines.join("\n");
}

export async function askAssistant(
  question: string,
  transactions: Transaction[],
  budget: Budget | null,
  categoryBudgets: CategoryBudget[],
  savingsGoals: SavingsGoal[],
  currency: string
) {
  if (isBudgetStatusQuestion(question)) {
    return answerBudgetStatus(transactions, budget, categoryBudgets, currency);
  }

  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing EXPO_PUBLIC_GEMINI_API_KEY");

  const context = buildContext(transactions, budget, categoryBudgets, savingsGoals, currency);

  const prompt = `You are a helpful personal finance assistant inside the Welth app. Answer the user's question using only the financial data below. Be concise and specific with numbers. For budget questions, check both the overall monthly budget and every listed category budget. Never say category budgets are missing when any are listed. If a listed category is near its limit, state its percentage and remaining amount. For savings-goal questions, use the saved amount, target, and deadline shown below. If the data doesn't answer the question, say so.

${context}

User question: ${question}`;

  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini request failed: ${errText}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No response from Gemini");

  return text as string;
}
