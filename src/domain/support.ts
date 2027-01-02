export type SupportCaseStatus = "open" | "waiting" | "resolved";

export type SupportCaseEvent = {
  label: string;
  detail: string;
  time: string;
};

export type SupportCase = {
  id: string;
  title: string;
  shipmentReference?: string;
  detail: string;
  status: SupportCaseStatus;
  updatedAt: string;
  events: SupportCaseEvent[];
  attachmentFileIds?: string[];
};

export type CreateSupportCaseInput = {
  topic: string;
  detail: string;
  shipmentReference?: string;
  invoiceReference?: string;
};

export function supportStatusLabel(status: SupportCaseStatus) {
  return { open: "Open", waiting: "Waiting", resolved: "Resolved" }[status];
}

export function supportStatusTone(status: SupportCaseStatus) {
  return {
    open: "warning" as const,
    waiting: "info" as const,
    resolved: "success" as const,
  }[status];
}

export function supportInput(
  topic: string,
  message: string,
  reference?: string,
): CreateSupportCaseInput | null {
  const detail = message.trim();
  if (!topic.trim() || detail.length < 10 || detail.length > 4000) return null;
  return reference
    ? { topic, detail, shipmentReference: reference }
    : { topic, detail };
}

export type SupportMessage = {
  id: string;
  sender: "support" | "customer";
  body: string;
  time: string;
};
export type SupportConversation = {
  item: SupportCase;
  messages: SupportMessage[];
  canReply: boolean;
};
