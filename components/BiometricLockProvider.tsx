import { BiometricLockContext } from "@/components/BiometricLockContext";
import { ReactNode } from "react";

// The browser build does not expose device biometrics through the native lock.
export function BiometricLockProvider({ children }: { children: ReactNode }) {
  return (
    <BiometricLockContext.Provider
      value={{ enabled: false, available: false, setEnabled: async () => false, pinEnabled: false, setPin: async () => false, unlockWithPin: async () => false }}
    >
      {children}
    </BiometricLockContext.Provider>
  );
}
