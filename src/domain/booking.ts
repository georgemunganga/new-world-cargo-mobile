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

export type BookingDraftIdentity = {id:string;ownerClientId:string;revision:number};
export type BookingRecoveryStatus =
  | {state:"none"|"legacy"|"unknown"|"deleted"}
  | {state:"draft";draft:BookingDraftIdentity}
  | {state:"received";result:BookingSubmissionResult};

export type BookingSubmissionInput = {
  sourceDraft?: BookingDraftIdentity;
  isActive?: ()=>boolean;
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
