export type BookingService = "import" | "intercity" | "local" | "custom";

export type BookingDraftSummary = {
  id: string;
  service: BookingService;
  title: string;
  progressLabel: string;
  updatedAt: string;
  payload?: unknown;
  revision?: number;
  ownerClientId?: string;
};

export type BookingSubmissionInput = {
  customerId?: string;
  service: BookingService;
  draft: unknown;
};

export type BookingSubmissionResult = {
  confirmationCode?: string;
  id: string;
  reference: string;
  service: BookingService;
  status: "received" | "quote_pending" | "confirmed";
  message: string;
};
