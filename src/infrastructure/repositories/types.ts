import type {
  AuthSession,
  ChangePasswordInput,
  OtpChallenge,
  PasswordResetInput,
  PasswordResetRequestInput,
  RegisterCustomerInput,
  SignInInput,
  VerifyOtpInput,
} from "@/src/domain/auth";
import type { CustomerProfile } from "@/src/domain/customer";
import type {
  ConfirmInvoicePaymentInput,
  ConfirmInvoicePaymentResult,
  InvoicePaymentSession,
  CustomerInvoice,
  PaymentMethod,
  SavedPaymentMethod,
  WalletSnapshot,
} from "@/src/domain/billing";
import type {
  BookingDraftSummary,
  BookingService,
  BookingRecoveryStatus,
  BookingSubmissionInput,
  BookingSubmissionResult,
} from "@/src/domain/booking";
import type { AccountSettingsSnapshot } from "@/src/domain/account-settings";
import type { Pickup } from "@/src/domain/pickup";
import type {
  ReturnRequest,
  SubmitReturnRequestInput,
} from "@/src/domain/return-request";
import type { CustomerShipment, ShipmentAction } from "@/src/domain/shipment";
import type { CreateSupportCaseInput, SupportCase } from "@/src/domain/support";
import type { TrackingResult } from "@/src/domain/tracking";
import type { UploadedDocument, UploadFile } from "@/src/domain/upload";
import type {
  AddressBookItem,
  AddressBookKind,
} from "@/src/domain/address-book";
import type {
  CustomerNotification,
  NotificationPreferenceSnapshot,
  NotificationPreferences,
} from "@/src/domain/notifications";

export type AuthRepository = {
  signIn(input: SignInInput): Promise<AuthSession>;
  register(input: RegisterCustomerInput): Promise<OtpChallenge>;
  verifyOtp(input: VerifyOtpInput): Promise<AuthSession>;
  requestPasswordReset(input: PasswordResetRequestInput): Promise<OtpChallenge>;
  resetPassword(input: PasswordResetInput): Promise<void>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  resendOtp(challengeId: string): Promise<OtpChallenge>;
  restoreSession(): Promise<AuthSession | null>;
  signOut(): Promise<void>;
};

export type CustomerRepository = {
  getProfile(): Promise<CustomerProfile>;
  updateProfile(
    input: Partial<
      Pick<CustomerProfile, "name" | "phone" | "email" | "city" | "avatarUrl">
    >,
  ): Promise<CustomerProfile>;
};

export type ShipmentRepository = {
  listShipments(): Promise<CustomerShipment[]>;
  getShipment(id: string): Promise<CustomerShipment | null>;
  /** Server validates against allowedActions and 409s if not permitted. */
  performAction(id: string, action: ShipmentAction, expectedRevision?: number): Promise<CustomerShipment>;
};

export type TrackingRepository = {
  trackByCode(code: string): Promise<TrackingResult>;
};

export type BillingRepository = {
  shipmentBalance?: (id:string,prepare?:boolean)=>Promise<import("@/src/domain/shipment-payment").ShipmentBalance>;
  reviewInvoice?: (id:string)=>Promise<import("@/src/domain/shipment-payment").PaymentReview>;
  listInvoices(): Promise<CustomerInvoice[]>;
  getInvoice(id: string): Promise<CustomerInvoice | null>;
};

export type BillingActionsRepository = {
  hasInvoiceAttempt?(invoiceId: string, session?: InvoicePaymentSession): Promise<boolean>;
  listPaymentMethods(): Promise<SavedPaymentMethod[]>;
  savePaymentMethod(
    method: Exclude<PaymentMethod, "wallet">,
    details?: import("@/src/domain/billing").MobileMoneyDetails,
  ): Promise<SavedPaymentMethod>;
  removePaymentMethod(methodId: string): Promise<void>;
  setDefaultPaymentMethod(methodId: string): Promise<SavedPaymentMethod[]>;
  getWallet(): Promise<WalletSnapshot>;
  topUpWallet(
    amount: number,
    details?: import("@/src/domain/billing").MobileMoneyDetails,
    depositId?: string,
    requestId?: string,
  ): Promise<import("@/src/domain/billing").WalletTopUpResult>;
  confirmInvoicePayment(
    input: ConfirmInvoicePaymentInput,
  ): Promise<ConfirmInvoicePaymentResult>;
  setInvoiceReminder(invoiceId: string, enabled: boolean): Promise<void>;
  disputeInvoice(invoiceId: string): Promise<CustomerInvoice["resolution"]>;
};

