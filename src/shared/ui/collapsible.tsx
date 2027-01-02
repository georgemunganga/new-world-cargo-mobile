import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { PropsWithChildren, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";

import { IconSymbol } from "@/src/shared/ui/icon-symbol";
import { useColors } from "@/src/shared/hooks/use-colors";

export function Collapsible({
  children,
  title,
}: PropsWithChildren & { title: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const colors = useColors();

  return (
    <View className="bg-background">
      <TouchableOpacity
        accessibilityLabel={title}
        style={minimumTouchTarget}
        accessibilityRole="button"
        className="flex-row items-center gap-1.5"
        onPress={() => setIsOpen((value) => !value)}
        activeOpacity={0.8}
      >
        <IconSymbol
          name="chevron.right"
          size={18}
          weight="medium"
          color={colors.icon}
          style={{ transform: [{ rotate: isOpen ? "90deg" : "0deg" }] }}
        />
        <Text className="text-base font-semibold text-foreground">{title}</Text>
      </TouchableOpacity>
      {isOpen && <View className="mt-1.5 ml-6">{children}</View>}
    </View>
  );
}
