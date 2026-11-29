import { AccountModal } from "@/components/AccountModal";
import { useBiometricLock } from "@/components/BiometricLockContext";
import { CurrencyPicker } from "@/components/CurrencyPicker";
import { useSetDefaultAccount } from "@/hooks/mutations/useAccountMutations";
import { useAccountsQuery } from "@/hooks/queries/useAccountsQuery";
import { useSupabase } from "@/hooks/useSupabase";
import { Account, AccountType } from "@/lib/services/accounts";
import { formatPrice } from "@/lib/utils";
import { useUserStore } from "@/store/userStore";
import { useAuth, useUser } from "@clerk/expo";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ACCOUNT_ICON: Record<AccountType, keyof typeof Feather.glyphMap> = {
  CASH: "dollar-sign",
  BANK: "home",
  CREDIT_CARD: "credit-card",
  SAVINGS: "shield",
};

function SectionLabel({ children }: { children: string }) {
  return (
    <Text className="text-brand-text-muted text-[11px] uppercase tracking-wide mb-2 mt-6 mx-5">
      {children}
    </Text>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
  showChevron = true,
  danger = false,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      className="flex-row items-center bg-white px-4 py-3.5 border-b border-[#F0EEE7] last:border-b-0"
    >
      <View className="w-8 h-8 rounded-full bg-[#F5F4F0] items-center justify-center mr-3">
        <Feather name={icon} size={15} color={danger ? "#FF6B4A" : "#5C5F68"} />
      </View>
      <Text
        className={`flex-1 text-sm ${
          danger ? "text-brand-coral" : "text-brand-bg"
        }`}
      >
        {label}
      </Text>
      {value && (
        <Text className="text-brand-text-secondary text-xs mr-2">{value}</Text>
      )}
      {showChevron && onPress && (
        <Feather name="chevron-right" size={16} color="#BDC3C7" />
      )}
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const router = useRouter();
  const supabase = useSupabase();
  const currency = useUserStore((state) => state.currency);
  const setCurrency = useUserStore((state) => state.setCurrency);
  const {
    enabled: biometricLock,
    available: biometricsAvailable,
    setEnabled: setBiometricLock,
    pinEnabled,
    setPin,
  } = useBiometricLock();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinValue, setPinValue] = useState("");
  const [pinConfirmation, setPinConfirmation] = useState("");

  const {
    data: accounts = [],
    isLoading: loadingAccounts,
    isError: accountsError,
  } = useAccountsQuery();
  const { mutateAsync: setDefaultAccount } = useSetDefaultAccount();

  const handlePickAvatar = async () => {
    if (!user) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Allow photo library access to set a profile picture."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (result.canceled) return;

    setUploadingAvatar(true);
    try {
      const asset = result.assets[0];
      const filename = asset.uri.split("/").pop() || "avatar.jpg";
      const match = /\.(\w+)$/.exec(filename);
      const mimeType = match ? `image/${match[1]}` : "image/jpeg";
      const dataUrl = `data:${mimeType};base64,${asset.base64}`;

      await user.setProfileImage({ file: dataUrl });
    } catch (err) {
      console.error("Avatar upload failed:", err);
      Alert.alert("Error", "Couldn't upload your photo. Please try again.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/sign-in");
        },
      },
    ]);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditingAccount(null);
  };

  const handleMadeDefault = async () => {
    if (!editingAccount) return;
    try {
      await setDefaultAccount(editingAccount.id);
      closeModal();
    } catch {
      Alert.alert("Error", "Couldn't set this as the default account.");
    }
  };

  const handleCurrencySelect = async (selected: { code: string }) => {
    setCurrencyPickerOpen(false);
    if (!user) return;
    try {
      const { error } = await supabase
        .from("users")
        .update({ currency: selected.code })
        .eq("clerk_id", user.id);
      if (error) throw error;
      setCurrency(selected.code);
    } catch {
      Alert.alert("Error", "Couldn't update your currency.");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-brand-body" edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <View className="px-5 pt-3 pb-2">
          <Text className="text-brand-bg text-xl font-semibold">Profile</Text>
        </View>

        {/* User card */}
        <View className="mx-5 mt-2 bg-brand-bg rounded-2xl px-5 py-6 items-center">
          <TouchableOpacity
            onPress={handlePickAvatar}
            disabled={uploadingAvatar}
            activeOpacity={0.8}
            className="w-20 h-20 rounded-full bg-[#1A1D26] items-center justify-center overflow-hidden border-2 border-[#2A2E3A]"
          >
            {uploadingAvatar ? (
              <ActivityIndicator color="#8A8D96" />
            ) : user?.imageUrl && user.hasImage ? (
              <Image
                source={{ uri: user.imageUrl }}
                style={{ width: 80, height: 80 }}
                contentFit="cover"
              />
            ) : (
              <Feather name="user" size={30} color="#8A8D96" />
            )}
            <View className="absolute bottom-0 inset-x-0 h-6 bg-black/50 items-center justify-center">
              <Feather name="camera" size={13} color="#F2EFE9" />
            </View>
          </TouchableOpacity>

          <Text className="text-white text-2xl font-bold mt-3.5">
            {user?.firstName} {user?.lastName}
          </Text>
          <View className="flex-row items-center gap-1.5 mt-1">
            <Feather name="mail" size={11} color="#8A8D96" />
            <Text
              className="text-brand-text-secondary text-xs"
              numberOfLines={1}
            >
              {user?.emailAddresses?.[0]?.emailAddress}
            </Text>
          </View>
        </View>

        {/* Accounts */}
        <SectionLabel>Accounts</SectionLabel>
        <View className="mx-5 rounded-2xl overflow-hidden border border-[#E8E6DF]">
          {loadingAccounts ? (
            <View className="bg-white px-4 py-5 items-center">
              <ActivityIndicator color="#5C5F68" />
            </View>
          ) : accountsError ? (
            <View className="bg-white px-4 py-5 items-center">
              <Text className="text-brand-text-muted text-xs">
                Couldn&apos;t load your accounts.
              </Text>
            </View>
          ) : (
            accounts.map((account) => (
              <Row
                key={account.id}
                icon={ACCOUNT_ICON[account.type]}
                label={account.name + (account.is_default ? " (default)" : "")}
                value={formatPrice(account.balance, currency)}
                onPress={() => {
                  setEditingAccount(account);
                  setModalVisible(true);
                }}
              />
            ))
          )}
          <Row
            icon="plus"
            label="Add account"
            onPress={() => {
              setEditingAccount(null);
              setModalVisible(true);
            }}
          />
        </View>

        {/* Preferences */}
        <SectionLabel>Preferences</SectionLabel>
        <View className="mx-5 rounded-2xl overflow-hidden border border-[#E8E6DF]">
          <Row
            icon="dollar-sign"
            label="Currency"
            value={currency}
            onPress={() => setCurrencyPickerOpen(true)}
          />

          <View className="flex-row items-center bg-white px-4 py-3.5">
            <View className="w-8 h-8 rounded-full bg-[#F5F4F0] items-center justify-center mr-3">
              <Feather name="lock" size={15} color="#5C5F68" />
            </View>
            <View className="flex-1">
              <Text className="text-sm text-brand-bg">Biometric lock</Text>
              {Platform.OS === "web" && (
                <Text className="text-[10px] text-brand-text-muted mt-0.5">
                  Available in the Android/iOS app
                </Text>
              )}
              {Platform.OS !== "web" && biometricsAvailable === false && (
                <Text className="text-[10px] text-brand-text-muted mt-0.5">
                  Set up biometrics on this device first
                </Text>
              )}
            </View>
            <Switch
              value={biometricLock}
              disabled={Platform.OS === "web" || biometricsAvailable === false}
              onValueChange={async (value) => {
                const updated = await setBiometricLock(value);
                if (!updated && value) {
                  Alert.alert(
                    "Biometrics unavailable",
                    "Set up Face ID or fingerprint on this device, then try again."
                  );
                }
              }}
            />
          </View>
          <Row
            icon="hash"
            label="App PIN"
            value={pinEnabled ? "On" : "Off"}
            onPress={() => {
              if (Platform.OS === "web") {
                Alert.alert("App PIN unavailable", "Set up a PIN in the Android or iOS app.");
                return;
              }
              setPinValue("");
              setPinConfirmation("");
              setPinModalOpen(true);
            }}
          />
        </View>

        {/* Account actions */}
        <SectionLabel>Account</SectionLabel>
        <View className="mx-5 rounded-2xl overflow-hidden border border-[#E8E6DF]">
          <Row
            icon="log-out"
            label="Sign out"
            onPress={handleSignOut}
            showChevron={false}
            danger
          />
        </View>
      </ScrollView>

      {user && (
        <AccountModal
          visible={modalVisible}
          account={editingAccount}
          onClose={closeModal}
          onSaved={closeModal}
          onDeleted={closeModal}
          onMadeDefault={handleMadeDefault}
        />
      )}

      <CurrencyPicker
        visible={currencyPickerOpen}
        selectedCode={currency}
        onSelect={handleCurrencySelect}
        onClose={() => setCurrencyPickerOpen(false)}
      />

      <Modal visible={pinModalOpen} transparent animationType="slide" onRequestClose={() => setPinModalOpen(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="bg-brand-body rounded-t-[26px] p-5 pb-9">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-brand-bg text-lg font-semibold">{pinEnabled ? "Change app PIN" : "Set up app PIN"}</Text>
              <TouchableOpacity onPress={() => setPinModalOpen(false)} className="w-8 h-8 rounded-full bg-white items-center justify-center"><Feather name="x" size={17} color="#5C5F68" /></TouchableOpacity>
            </View>
            <Text className="text-brand-text-secondary text-xs mb-4">PIN will unlock Welth on this device. Choose 4–6 digits.</Text>
            <TextInput value={pinValue} onChangeText={(v) => setPinValue(v.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" secureTextEntry maxLength={6} autoComplete="one-time-code" importantForAutofill="noExcludeDescendants" textContentType="none" placeholder="New PIN (4–6 digits)" placeholderTextColor="#8A8D96" className="bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 text-brand-bg text-center tracking-[8px] mb-3" />
            <TextInput value={pinConfirmation} onChangeText={(v) => setPinConfirmation(v.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" secureTextEntry maxLength={6} autoComplete="one-time-code" importantForAutofill="noExcludeDescendants" textContentType="none" placeholder="Confirm PIN" placeholderTextColor="#8A8D96" className="bg-white border border-[#E8E6DF] rounded-xl px-4 py-3.5 text-brand-bg text-center tracking-[8px] mb-4" />
            <TouchableOpacity onPress={async () => {
              if (pinValue.length < 4) return Alert.alert("PIN too short", "Choose at least 4 digits.");
              if (pinValue !== pinConfirmation) return Alert.alert("PINs don't match", "Enter the same PIN in both fields.");
              const saved = await setPin(pinValue);
              if (!saved) return Alert.alert("Couldn't save PIN", "Please try again on this device.");
              setPinModalOpen(false);
              Alert.alert("PIN enabled", "You can now unlock Welth with your app PIN.");
            }} className="bg-brand-blue rounded-xl py-3.5 items-center">
              <Text className="text-white text-sm font-semibold">Save PIN</Text>
            </TouchableOpacity>
            {pinEnabled && <TouchableOpacity onPress={async () => {
              const removed = await setPin(null);
              if (!removed) return Alert.alert("Couldn't remove PIN", "Please try again.");
              setPinModalOpen(false);
            }} className="py-3 items-center mt-2"><Text className="text-brand-coral text-sm font-semibold">Remove PIN</Text></TouchableOpacity>}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
