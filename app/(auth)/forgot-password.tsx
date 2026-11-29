import { useSignIn } from "@clerk/expo";
import { Link, useRouter } from "expo-router";
import React, { useState } from "react";
import { Feather } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type Step = "email" | "code" | "password";

export default function ForgotPassword() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState("");
  const isLoading = fetchStatus === "fetching";

  const sendCode = async () => {
    setMessage("");
    setLocalError("");

    if (step === "code") {
      const { error } = await signIn.resetPasswordEmailCode.sendCode();
      if (error) {
        setLocalError(error.message);
        return;
      }
      setMessage("A new password reset code has been sent to your email.");
      return;
    }

    const trimmedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setLocalError("Enter a valid email address.");
      return;
    }

    const { error: createError } = await signIn.create({ identifier: trimmedEmail });
    if (createError) {
      setLocalError(createError.message);
      return;
    }

    const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
    if (sendError) {
      setLocalError(sendError.message);
      return;
    }

    setEmail(trimmedEmail);
    setStep("code");
    setMessage("A password reset code has been sent to your email.");
  };

  const verifyCode = async () => {
    setMessage("");
    setLocalError("");
    if (!code.trim()) {
      setLocalError("Enter the verification code from your email.");
      return;
    }

    const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (error) {
      setLocalError(error.message);
      return;
    }

    setStep("password");
  };

  const setNewPassword = async () => {
    setMessage("");
    setLocalError("");
    if (password.length < 8) {
      setLocalError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    const { error } = await signIn.resetPasswordEmailCode.submitPassword({
      password,
      signOutOfOtherSessions: true,
    });
    if (error) {
      setLocalError(error.message);
      return;
    }

    if (signIn.status === "complete") {
      const { error: finalizeError } = await signIn.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session?.currentTask) return;
          router.replace(decorateUrl("/") as any);
        },
      });
      if (finalizeError) setLocalError(finalizeError.message);
    } else if (signIn.status === "needs_second_factor") {
      setLocalError("Your account requires an additional verification step. Please sign in and complete verification.");
    } else {
      setLocalError("Password reset could not be completed. Please try again.");
    }
  };

  const title = step === "email" ? "Forgot password?" : step === "code" ? "Check your email" : "Create a new password";
  const subtitle = step === "email"
    ? "Enter your account email and we’ll send you a reset code."
    : step === "code"
      ? `Enter the code sent to ${email}.`
      : "Choose a new password for your account.";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-brand-body"
    >
      <View className="flex-1 justify-center px-6 -mt-10">
        <Image
          source={require("../../assets/images/welth.png")}
          className="w-36 h-16 mb-8"
          resizeMode="contain"
        />
        <Text className="text-3xl font-bold text-[#1A1D26] mb-2 leading-tight">{title}</Text>
        <Text className="text-brand-text-muted text-base mb-8">{subtitle}</Text>

        {step === "email" && (
          <TextInput
            className="border border-[#E8E6DF] bg-white rounded-xl px-4 py-3 mb-4 text-[#1A1D26]"
            placeholder="Email Address"
            placeholderTextColor="#8A8D96"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
        )}

        {step === "code" && (
          <TextInput
            className="border border-[#E8E6DF] bg-white rounded-xl px-4 py-3 mb-4 text-[#1A1D26]"
            placeholder="Email verification code"
            placeholderTextColor="#8A8D96"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
          />
        )}

        {step === "password" && (
          <>
            <View className="flex-row items-center border border-[#E8E6DF] bg-white rounded-xl mb-3 pr-3">
              <TextInput
                className="flex-1 px-4 py-3 text-[#1A1D26]"
                placeholder="New password"
                placeholderTextColor="#8A8D96"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
              />
              <TouchableOpacity onPress={() => setShowPassword((show) => !show)} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"} hitSlop={10}>
                <Feather name={showPassword ? "eye-off" : "eye"} size={19} color="#8A8D96" />
              </TouchableOpacity>
            </View>
            <View className="flex-row items-center border border-[#E8E6DF] bg-white rounded-xl mb-4 pr-3">
              <TextInput
                className="flex-1 px-4 py-3 text-[#1A1D26]"
                placeholder="Confirm new password"
                placeholderTextColor="#8A8D96"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                autoComplete="new-password"
              />
              <TouchableOpacity onPress={() => setShowConfirmPassword((show) => !show)} accessibilityRole="button" accessibilityLabel={showConfirmPassword ? "Hide confirm password" : "Show confirm password"} hitSlop={10}>
                <Feather name={showConfirmPassword ? "eye-off" : "eye"} size={19} color="#8A8D96" />
              </TouchableOpacity>
            </View>
            {errors.fields.password && (
              <Text className="text-brand-coral mb-3 text-sm">{errors.fields.password.message}</Text>
            )}
          </>
        )}

        {!!errors.fields.identifier && step === "email" && (
          <Text className="text-brand-coral mb-3 text-sm">{errors.fields.identifier.message}</Text>
        )}
        {!!errors.fields.code && step === "code" && (
          <Text className="text-brand-coral mb-3 text-sm">{errors.fields.code.message}</Text>
        )}
        {!!localError && <Text className="text-brand-coral mb-3 text-sm">{localError}</Text>}
        {!!message && <Text className="text-brand-blue mb-3 text-sm">{message}</Text>}

        <TouchableOpacity
          onPress={step === "email" ? sendCode : step === "code" ? verifyCode : setNewPassword}
          disabled={isLoading}
          className="w-full bg-brand-blue py-4 rounded-xl items-center mb-3"
        >
          {isLoading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white font-semibold text-base">
              {step === "email" ? "Send reset code" : step === "code" ? "Verify code" : "Reset password"}
            </Text>
          )}
        </TouchableOpacity>

        {step === "code" && (
          <TouchableOpacity onPress={sendCode} disabled={isLoading} className="items-center py-2 mb-2">
            <Text className="text-brand-blue font-medium">Resend code</Text>
          </TouchableOpacity>
        )}

        <View className="flex-row justify-center mt-2">
          <Link href="/sign-in">
            <Text className="text-brand-blue font-semibold">Back to sign in</Text>
          </Link>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
