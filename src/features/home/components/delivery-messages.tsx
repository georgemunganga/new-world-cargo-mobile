import { ConnectionNotice } from "@/src/shared/ui/connection-notice";
import { hasDeliveryMessages } from "../message-availability";
import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { SafeAreaView } from "react-native-safe-area-context";
import { customerConversations } from "@/src/infrastructure/laravel/customer-conversations";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
type Chat = Awaited<ReturnType<typeof customerConversations>>;
type Inbox = Awaited<ReturnType<Chat["list"]>>;
type Snapshot = ReturnType<ReturnType<Chat["thread"]>["snapshot"]>;
type Failure = { status?: number; retryAt?: number };

export function DeliveryMessages({
  open = customerConversations,
  role = "customer",
}: {
  open?: typeof customerConversations;
  role?: string;
}) {
  const { background: bg, foreground: ink, muted, border } = useNwcColors();
  const [available, setAvailable] = useState(false);
  const [visible, show] = useState(false);
  const [id, select] = useState<number | null>(null);
  const [inbox, list] = useState<Inbox>();
  const [older, append] = useState<Inbox>();
  const [history, display] = useState<Snapshot | null>(null);
  const [notice, notify] = useState("");
  const [busy, working] = useState(false);
  const [body, edit] = useState("");
  const [attempt, reload] = useState(0);
  const chat = useRef<Chat | null>(null);
  const watcher = useRef<ReturnType<Chat["watch"]> | null>(null);
  const epoch = useRef(0);
  const locked = useRef(false);
  const [blocked, block] = useState(false);
  const [cooldown, wait] = useState(0);
  useEffect(
    () => () => {
      chat.current?.dispose();
      chat.current = null;
    },
    [open],
  );
  function invalidate() {
    setAvailable(false);
    send(null);
    chat.current?.dispose();
    chat.current = null;
    display(null);
    list(undefined);
    append(undefined);
    edit("");
    block(true);
    notify("Access changed. Reopen messages to verify your session.");
  }
  function failure(error: Failure) {
    if ([401, 403, 419].includes(error.status || 0)) return invalidate();
    send(null);
    if (error.status === 404) {
      chat.current?.dispose();
      chat.current = null;
      list(undefined);
      append(undefined);
      display(null);
      edit("");
      block(true);
      notify("This conversation is no longer available.");
      return;
    }
    if (error.status === 429) wait(error.retryAt || Date.now() + 60000);
    notify(
      error.status === 429
        ? "Please wait before refreshing."
        : "Could not update messages. Refresh to check the latest status.",
    );
  }
  useEffect(() => {
    let check = 0;
    const current = ++epoch.current;
    let stopped = false;
    const cancelled = () => stopped;
    async function start() {
      // The session outlives a watch so an uncertain send keeps its original key.
      if (!chat.current) {
        let instance: Chat | undefined;
        const session = await open(
          () => cancelled() && (!instance || chat.current !== instance),
        );
        instance = session;
        if (stopped) {
          session.dispose();
          return;
        }
        chat.current = session;
      }
      watcher.current = chat.current.watch(
        id,
        (update) => {
          if (current !== epoch.current) return;
          if (!visible) {
            const version = ++check;
            const active = () =>
              !stopped && current === epoch.current && version === check;
            void hasDeliveryMessages(update.inbox, chat.current!.list, active)
              .then((found) => {
                if (active()) setAvailable(found);
              })
              .catch(() => {
                if (active()) setAvailable(false);
              });
            return;
          }
          list(update.inbox);
          display(update.history);
          notify("");
          wait(0);
        },
        (error) => {
          if (current !== epoch.current) return;
          check++;
          if (!visible) setAvailable(false);
          failure(error);
        },
      );
    }
    start().catch(() => {
      if (!stopped) invalidate();
    });
    return () => {
      stopped = true;
      epoch.current++;
      watcher.current?.stop();
      watcher.current = null;
    };
  }, [visible, id, attempt, open]);
  function navigate(next: number | null, showing = true) {
    if (locked.current) return;
    send(null);
    watcher.current?.stop();
    epoch.current++;
    edit("");
    notify("");
    display(null);
    select(next);
    show(showing);
    block(false);
    if (!showing) {
      list(undefined);
      append(undefined);
    }
  }
  async function perform(
    action: "older" | "message" | "escalate" | "retry" | "read",
    receipt?: string,
  ) {
    const session = chat.current;
    if (
      !session ||
      locked.current ||
      Date.now() < cooldown ||
      AppState.currentState !== "active"
    )
      return;
    const current = epoch.current;
    locked.current = true;
    working(true);
    try {
      if (action === "older") {
        const before = (older || inbox)?.nextBefore;
        if (!before) return;
        const page = await session.list(before);
        if (current === epoch.current)
          append({ ...page, items: [...(older?.items || []), ...page.items] });
        return;
      }
      if (!id) return;
      const thread = session.thread(id);
      if (action === "read" && receipt) await thread.acknowledge([receipt]);
      else if (action === "retry") await thread.retry();
      else if (action === "message" || action === "escalate")
        await thread.send(action, body);
      if (current !== epoch.current) return;
      if (action !== "read") edit("");
      display(thread.snapshot());
      notify("");
      watcher.current?.refresh();
    } catch (e) {
      if (current !== epoch.current) return;
      const error = e as Failure;
      failure(error);
      if (chat.current === session && id) {
        const snap = session.thread(id).snapshot();
        display(snap);
        if (!error.status && !snap.canRetry)
          notify(
            "Check your message. Leave out codes, links and contact details, then refresh.",
          );
        if ([409, 422].includes(error.status || 0)) {
          display(null);
          watcher.current?.resume();
        }
      }
    } finally {
      locked.current = false;
      working(false);
    }
  }
  const [confirmation, send] = useState<
    "message" | "escalate" | "retry" | null
  >(null);
  const confirmationLabel =
    confirmation === "escalate"
      ? "Request dispatch review"
      : confirmation === "retry"
        ? "Retry original send"
        : "Send message";
  const text = { color: ink, fontSize: 16, lineHeight: 23 };
  const small = { color: muted, fontSize: 13, lineHeight: 19 };
  const button = (label: string, press: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={press}
      style={({ pressed }) => ({
        opacity: disabled || busy || pressed ? 0.5 : 1,
        minHeight: 46,
        justifyContent: "center",
        paddingHorizontal: 12,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: border,
      })}
    >
      <Text style={{ ...text, fontWeight: "600", textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
  const support = history?.support;
  const back = () => navigate(null, !!id && !blocked);
  const rows = [
    ...(inbox?.items || []),
    ...(older?.items || []).filter(
      (row) =>
        !inbox?.items.some((item) => item.assignmentId === row.assignmentId),
    ),
  ];
  return (
    <>
      {available && button("Delivery messages", () => navigate(null))}
      {visible && (
        <Modal visible onRequestClose={back} animationType="slide">
          <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: 14,
                }}
              >
                {button(id && !blocked ? "Back" : "Close", back)}
                <Text style={{ ...text, fontWeight: "700" }}>
                  {id ? "Job #" + id : "Messages"}
                </Text>
                {!blocked &&
                  button("Refresh", () => {
                    if (Date.now() >= cooldown) reload((n) => n + 1);
                  })}
              </View>
              {confirmation ? (
                <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
                  <Text
                    accessibilityRole="header"
                    style={{ ...text, fontWeight: "700" }}
                  >
                    {confirmationLabel}?
                  </Text>
                  <Text style={small}>
                    Shared with Customer, Agent, Driver and Dispatch.
                  </Text>
                  {confirmation !== "retry" && (
                    <Text style={text}>{body.trim()}</Text>
                  )}
                  {button(
                    confirmationLabel,
                    () => {
                      send(null);
                      void perform(confirmation);
                    },
                    confirmation === "retry"
                      ? !history?.canRetry
                      : !history?.assignment?.canSend ||
                          history.hasMore ||
                          (confirmation === "escalate" &&
                            !!support &&
                            support.status !== "resolved"),
                  )}
                  {button("Cancel", () => send(null))}
                </ScrollView>
              ) : (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ padding: 16, gap: 14 }}
                >
                  {notice ? (
                    <Text accessibilityLiveRegion="polite" style={text}>
                      {notice}
                    </Text>
                  ) : null}
                  {!notice && (!inbox || (id && !history)) ? (
                    <Text style={small}>Loading messages…</Text>
                  ) : null}
                  {!id && inbox && (
                    <>
                      {!rows.length && (
                        <Text style={text}>No delivery conversations yet.</Text>
                      )}
                      {rows.map((row) => (
                        <View key={row.assignmentId}>
                          {button(
                            "Shipment #" +
                              row.shipmentId +
                              " · Job #" +
                              row.assignmentId +
                              (row.unreadCount
                                ? " · " + row.unreadCount + " unread"
                                : ""),
                            () => navigate(row.assignmentId),
                          )}
                        </View>
                      ))}
                      {(older || inbox).hasMore &&
                        button("Older deliveries", () => void perform("older"))}
                    </>
                  )}
                  {id && history && (
                    <>
                      <Text style={small}>
                        Shared with Customer, Agent, Driver and Dispatch. Keep
                        payment details, locations and private codes out of
                        messages.
                      </Text>
                      {support && (
                        <Text style={text}>
                          Dispatch review · {support.status} ·{" "}
                          {support.status === "resolved"
                            ? support.closureReceipt
                            : support.overdue
                              ? "Overdue"
                              : new Date(support.reviewBy).toLocaleString()}
                        </Text>
                      )}
                      {!history.messages.length && (
                        <Text style={small}>No messages yet.</Text>
                      )}
                      {history.messages.map((message) => (
                        <View
                          key={message.id}
                          style={{
                            gap: 5,
                            padding: 12,
                            borderRadius: 16,
                            borderWidth: 1,
                            borderColor: border,
                            maxWidth: "92%",
                            alignSelf:
                              message.actor === role
                                ? "flex-end"
                                : "flex-start",
                          }}
                        >
                          <Text style={small}>
                            {message.actor} ·{" "}
                            {new Date(message.occurredAt).toLocaleString()}
                          </Text>
                          <Text style={text}>
                            {message.unavailable
                              ? "Message unavailable"
                              : message.body || message.action}
                          </Text>
                          {message.unread &&
                            !message.unavailable &&
                            message.body &&
                            message.actor !== role &&
                            button(
                              "Mark read",
                              () => void perform("read", message.receipt),
                            )}
                        </View>
                      ))}
                      {history.hasMore ? (
                        <Text style={small}>Loading more messages…</Text>
                      ) : history.canRetry ? (
                        <>
                          <Text style={text}>
                            Send unverified. Check the history before retrying
                            the original message.
                          </Text>
                          {button("Retry original send", () => send("retry"))}
                        </>
                      ) : history.assignment?.canSend ? (
                        <>
                          <TextInput
                            accessibilityLabel="Delivery message"
                            placeholder="Write a delivery update"
                            placeholderTextColor={muted}
                            multiline
                            maxLength={500}
                            value={body}
                            onChangeText={edit}
                            editable={!busy}
                            style={{
                              ...text,
                              borderWidth: 1,
                              borderColor: border,
                              borderRadius: 14,
                              minHeight: 54,
                              padding: 12,
                            }}
                          />
                          {button("Send", () => send("message"), !body.trim())}
                          {(!support || support.status === "resolved") &&
                            button(
                              "Request dispatch review",
                              () => send("escalate"),
                              !body.trim(),
                            )}
                        </>
                      ) : (
                        <Text style={small}>
                          This conversation is read-only.
                        </Text>
                      )}
                    </>
                  )}
                </ScrollView>
              )}
            </KeyboardAvoidingView>
          </SafeAreaView>
          <ConnectionNotice />
        </Modal>
      )}
    </>
  );
}
