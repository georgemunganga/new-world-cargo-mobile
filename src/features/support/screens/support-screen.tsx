import { useIsFocused } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import {
  readSupportConversation,
  replyToSupport,
} from "@/src/infrastructure/laravel/laravel-support-adapter";
import { useRef } from "react";
import { useState, useCallback } from "react";
import {
  View,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  RefreshControl,
} from "react-native";
import { sectionHeadingFont, Text, TextInput } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import {
  Screen,
  IconButton,
  PrimaryButton,
  StatusBadge,
} from "@/src/shared/ui/nwc-ui";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { DeliverySheet } from "@/src/features/booking/components/local-order-editor";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { fetchSupportOrders } from "@/src/infrastructure/laravel/current-orders";
import {
  supportInput,
  supportStatusLabel,
  supportStatusTone,
} from "@/src/domain/support";
import { isTerminalStatus, type CustomerShipment } from "@/src/domain/shipment";
import { waitingStatus } from "@/src/features/booking/local-waiting-status";
import { orderStopLabel } from "@/src/features/booking/local-stop-label";
import { EvidenceAttachmentDrawer } from "../components/evidence-attachment-drawer";
import { useSupportCases } from "../hooks/use-support-cases";

const topics = [
  ["Order status", "map-marker-outline"],
  ["Pickup or delivery", "truck-outline"],
  ["Change or cancel an order", "calendar-edit"],
  ["Bill or payment", "credit-card-outline"],
  ["Missing or damaged parcel", "package-variant-closed"],
  ["Report a courier issue", "account-alert-outline"],
  ["Something else", "dots-horizontal"],
] as const;
const labels = {
  local: "Local delivery",
  intercity: "City-to-City",
  import: "International",
  custom: "Custom request",
};
const filters = ["All", "Active", "Completed", "Cancelled"] as const;
type Page = "home" | "orders" | "requests" | "case" | "topics";
function Row({
  icon,
  title,
  detail,
  onPress,
  chat = false,
  accent = false,
  alert = false,
}: {
  icon: AppIconName;
  title: string;
  detail?: string;
  onPress: () => void;
  chat?: boolean;
  accent?: boolean;
  alert?: boolean;
}) {
  const c = useNwcColors();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={[title, detail].filter(Boolean).join(", ")}
      activeOpacity={0.7}
      onPress={onPress}
      style={{
        minHeight: 62,
        borderRadius: 20,
        backgroundColor: c.surfaceRaised,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: accent ? c.primary : c.surface,
        }}
      >
        <AppIcon
          name={icon}
          color={accent ? c.brandNavy : c.foreground}
          size={21}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{
            fontFamily: "Poppins_600SemiBold",
            fontSize: 15,
            lineHeight: 21,
            color: c.foreground,
          }}
        >
          {title}
        </Text>
        {!!detail && (
          <Text
            numberOfLines={2}
            style={{
              fontSize: 13,
              lineHeight: 18,
              color: alert ? c.error : c.muted,
            }}
          >
            {detail}
          </Text>
        )}
      </View>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: chat ? c.surface : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AppIcon
          name={chat ? "message-outline" : "chevron-right"}
          size={chat ? 18 : 22}
          color={c.foreground}
        />
      </View>
    </TouchableOpacity>
  );
}
function orderSubtitle(order: CustomerShipment) {
  const dest = order.destination;
  const address = orderStopLabel({
    detail: dest.detail || dest.label || "",
    area: dest.area || dest.city,
  });
  return [order.statusLabel || waitingStatus(order).title, address]
    .filter(Boolean)
    .join("  \u00b7  ");
}
export default function SupportScreen() {
  const c = useNwcColors();
  const { customer } = useCustomerAuth();
  const params = useLocalSearchParams<{ delivery?: string; issue?: string }>();
  const initial =
    typeof params.delivery === "string"
      ? params.delivery.trim().slice(0, 255)
      : "";
  const [stack, setStack] = useState<Page[]>(initial ? ["topics"] : ["home"]);
  const page = stack[stack.length - 1];
  const push = (p: Page) => setStack((old) => [...old, p]);
  const back = useCallback(() => {
    if (stack.length > 1) setStack((old) => old.slice(0, -1));
    else if (router.canGoBack()) router.back();
    else router.replace("/" as never);
  }, [stack.length]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );
  const orders = useCustomerQuery({
    queryKey: ["support-orders", customer?.id],
    queryFn: ({ signal }) => fetchSupportOrders(signal),
    enabled: !!customer && (page === "orders" || page === "home"),
    staleTime: 10000,
  });
  const support = useSupportCases();
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [ref, choose] = useState(initial);
  const [selected, select] = useState("");
  const [evidence, attach] = useState(false);
  const [attached, setAttached] = useState<Record<string, string>>({});
  const [topic, setTopic] = useState(
    params.issue === "cancel" && initial ? (topics[2][0] as string) : "",
  );
  const [draft, setDraft] = useState({ key: "", text: "" });
  const [composing, compose] = useState(!!topic);
  const loading = support.status === "submitting";
  const key = JSON.stringify([ref, topic]);
  const text = key === draft.key ? draft.text : "";
  const focused = useIsFocused();
  const client = useQueryClient();
  const threadKey = ["support-conversation", customer?.id, selected];
  const thread = useCustomerQuery({
    queryKey: threadKey,
    enabled: focused && page === "case" && !!customer && !!selected,
    queryFn: () => readSupportConversation(selected),
    staleTime: 0,
    refetchInterval: page === "case" && focused ? 10000 : false,
    refetchIntervalInBackground: false,
  });
  const item =
    thread.data?.item ?? support.cases.find((x) => x.id === selected);
  const messages = thread.data?.messages ?? [];
  const lastId = messages[messages.length - 1]?.id ?? "0";
  const [reply, setReply] = useState<{
    id: string;
    last: string;
    text: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState("");
  const writing = useRef(false);
  const sendReply = async () => {
    if (
      writing.current ||
      !reply?.text.trim() ||
      reply.id !== selected ||
      reply.last !== lastId ||
      !thread.data?.canReply ||
      thread.isStale
    )
      return;
    writing.current = true;
    setSending(true);
    setReplyError("");
    try {
      await client.cancelQueries({ queryKey: threadKey });
      const result = await replyToSupport(selected, reply.text, reply.last);
      client.setQueryData(threadKey, result);
      setReply(null);
      void support.refresh();
    } catch {
      setReplyError(
        "Reply not confirmed. Close this sheet and check the conversation before sending again.",
      );
      void thread.refresh();
    } finally {
      writing.current = false;
      setSending(false);
    }
  };
  const orderList = orders.data ?? [];
  const current = orderList.find((o) => o.code === ref);
  const availableTopics = topics.map(([name, icon]) => {
    if (name === topics[2][0] && current && isTerminalStatus(current.status)) {
      return [
        current.status === "cancelled"
          ? "Cancellation or refund"
          : "Delivery confirmation",
        icon,
      ] as const;
    }
    return [name, icon] as const;
  });
  const filtered = orderList.filter(
    (o) =>
      filter === "All" ||
      (filter === "Active" && !isTerminalStatus(o.status)) ||
      (filter === "Cancelled" && o.status === "cancelled") ||
      (filter === "Completed" && o.status === "delivered"),
  );
  const heading = {
    color: c.foreground,
    fontSize: 24,
    lineHeight: 32,
    fontFamily: sectionHeadingFont,
  };
  const small = { color: c.muted, fontSize: 14, lineHeight: 20 };
  const section = {
    ...small,
    fontFamily: "Poppins_500Medium",
    marginTop: 12,
    marginBottom: 2,
  };
  const openTopic = (name: string) => {
    support.clearSubmitError();
    setTopic(name);
    compose(true);
  };
  const openOrder = (code: string) => {
    choose(code);
    push("topics");
  };
  const send = async () => {
    const input = supportInput(topic, text, ref);
    if (loading || !input) return;
    const created = await support.createCase(input);
    if (!created) return;
    compose(false);
    setDraft({ key: "", text: "" });
    select(created.id);
    push("case");
  };
  const reload = () => {
    if (page === "home" || page === "orders") void orders.refresh();
    if (page === "case") void thread.refresh();
    void support.refresh();
  };
  const title = {
    home: "What do you need help with?",
    orders: "All orders",
    requests: "Your requests",
    topics: "Order support",
    case: "Request details",
  }[page];
  return (
    <Screen>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 8,
            justifyContent: "space-between",
          }}
        >
          <IconButton icon="arrow-left" label="Go back" onPress={back} />
          {page !== "home" && (
            <Text
              style={{
                fontFamily: "Poppins_600SemiBold",
                color: c.foreground,
                fontSize: 16,
              }}
            >
              {title}
            </Text>
          )}
          <View style={{ width: 44 }} />
        </View>
        <ScrollView
          key={page}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 6,
            paddingBottom: 40,
            gap: 8,
          }}
          refreshControl={
            <RefreshControl
              refreshing={orders.isRefetching || support.isRefetching}
              onRefresh={reload}
            />
          }
        >
          {page === "home" && (
            <>
              <Text style={heading}>{title}</Text>
              <Text style={section}>Recent orders</Text>
            </>
          )}
          {page === "orders" && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
            >
              {filters.map((f) => (
                <TouchableOpacity
                  key={f}
                  accessibilityRole="button"
                  accessibilityState={{ selected: f === filter }}
                  onPress={() => setFilter(f)}
                  style={{
                    paddingHorizontal: 16,
                    minHeight: 44,
                    borderRadius: 24,
                    justifyContent: "center",
                    backgroundColor: filter === f ? c.primary : c.surfaceRaised,
                  }}
                >
                  <Text
                    style={{
                      color: f === filter ? c.brandNavy : c.foreground,
                      fontFamily: "Poppins_600SemiBold",
                    }}
                  >
                    {f}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          {(page === "home" || page === "orders") && (
            <>
              {orders.status === "loading" ? <ListSkeleton count={3} /> : null}
              {!!orders.errorMessage && (
                <Row
                  icon="refresh"
                  title="Retry orders"
                  detail={orders.errorMessage}
                  onPress={() => void orders.refresh()}
                />
              )}
              {(page === "home" ? orderList.slice(0, 3) : filtered).map(
                (o, i) => {
                  const day = (v?: string) =>
                    v && Number.isFinite(Date.parse(v))
                      ? new Date(v).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "";
                  const date = day(o.updatedAt);
                  return (
                    <View key={o.id}>
                      {page === "orders" &&
                        !!date &&
                        date !== day(filtered[i - 1]?.updatedAt) && (
                          <Text style={[section, { marginBottom: 8 }]}>
                            {date}
                          </Text>
                        )}
                      <Row
                        icon={
                          o.service === "local"
                            ? "bike-fast"
                            : o.service === "import"
                              ? "airplane"
                              : "truck-outline"
                        }
                        accent
                        chat
                        title={labels[o.service] + "  \u00b7  " + o.code}
                        detail={orderSubtitle(o)}
                        alert={o.status === "cancelled"}
                        onPress={() => openOrder(o.code)}
                      />
                    </View>
                  );
                },
              )}
              {orders.status === "success" &&
                !orders.errorMessage &&
                !(page === "home" ? orderList : filtered).length && (
                  <Text style={small}>
                    {page === "home"
                      ? "No orders yet. You can still ask us a question."
                      : "No orders in this group."}
                  </Text>
                )}
            </>
          )}
          {page === "home" && (
            <>
              {!!orderList.length && (
                <Row
                  icon="format-list-bulleted"
                  title="All orders"
                  onPress={() => push("orders")}
                />
              )}
              <Text style={section}>Support</Text>
              <Row
                icon="message-text-outline"
                title="Your requests"
                detail={
                  support.cases.length
                    ? support.cases.filter((x) => x.status !== "resolved")
                        .length + " open"
                    : undefined
                }
                onPress={() => push("requests")}
              />
              <Row
                icon="credit-card-outline"
                title="Bills and payments"
                onPress={() => {
                  choose("");
                  openTopic("Bill or payment");
                }}
              />
              <Row
                icon="headset"
                title="Other questions"
                onPress={() => {
                  choose("");
                  openTopic("Other support");
                }}
              />
            </>
          )}
          {page === "topics" && (
            <>
              <View style={{ gap: 4, paddingVertical: 10 }}>
                <Text selectable style={heading}>
                  {ref}
                </Text>
                {current && <Text style={small}>{orderSubtitle(current)}</Text>}
              </View>
              <Text style={section}>What happened?</Text>
              {availableTopics.map(([name, icon]) => (
                <Row
                  key={name}
                  icon={icon}
                  title={name}
                  onPress={() => openTopic(name)}
                />
              ))}
            </>
          )}
          {(page === "requests" || page === "case") && !!support.queryError && (
            <Row
              icon="refresh"
              title="Retry requests"
              detail={support.queryError}
              onPress={() => void support.refresh()}
            />
          )}
          {page === "requests" && (
            <>
              {support.status === "loading" && <ListSkeleton />}
              {support.cases.map((entry) => (
                <Row
                  key={entry.id}
                  icon="message-text-outline"
                  title={entry.title}
                  detail={[
                    supportStatusLabel(entry.status),
                    entry.shipmentReference,
                    entry.updatedAt,
                    entry.detail,
                  ]
                    .filter(Boolean)
                    .join("  \u00b7  ")}
                  onPress={() => {
                    select(entry.id);
                    push("case");
                  }}
                />
              ))}
              {!support.cases.length && support.status === "success" && (
                <Text style={small}>No support requests yet.</Text>
              )}
              <PrimaryButton
                icon="plus"
                label="New request"
                onPress={() => setStack(["home"])}
              />
            </>
          )}
          {page === "case" && item && (
            <>
              <Text style={heading}>{item.title}</Text>
              {item.shipmentReference && (
                <Text selectable style={small}>
                  {item.shipmentReference}
                </Text>
              )}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <StatusBadge
                  label={supportStatusLabel(item.status)}
                  tone={supportStatusTone(item.status)}
                />
                <Text style={small}>{item.updatedAt}</Text>
              </View>
              <Text style={section}>Your message</Text>
              <View
                style={{
                  backgroundColor: c.surfaceRaised,
                  padding: 16,
                  borderRadius: 20,
                }}
              >
                <Text
                  selectable
                  style={{ fontSize: 16, color: c.foreground, lineHeight: 24 }}
                >
                  {item.detail}
                </Text>
              </View>
              {item.events.map((e, i) => (
                <View key={i} style={{ gap: 4, paddingVertical: 10 }}>
                  <Text
                    style={{
                      fontFamily: "Poppins_600SemiBold",
                      color: c.foreground,
                    }}
                  >
                    {e.label}
                  </Text>
                  <Text style={small}>{e.detail}</Text>
                  <Text style={small}>{e.time}</Text>
                </View>
              ))}
              {messages.map((msg) => {
                const mine = msg.sender === "customer";
                const time = Number.isFinite(Date.parse(msg.time))
                  ? new Date(msg.time).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "";
                return (
                  <View
                    key={msg.id}
                    style={{
                      alignSelf: mine ? "flex-end" : "flex-start",
                      backgroundColor: mine ? c.primary : c.surfaceRaised,
                      borderRadius: 20,
                      padding: 14,
                      maxWidth: "90%",
                      gap: 5,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Poppins_600SemiBold",
                        fontSize: 13,
                        color: mine ? c.brandNavy : c.foreground,
                      }}
                    >
                      {mine ? "You" : "NWC Support"}
                    </Text>
                    <Text
                      selectable
                      style={{
                        fontSize: 16,
                        lineHeight: 23,
                        color: mine ? c.primaryInk : c.foreground,
                      }}
                    >
                      {msg.body}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: mine ? c.brandNavy : c.muted,
                      }}
                    >
                      {time}
                    </Text>
                  </View>
                );
              })}
              {thread.errorMessage ? (
                <Row
                  icon="refresh"
                  title="Retry conversation"
                  onPress={() => void thread.refresh()}
                />
              ) : null}
              {thread.data?.canReply && (
                <PrimaryButton
                  label="Reply"
                  icon="message-outline"
                  disabled={thread.isStale}
                  onPress={() => {
                    setReplyError("");
                    setReply({ id: selected, last: lastId, text: "" });
                  }}
                />
              )}
              <Row
                title="Add attachment"
                detail={
                  attached[item.id] ||
                  (item.attachmentFileIds?.length
                    ? item.attachmentFileIds.length + " attached"
                    : undefined)
                }
                icon="paperclip"
                onPress={() => attach(true)}
              />
            </>
          )}
        </ScrollView>
        {reply && reply.id === selected && page === "case" && (
          <DeliverySheet
            height={390}
            title="Reply to support"
            onClose={() => {
              if (!sending) setReply(null);
            }}
            footer={
              <PrimaryButton
                loading={sending}
                label="Send reply"
                disabled={
                  sending ||
                  !reply.text.trim() ||
                  !!replyError ||
                  reply.last !== lastId ||
                  thread.isStale ||
                  !thread.data?.canReply
                }
                onPress={() => void sendReply()}
              />
            }
          >
            <TextInput
              accessibilityLabel="Your reply"
              multiline
              editable={!sending}
              value={reply.text}
              onChangeText={(text) => setReply({ ...reply, text })}
              maxLength={4000}
              placeholder="Write a message"
              placeholderTextColor={c.muted}
              style={{
                backgroundColor: c.surfaceRaised,
                padding: 16,
                borderRadius: 20,
                minHeight: 110,
                maxHeight: 170,
                textAlignVertical: "top",
                fontSize: 16,
                color: c.foreground,
              }}
            />
            {!!replyError && (
              <Text accessibilityRole="alert" style={{ color: c.error }}>
                {replyError}
              </Text>
            )}
            {!replyError &&
              (reply.last !== lastId ||
                !thread.data?.canReply ||
                thread.isStale) && (
                <Text style={small}>
                  This request changed. Review the latest messages before
                  replying.
                </Text>
              )}
          </DeliverySheet>
        )}
        {composing && (
          <DeliverySheet
            height={410}
            title={topic || "Support"}
            onClose={() => {
              if (!loading) compose(false);
            }}
            footer={
              <PrimaryButton
                label="Submit request"
                loading={loading}
                disabled={loading || !supportInput(topic, text, ref)}
                onPress={() => void send()}
              />
            }
          >
            {!!ref && <Text style={small}>Order {ref}</Text>}
            <TextInput
              accessibilityLabel="Request details"
              placeholder="Tell us what happened"
              placeholderTextColor={c.muted}
              multiline
              maxLength={4000}
              editable={!loading}
              value={text}
              onChangeText={(value) => setDraft({ key, text: value })}
              style={{
                minHeight: 110,
                maxHeight: 170,
                borderRadius: 20,
                padding: 16,
                fontSize: 16,
                lineHeight: 23,
                textAlignVertical: "top",
                backgroundColor: c.surfaceRaised,
                color: c.foreground,
              }}
            />
            <Text style={small}>
              {text.trim().length < 10
                ? "At least 10 characters"
                : "You can attach a file after submitting."}
            </Text>
            {!!support.submitError && (
              <Text accessibilityRole="alert" style={{ color: c.error }}>
                {support.submitError}
              </Text>
            )}
          </DeliverySheet>
        )}
        <EvidenceAttachmentDrawer
          visible={evidence}
          caseId={item?.id}
          caseTitle={item?.title ?? "Support"}
          onDismiss={() => attach(false)}
          onAttached={(name) => {
            if (item) setAttached((old) => ({ ...old, [item.id]: name }));
            void support.refresh();
          }}
        />
      </View>
    </Screen>
  );
}
