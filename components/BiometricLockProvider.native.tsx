import { BiometricLockContext } from "@/components/BiometricLockContext";
import { useAuth } from "@clerk/expo";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  TextInput,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const STORAGE_KEY_PREFIX = "welth.biometric-lock.";
const PIN_KEY_PREFIX = "welth.app-pin.";

export function BiometricLockProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId, signOut } = useAuth();
  const [enabled, setEnabledState] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinEntry, setPinEntry] = useState("");
  const [pinError, setPinError] = useState("");
  const [available, setAvailable] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const [autoPrompt, setAutoPrompt] = useState(false);
  const promptInProgress = useRef(false);
  const storageKey = userId ? `${STORAGE_KEY_PREFIX}${userId}` : null;
  const pinKey = userId ? `${PIN_KEY_PREFIX}${userId}` : null;

  useEffect(() => {
    let mounted = true;

    if (!isLoaded) {
      return () => {
        mounted = false;
      };
    }
    if (!isSignedIn || !storageKey) {
      setEnabledState(false);
      setLocked(false);
      setReady(true);
      return () => {
        mounted = false;
      };
    }

    setReady(false);
    void Promise.all([
      SecureStore.getItemAsync(storageKey),
      SecureStore.getItemAsync(pinKey!),
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ])
      .then(([storedValue, storedPin, hasHardware, isEnrolled]) => {
        if (!mounted) return;
        const isEnabled = storedValue === "true";
        setAvailable(hasHardware && isEnrolled);
        setEnabledState(isEnabled);
        setPinEnabled(!!storedPin);
        setLocked(isEnabled || !!storedPin);
        setAutoPrompt(isEnabled && !storedPin);
        setReady(true);
      })
      .catch((error) => {
        console.error("Couldn't load biometric lock settings:", error);
        if (!mounted) return;
        setAvailable(false);
        setEnabledState(false);
        setLocked(false);
        setReady(true);
      });

    return () => {
      mounted = false;
    };
  }, [isLoaded, isSignedIn, storageKey, pinKey]);

  const authenticate = useCallback(async () => {
    if (promptInProgress.current) return false;
    promptInProgress.current = true;
    setPrompting(true);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock Welth",
        cancelLabel: "Cancel",
        disableDeviceFallback: false,
      });
      if (result.success) setLocked(false);
      return result.success;
    } catch (error) {
      console.error("Biometric authentication failed:", error);
      return false;
    } finally {
      promptInProgress.current = false;
      setPrompting(false);
    }
  }, []);

  useEffect(() => {
    if (!autoPrompt || !locked || !ready) return;
    setAutoPrompt(false);
    void authenticate();
  }, [autoPrompt, authenticate, locked, ready]);

  useEffect(() => {
    if ((!enabled && !pinEnabled) || !isSignedIn) return;
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active" && previousState === "active") {
        if (!promptInProgress.current) setLocked(true);
      } else if (nextState === "active" && previousState !== "active") {
        setLocked(true);
        if (!promptInProgress.current) setAutoPrompt(true);
      }
      previousState = nextState;
    });
    return () => subscription.remove();
  }, [enabled, pinEnabled, isSignedIn]);

  const setPin = useCallback(async (pin: string | null) => {
    if (!pinKey || !isSignedIn) return false;
    try {
      if (pin === null) await SecureStore.deleteItemAsync(pinKey);
      else await SecureStore.setItemAsync(pinKey, pin);
      setPinEnabled(pin !== null);
      if (pin === null && !enabled) setLocked(false);
      return true;
    } catch (error) {
      console.error("Couldn't update app PIN:", error);
      return false;
    }
  }, [pinKey, isSignedIn, enabled]);

  const unlockWithPin = useCallback(async (pin: string) => {
    if (!pinKey) return false;
    try {
      const savedPin = await SecureStore.getItemAsync(pinKey);
      if (savedPin && savedPin === pin) {
        setLocked(false);
        setPinEntry("");
        setPinError("");
        return true;
      }
      setPinError("Incorrect PIN. Try again.");
      setPinEntry("");
      return false;
    } catch (error) {
      console.error("Couldn't verify app PIN:", error);
      setPinError("Couldn't verify PIN. Please try again.");
      return false;
    }
  }, [pinKey]);

  const setEnabled = useCallback(async (nextEnabled: boolean) => {
    if (!storageKey || !isSignedIn) return false;
    try {
      if (nextEnabled) {
        const [hasHardware, isEnrolled] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
        ]);
        const isAvailable = hasHardware && isEnrolled;
        setAvailable(isAvailable);
        if (!isAvailable) return false;

        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: "Confirm biometric lock",
          cancelLabel: "Cancel",
          disableDeviceFallback: false,
        });
        if (!result.success) return false;

        await SecureStore.setItemAsync(storageKey, "true");
        setEnabledState(true);
        return true;
      }

      await SecureStore.deleteItemAsync(storageKey);
      setEnabledState(false);
      setLocked(false);
      setAutoPrompt(false);
      return true;
    } catch (error) {
      console.error("Couldn't update biometric lock:", error);
      return false;
    }
  }, [isSignedIn, storageKey]);

  const handleSignOut = async () => {
    try {
      if (storageKey) await SecureStore.deleteItemAsync(storageKey);
      if (pinKey) await SecureStore.deleteItemAsync(pinKey);
      await signOut();
    } catch (error) {
      console.error("Couldn't sign out from the locked app:", error);
    }
  };

  if (!ready && isLoaded && isSignedIn) {
    return (
      <View className="flex-1 items-center justify-center bg-brand-body">
        <ActivityIndicator size="large" color="#1A1D26" />
      </View>
    );
  }

  return (
    <BiometricLockContext.Provider value={{ enabled, available, setEnabled, pinEnabled, setPin, unlockWithPin }}>
      <View className="flex-1">
        {children}
        {ready && isSignedIn && (enabled || pinEnabled) && locked && (
          <View className="absolute inset-0 z-50 items-center justify-center bg-brand-body px-8">
            <View className="w-16 h-16 rounded-full bg-white items-center justify-center">
              <Text className="text-3xl">🔒</Text>
            </View>
            <Text className="text-brand-bg mt-5 text-2xl font-bold">
              Welth is locked
            </Text>
            <Text className="text-brand-text-secondary mt-2 text-center text-sm">
              Authenticate to view your financial data.
            </Text>
            {pinEnabled && (
              <>
                <TextInput
                  value={pinEntry}
                  onChangeText={(value) => { setPinEntry(value.replace(/\D/g, "").slice(0, 6)); setPinError(""); }}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={6}
                  autoComplete="one-time-code"
                  importantForAutofill="noExcludeDescendants"
                  textContentType="none"
                  placeholder="Enter your 4–6 digit PIN"
                  placeholderTextColor="#8A8D96"
                  className="mt-6 w-full rounded-xl border border-[#E8E6DF] bg-white px-4 py-3 text-center text-lg tracking-[8px] text-brand-bg"
                />
                {!!pinError && <Text className="mt-2 text-sm text-brand-coral">{pinError}</Text>}
                <TouchableOpacity onPress={() => void unlockWithPin(pinEntry)} className="mt-3 w-full rounded-xl bg-brand-blue px-6 py-3 items-center">
                  <Text className="text-white text-sm font-semibold">Unlock with PIN</Text>
                </TouchableOpacity>
              </>
            )}
            {enabled && <TouchableOpacity
              onPress={() => void authenticate()}
              disabled={prompting}
              className="mt-6 rounded-xl bg-brand-bg px-6 py-3"
            >
              <Text className="text-white text-sm font-semibold">
                {prompting
                  ? "Waiting for authentication…"
                  : "Unlock with biometrics"}
              </Text>
            </TouchableOpacity>}
            <TouchableOpacity
              onPress={() => void handleSignOut()}
              className="mt-5 px-4 py-2"
            >
              <Text className="text-brand-text-secondary text-sm">Sign out</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </BiometricLockContext.Provider>
  );
}
