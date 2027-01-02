import { useState } from "react";
import { Button, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import type { ErrorBoundaryProps } from "expo-router";
import { redactSensitiveText } from "@/src/infrastructure/observability/redaction";

// Keep recovery independent of app providers, custom fonts, storage, and network.
export function StartupErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const [showDetails, setShowDetails] = useState(false);
  const details = redactSensitiveText(`${error.name}: ${error.message}\n${error.stack || ""}`)
    .replace(/\b(?:password|token|secret|authorization|cookie)\s*[:=]\s*[^\s,;]+/gi, "[redacted]")
    .replace(/https?:\/\/[^\s)]+/gi, "[url]")
    .slice(0, 4000);
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>We couldn’t open Newworld Cargo.</Text>
      <Text style={styles.detail}>Please try again. If this continues, show the error details and send a screenshot to support.</Text>
      <Button title="Try again" onPress={() => { void retry().catch(() => undefined); }} />
      <Button title={showDetails ? "Hide error details" : "Show error details"} onPress={() => setShowDetails(!showDetails)} />
      {showDetails ? <ScrollView style={styles.diagnostics}><Text selectable style={styles.diagnosticText}>{details}</Text></ScrollView> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: 32, gap: 20, backgroundColor: "#FFFFFF" },
  title: { fontSize: 24, fontWeight: "700", color: "#012642" },
  detail: { fontSize: 16, lineHeight: 24, color: "#333333" },
  diagnostics: { maxHeight: 280 },
  diagnosticText: { fontSize: 12, color: "#333333" },
});
