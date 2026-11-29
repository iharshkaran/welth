import { useBudgetQuery } from "@/hooks/queries/useBudgetQuery";
import { useCategoryBudgetsQuery } from "@/hooks/queries/useCategoryBudgetsQuery";
import { useSavingsGoalsQuery } from "@/hooks/queries/useSavingsGoalsQuery";
import { useTransactionsQuery } from "@/hooks/queries/useTransactionsQuery";
import { askAssistant } from "@/lib/services/assistant";
import { useUserStore } from "@/store/userStore";
import { useUser } from "@clerk/expo";
import { Feather } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const SUGGESTED_PROMPTS = [
  "How much did I spend on food this month?",
  "What's my biggest expense this week?",
  "Am I over budget anywhere?",
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "Hi! Ask about your spending, monthly budgets, or savings goals.",
  },
];

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <View className={`mb-3 max-w-[85%] ${isUser ? "self-end" : "self-start"}`}>
      <View
        className={`rounded-2xl px-3.5 py-2.5 ${
          isUser ? "bg-brand-bg" : "bg-white border border-[#E8E6DF]"
        }`}
      >
        <Text className={`text-sm ${isUser ? "text-white" : "text-brand-bg"}`}>
          {message.content}
        </Text>
      </View>
    </View>
  );
}

export default function AssistantScreen() {
  const { user } = useUser();
  const currency = useUserStore((s) => s.currency);
  const { refetch: refetchTransactions } = useTransactionsQuery();
  const { refetch: refetchBudget } = useBudgetQuery();
  const { refetch: refetchCategoryBudgets } = useCategoryBudgetsQuery();
  const { refetch: refetchSavingsGoals } = useSavingsGoalsQuery();

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [composerBottomOffset, setComposerBottomOffset] = useState(12);
  const screenRef = useRef<View | null>(null);
  const largestScreenHeightRef = useRef(0);
  const messagesListRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    const showSubscription = Keyboard.addListener("keyboardDidShow", (event) => {
      // Android may report the keyboard before the window finishes resizing.
      // Measure after that layout pass so this works for both resize and overlay modes.
      const updateComposerPosition = () => {
        screenRef.current?.measure((_x, _y, _width, height) => {
          const screenReduction = Math.max(
            largestScreenHeightRef.current - height,
            0
          );
          const keyboardOverlap = Math.max(
            event.endCoordinates.height - screenReduction,
            0
          );
          setComposerBottomOffset(keyboardOverlap + 12);
        });
      };

      setTimeout(updateComposerPosition, 80);
      // A second pass handles Android devices that finish adjustResize later.
      setTimeout(updateComposerPosition, 220);
    });
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      setComposerBottomOffset(12);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const sendMessage = async (text: string) => {
    if (!text.trim() || sending || !user) return;
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const [
        { data: transactions = [] },
        { data: budget = null },
        { data: categoryBudgets = [] },
        { data: savingsGoals = [] },
      ] = await Promise.all([
        refetchTransactions({ throwOnError: true }),
        refetchBudget({ throwOnError: true }),
        refetchCategoryBudgets({ throwOnError: true }),
        refetchSavingsGoals({ throwOnError: true }),
      ]);
      const reply = await askAssistant(
        text,
        transactions,
        budget,
        categoryBudgets,
        savingsGoals,
        currency
      );
      setMessages((prev) => [
        ...prev,
        { id: (Date.now() + 1).toString(), role: "assistant", content: reply },
      ]);
    } catch (err) {
      console.error("Assistant error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: "Sorry, something went wrong answering that. Try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-brand-body" edges={["top"]}>
      <View
        ref={screenRef}
        className="flex-1"
        onLayout={({ nativeEvent }) => {
          largestScreenHeightRef.current = Math.max(
            largestScreenHeightRef.current,
            nativeEvent.layout.height
          );
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={0}
          className="flex-1"
        >
          <View className="px-5 pt-3 pb-2">
            <Text className="text-brand-bg text-xl font-semibold">
              Assistant
            </Text>
          </View>

          <FlatList
            ref={messagesListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <MessageBubble message={item} />}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 8,
              paddingBottom:
                Platform.OS === "android" ? composerBottomOffset + 64 : 12,
            }}
            onContentSizeChange={() =>
              messagesListRef.current?.scrollToEnd({ animated: true })
            }
            ListFooterComponent={
              <View>
                {messages.length <= 1 && (
                  <View className="pb-2 gap-2">
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <TouchableOpacity
                        key={prompt}
                        onPress={() => sendMessage(prompt)}
                        className="bg-white rounded-xl border border-[#E8E6DF] px-3.5 py-2.5 self-start"
                      >
                        <Text className="text-brand-text-secondary text-xs">
                          {prompt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {sending && (
                  <View className="self-start mb-3 bg-white border border-[#E8E6DF] rounded-2xl px-3.5 py-2.5">
                    <ActivityIndicator size="small" color="#4A9EFF" />
                  </View>
                )}
              </View>
            }
          />

          <View
            className="flex-row items-center gap-2 px-5 pt-2"
            style={
              Platform.OS === "android"
                ? {
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: composerBottomOffset,
                    paddingBottom: 0,
                  }
                : { paddingBottom: 12 }
            }
          >
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask about your money..."
              placeholderTextColor="#8A8D96"
              editable={!sending}
              className="flex-1 bg-white border border-[#E8E6DF] rounded-full px-4 py-3 text-sm text-brand-bg"
              onSubmitEditing={() => sendMessage(input)}
              returnKeyType="send"
            />
            <TouchableOpacity
              onPress={() => sendMessage(input)}
              disabled={sending}
              className="w-11 h-11 rounded-full bg-brand-bg items-center justify-center"
              style={{ opacity: sending ? 0.6 : 1 }}
            >
              <Feather name="arrow-up" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