export type BookingRepository = {
  listDrafts(): Promise<BookingDraftSummary[]>;
  /** Persists an unfinished booking so it survives leaving the flow. */
  saveDraft(input: BookingSubmissionInput): Promise<BookingDraftSummary>;
  getDraft?(id: string, ownerClientId: string): Promise<BookingDraftSummary>;
  deleteDraft?(id: string, revision?: number): Promise<void>;
  pendingSubmissions?(customerId:string,isActive?:()=>boolean):Promise<BookingService[]>;
  checkSubmission?(input:{customerId:string;service:BookingService;isActive?:()=>boolean}):Promise<BookingRecoveryStatus>;
  acknowledgeSubmission?(input:{customerId:string;service:BookingService;isActive?:()=>boolean},receiptId:string):Promise<boolean>;
  submitBooking(
    input: BookingSubmissionInput,
  ): Promise<BookingSubmissionResult>;
};

export type AddressBookRepository = {
  listRecipients(): Promise<AddressBookItem[]>;
  listSavedPlaces(): Promise<AddressBookItem[]>;
  saveDirectoryItem(
    kind: AddressBookKind,
    item: Omit<AddressBookItem, "id"> & { id?: string },
  ): Promise<AddressBookItem>;
  removeDirectoryItem(kind: AddressBookKind, id: string): Promise<void>;
};

export type SupportRepository = {
  listCases(): Promise<SupportCase[]>;
  createCase(input: CreateSupportCaseInput): Promise<SupportCase>;
  attachEvidence(caseId: string, fileId: string): Promise<SupportCase>;
};

export type ReturnRequestRepository = {
  listRequests(): Promise<ReturnRequest[]>;
  submitReturn(input: SubmitReturnRequestInput): Promise<ReturnRequest>;
};

export type PickupRepository = {
  listPickups(): Promise<Pickup[]>;
  reschedulePickup(shipmentId: string, slotId: string): Promise<Pickup | null>;
  cancelPickup(shipmentId: string): Promise<Pickup | null>;
  requestPickupHelp(shipmentId: string): Promise<Pickup | null>;
  restorePickup(shipmentId: string): Promise<Pickup | null>;
};

export type AccountSettingsRepository = {
  getSettings(): Promise<AccountSettingsSnapshot>;
  revokeDevice(id: string): Promise<AccountSettingsSnapshot>;
  setMarketingEnabled(enabled: boolean): Promise<AccountSettingsSnapshot>;
  requestDataExport(): Promise<AccountSettingsSnapshot>;
  requestAccountDeletion(): Promise<AccountSettingsSnapshot>;
};

export type NotificationPreferencesRepository = {
  getPreferences(): Promise<NotificationPreferenceSnapshot>;
  updatePreferences(
    input: Partial<NotificationPreferences>,
  ): Promise<NotificationPreferenceSnapshot>;
  registerPushToken(): Promise<NotificationPreferenceSnapshot>;
  revokePushToken(): Promise<void>;
};

export type NotificationsRepository = {
  listNotifications(): Promise<CustomerNotification[]>;
  markRead(id: string): Promise<CustomerNotification | null>;
  markAllRead(): Promise<void>;
};

export type UploadRepository = {
  uploadFile(file: UploadFile, purpose?: string): Promise<UploadedDocument>;
  uploadProfilePhoto(file: UploadFile): Promise<UploadedDocument>;
};
