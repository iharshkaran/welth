import { createContext, useContext } from "react";

export type BiometricLockContextValue = {
  enabled: boolean;
  available: boolean | null;
  setEnabled: (enabled: boolean) => Promise<boolean>;
  pinEnabled: boolean;
  setPin: (pin: string | null) => Promise<boolean>;
  unlockWithPin: (pin: string) => Promise<boolean>;
};

export const BiometricLockContext =
  createContext<BiometricLockContextValue | null>(null);

export function useBiometricLock() {
  const context = useContext(BiometricLockContext);
  if (!context) {
    throw new Error("useBiometricLock must be used inside BiometricLockProvider");
  }
  return context;
}
