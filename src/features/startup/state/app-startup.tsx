import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import type { StartupScenario } from "@/src/features/startup/startup-flow";
import { readJsonStorage, writeJsonStorage } from "@/src/infrastructure/storage/json-storage";
import { storageKeys } from "@/src/infrastructure/storage/storage-keys";

type StartupContextValue = {
  scenario: StartupScenario;
  hasCompletedOnboarding: boolean;
  isRestoringOnboarding: boolean;
  completeOnboarding: () => Promise<void>;
  setScenario: (scenario: StartupScenario) => void;
  resetScenario: () => void;
};

const AppStartupContext = createContext<StartupContextValue | null>(null);

export function AppStartupProvider({ children }: PropsWithChildren) {
  const [scenario, setScenario] = useState<StartupScenario>("normal");
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isRestoringOnboarding, setIsRestoringOnboarding] = useState(true);

  useEffect(() => {
    let active = true;
    void readJsonStorage<boolean>(storageKeys.onboardingComplete)
      .then((completed) => {
        if (active) setHasCompletedOnboarding(completed === true);
      })
      .catch(() => {
        if (active) setHasCompletedOnboarding(false);
      })
      .finally(() => {
        if (active) setIsRestoringOnboarding(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const completeOnboarding = useCallback(async () => {
    await writeJsonStorage(storageKeys.onboardingComplete, true);
    setHasCompletedOnboarding(true);
  }, []);

  const value = useMemo(() => ({
    scenario,
    hasCompletedOnboarding,
    isRestoringOnboarding,
    completeOnboarding,
    setScenario,
    resetScenario: () => {
      setScenario("normal");
    },
  }), [completeOnboarding, scenario, hasCompletedOnboarding, isRestoringOnboarding]);
  return <AppStartupContext.Provider value={value}>{children}</AppStartupContext.Provider>;
}

export function useAppStartup() {
  const context = useContext(AppStartupContext);
  if (!context) throw new Error("useAppStartup must be used within AppStartupProvider");
  return context;
}
