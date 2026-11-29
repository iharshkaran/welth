import { Text, View } from "react-native";

const BRANDS: { match: RegExp; mark: string; background: string; color: string }[] = [
  { match: /chat.?gpt|openai/i, mark: "✳", background: "#E9F7F1", color: "#10A37F" },
  { match: /netflix/i, mark: "N", background: "#FCEBEC", color: "#E50914" },
  { match: /spotify/i, mark: "●", background: "#E9F7ED", color: "#1DB954" },
  { match: /amazon|prime/i, mark: "a", background: "#FFF4E5", color: "#232F3E" },
  { match: /youtube/i, mark: "▶", background: "#FDECEC", color: "#FF0033" },
  { match: /disney/i, mark: "D", background: "#EEF2FF", color: "#113CCF" },
];

export function SubscriptionBrandIcon({ name }: { name: string }) {
  const brand = BRANDS.find((item) => item.match.test(name));
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase() || "?";
  return (
    <View className="w-11 h-11 rounded-[14px] items-center justify-center mr-3" style={{ backgroundColor: brand?.background ?? "#EEF5FF" }}>
      <Text style={{ color: brand?.color ?? "#4A9EFF", fontSize: brand ? 22 : 13, fontWeight: "700" }}>{brand?.mark ?? initials}</Text>
    </View>
  );
}
