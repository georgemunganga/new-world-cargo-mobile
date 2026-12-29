import { useThemeContext } from "@/src/shared/runtime/theme-provider";

export function useColorScheme() {
  return useThemeContext().colorScheme;
}
