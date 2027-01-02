import { apiClient } from "@/src/infrastructure/api/client";
import type {
  SupportCase,
  SupportCaseStatus,
  SupportMessage,
  SupportConversation,
} from "@/src/domain/support";
import type { SupportRepository } from "@/src/infrastructure/repositories/types";

type LaravelSupportEventResponse = {
  label?: string;
  title?: string;
  detail?: string;
  message?: string;
  time?: string;
  created_at?: string;
};

type LaravelSupportCaseResponse = {
  id?: string | number;
  subject?: string;
  shipmentNumber?: string | null;
  category?: string;
  title?: string;
  topic?: string;
  detail?: string;
  message?: string;
  status?: string;
  updatedAt?: string;
  createdAt?: string;
  displayCreatedAt?: string;
  updated_at?: string;
  events?: LaravelSupportEventResponse[];
  timeline?: LaravelSupportEventResponse[];
  attachmentFileId?: string | null;
  attachmentFileIds?: string[];
};

function normalizeStatus(status?: string): SupportCaseStatus {
  if (status === "resolved" || status === "closed") return "resolved";
  if (status === "in_review" || status === "waiting" || status === "pending")
    return "waiting";
  return "open";
}

export function mapSupportCase(raw: LaravelSupportCaseResponse): SupportCase {
  const events = raw.events ?? raw.timeline ?? [];
  return {
    id: String(raw.id ?? raw.title ?? raw.topic ?? ""),
    ...(raw.shipmentNumber ? { shipmentReference: raw.shipmentNumber } : {}),
    title: raw.title ?? raw.subject ?? raw.topic ?? "Support request",
    detail: raw.detail ?? raw.message ?? "Newworld Cargo support request",
    status: normalizeStatus(raw.status),
    updatedAt:
      raw.updatedAt ??
      raw.updated_at ??
      raw.displayCreatedAt ??
      raw.createdAt ??
      "Recently",
    events: events.map((event) => ({
      label: event.label ?? event.title ?? "Support update",
      detail: event.detail ?? event.message ?? "Update received.",
      time: event.time ?? event.created_at ?? "Recently",
    })),
    attachmentFileIds:
      raw.attachmentFileIds ??
      (raw.attachmentFileId ? [raw.attachmentFileId] : []),
  };
}

export const laravelSupportRepository: SupportRepository = {
  async listCases() {
    const response = await apiClient.get<{
      data: LaravelSupportCaseResponse[];
    }>("/api/v1/support/cases");
    return response.data.map(mapSupportCase);
  },
  async createCase(input) {
    const response = await apiClient.post<{ data: LaravelSupportCaseResponse }>(
      "/api/v1/support/cases",
      {
        category: "customer-support",
        subject: input.topic,
        detail: input.detail,
        shipmentNumber: input.shipmentReference ?? input.invoiceReference,
      },
    );
    return mapSupportCase(response.data);
  },
  async attachEvidence(caseId, fileId) {
    const response = await apiClient.post<{ data: LaravelSupportCaseResponse }>(
      `/api/v1/support/cases/${encodeURIComponent(caseId)}/evidence`,
      {
        fileId,
      },
    );
    return mapSupportCase(response.data);
  },
};

type ConversationData = LaravelSupportCaseResponse & {
  messages?: SupportMessage[];
  canReply?: boolean;
};
function casePath(id: string) {
  if (!/^[1-9]\d*$/.test(id)) throw Error("Invalid request number");
  return "/api/v1/support/cases/" + id;
}
function conversation(id: string, data: ConversationData): SupportConversation {
  if (String(data?.id) !== id) throw Error("Unexpected support request");
  const messages = data.messages ?? [];
  if (
    !Array.isArray(messages) ||
    messages.some(
      (m) =>
        !m ||
        typeof m.body !== "string" ||
        typeof m.time !== "string" ||
        !["support", "customer"].includes(m.sender) ||
        !/^[1-9]\d*$/.test(m.id),
    )
  )
    throw Error("Invalid conversation");
  const item = mapSupportCase(data);
  return {
    item,
    messages,
    canReply:
      data.canReply === true &&
      Array.isArray(data.messages) &&
      item.status !== "resolved",
  };
}
export async function readSupportConversation(id: string) {
  const { data } = await apiClient.get<{ data: ConversationData }>(
    casePath(id),
  );
  return conversation(id, data);
}
export async function replyToSupport(
  id: string,
  text: string,
  lastMessageId: string,
) {
  const body = text.trim();
  if (!body || body.length > 4000 || !/^(0|[1-9]\d*)$/.test(lastMessageId))
    throw Error("Invalid message");
  const { data } = await apiClient.post<{ data: ConversationData }>(
    casePath(id) + "/messages",
    { body, lastMessageId },
  );
  const result = conversation(id, data);
  const previous =
    lastMessageId === "0"
      ? -1
      : result.messages.findIndex((m) => m.id === lastMessageId);
  const sent = result.messages[previous + 1];
  if (
    (lastMessageId !== "0" && previous === -1) ||
    sent?.sender !== "customer" ||
    sent.body !== body
  )
    throw Error("Reply not confirmed");
  return result;
}
