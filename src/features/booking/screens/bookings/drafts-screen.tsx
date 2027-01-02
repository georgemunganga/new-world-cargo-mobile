import {isBookingService} from "@/src/domain/booking/draft-resume";
import {useLocalSearchParams} from "expo-router";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useAppToast } from "@/src/shared/ui/app-toast";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";

import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import { AppIcon } from "@/src/shared/ui/app-icon";
import {
  Card,
  IconButton,
  PrimaryButton,
  Screen,
  StatusBadge,
} from "@/src/shared/ui/nwc-ui";
import { getCustomerApprovalPresentation } from "@/src/features/account/customer-approval";
import {
  draftServiceColor,
  type MockBookingDraftRecord,
} from "@/src/infrastructure/demo/fixtures/mock-booking-drafts";

import { BookingRecoveryPanel } from "@/src/features/booking/components/booking-recovery-panel";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

import {CurrentOrdersScreen} from "./current-orders-screen";

export default function BookingEntryScreen(){
 const {recover,saved}=useLocalSearchParams<{recover?:string;saved?:string}>();
 return isBookingService(recover)||saved==="1"?<BookingDraftsScreen/>:<CurrentOrdersScreen/>;
}

function BookingDraftsScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { savedDrafts, draftStatus, draftError, refreshSavedDrafts, resumeSavedDraft, deleteSavedDraft } = useBookingDraft();
  const {recover} = useLocalSearchParams<{recover?: string}>();
  const recovering = isBookingService(recover) ? recover : undefined;
  const toast = useAppToast();
  const [busy, setBusy] = useState(false);
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    if(!recovering) void refreshSavedDrafts();
    return () => { focused.current = false; };
  }, [refreshSavedDrafts,recovering]));
  const [removing, setRemoving] = useState<MockBookingDraftRecord | null>(null);
  const removal = getCustomerApprovalPresentation(
    "remove-directory-item",
    removing?.title,
  );
  const resume = async (draft: MockBookingDraftRecord) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await resumeSavedDraft(draft.id);
      if (result && focused.current) {
        if (result.reattach) toast.warning("Reattach any files saved on the old device before submitting.");
        router.push(result.href as Href);
      }
    } catch (error) {
      if (focused.current) toast.error(customerSafeMessageFor(error));
    } finally { setBusy(false); }
  };
  if(recovering)return <Screen><View style={styles.page}>
      <View style={styles.header}>
        <IconButton label="Go back" icon="arrow-left" onPress={()=>router.back()}/>
        <Text style={styles.headerTitle}>Previous booking</Text>
        <View style={styles.headerSpacer}/>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <BookingRecoveryPanel serviceFilter={recovering}/>
      </ScrollView>
    </View></Screen>;
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>Saved drafts</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.lead}>
            <Text style={styles.title}>Continue a booking</Text>
            <Text style={styles.detail}>
              Resume a booking you chose to save.
            </Text>
          </View>
          <BookingRecoveryPanel />
          {draftStatus === "loading" || draftStatus === "idle" ? (
            <Text style={styles.detail} accessibilityRole="progressbar">Checking saved drafts…</Text>
          ) : null}
          {draftStatus === "error" ? (
            <View style={styles.list}>
              <Text accessibilityRole="alert" style={styles.detail}>{draftError}</Text>
              <PrimaryButton label="Retry" onPress={() => void refreshSavedDrafts()} />
            </View>
          ) : null}
          {savedDrafts.length ? (
            <View style={styles.list}>
              {savedDrafts.map((draft) => (
                <Card key={draft.id} style={styles.draft}>
                  <View style={styles.draftTop}>
                    <View
                      style={[
                        styles.serviceIcon,
                        draftServiceColor(draft.service) === "yellow"
                          ? styles.serviceYellow
                          : draftServiceColor(draft.service) === "navy"
                            ? styles.serviceNavy
                            : styles.serviceTint,
                      ]}
                    >
                      <AppIcon
                        name={
                          draft.service === "local"
                            ? "motorbike"
                            : draft.service === "import"
                              ? "package-variant-closed"
                              : draft.service === "intercity"
                                ? "truck-fast-outline"
                                : "arrow-top-right"
                        }
                        size={21}
                        color={
                          draftServiceColor(draft.service) === "navy"
                            ? nwcColors.white
                            : nwcColors.brandNavy
                        }
                      />
                    </View>
                    <View style={styles.draftCopy}>
                      <Text style={styles.draftTitle}>{draft.title}</Text>
                      <Text style={styles.draftRoute}>{draft.route}</Text>
                    </View>
                    <StatusBadge label={draft.progress} tone="info" />
                  </View>
                  <View style={styles.draftBottom}>
                    <View>
                      <Text style={styles.step}>{draft.stepLabel}</Text>
                      <Text style={styles.updated}>{draft.updatedAt}</Text>
                    </View>
                    <View style={styles.actions}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${draft.title} draft`}
                        disabled={busy || draftStatus !== "success"}
                        onPress={() => setRemoving(draft)}
                        style={[styles.delete, minimumTouchTarget]}
                      >
                        <Text style={styles.deleteText}>Delete</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Resume ${draft.title} draft`}
                        disabled={busy || draftStatus !== "success"}
                        onPress={() => void resume(draft)}
                        style={[styles.resume, minimumTouchTarget]}
                      >
                        <Text style={styles.resumeText}>Resume</Text>
                        <AppIcon
                          name="arrow-right"
                          size={15}
                          color={nwcColors.primaryInk}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          ) : draftStatus === "empty" ? (
            <Card style={styles.empty}>
              <View style={styles.emptyIcon}>
                <AppIcon
                  name="clipboard-text-outline"
                  size={25}
                  color={nwcColors.primaryInk}
                />
              </View>
              <Text style={styles.emptyTitle}>No saved bookings</Text>
              <Text style={styles.emptyDetail}>
                Choose Save as draft to keep a request for later.
              </Text>
            </Card>
          ) : null}
          <PrimaryButton
            label="Start a new booking"
            icon="plus"
            onPress={() => router.replace("/send" as Href)}
          />
        </ScrollView>
        <CustomerConfirmationDialog
          visible={Boolean(removing)}
          {...removal}
          approveLabel="Delete draft"
          onDismiss={() => setRemoving(null)}
          onApprove={async () => {
            if (!removing || busy) return;
            setBusy(true);
            try {
              if (await deleteSavedDraft(removing.id) && focused.current) toast.success("Draft deleted.");
            } catch (error) {
              if (focused.current) toast.error(customerSafeMessageFor(error));
            } finally {
              setBusy(false);
              setRemoving(null);
            }
          }}
        />
      </View>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      paddingTop: 16,
      paddingHorizontal: 20,
      backgroundColor: nwcColors.background,
    },
    header: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerTitle: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 20,
      fontFamily: "Poppins_600SemiBold",
    },
    headerSpacer: { width: 44, height: 44 },
    content: { paddingTop: 24, paddingBottom: 42, gap: 20 },
    lead: { gap: 4 },
    title: {
      color: nwcColors.foreground,
      fontSize: 29,
      lineHeight: 37,
      letterSpacing: -0.5,
      fontFamily: "Poppins_600SemiBold",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
    },
    list: { gap: 10 },
    draft: { gap: 14, padding: 14 },
    draftTop: { flexDirection: "row", alignItems: "center", gap: 10 },
    serviceIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    serviceYellow: { backgroundColor: nwcColors.primary },
    serviceNavy: { backgroundColor: nwcColors.brandNavy },
    serviceTint: { backgroundColor: nwcColors.surfaceNavyTint },
    draftCopy: { flex: 1, gap: 1 },
    draftTitle: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    draftRoute: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    draftBottom: {
      paddingTop: 11,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    step: {
      color: nwcColors.foreground,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    updated: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_500Medium",
    },
    actions: { flexDirection: "row", alignItems: "center", gap: 8 },
    delete: { minHeight: 34, justifyContent: "center", paddingHorizontal: 5 },
    deleteText: {
      color: nwcColors.error,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    resume: {
      minHeight: 34,
      paddingHorizontal: 11,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 4,
      backgroundColor: nwcColors.primary,
    },
    resumeText: {
      color: nwcColors.primaryInk,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    empty: { alignItems: "center", gap: 6, paddingVertical: 28 },
    emptyIcon: {
      width: 54,
      height: 54,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    emptyTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
    },
    emptyDetail: {
      maxWidth: 264,
      color: nwcColors.muted,
      textAlign: "center",
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
  });
