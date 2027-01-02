import { customInstructions } from "@/src/domain/booking/custom-route";
import { bookingIssues, objectValue } from "@/src/domain/booking/booking-validation";
import { bookingPhone } from "@/src/domain/auth/auth-flow";
import { MobileApiError } from "@/src/infrastructure/api/errors";
import { legacyLocalSubmission } from "./local-submission";
import { createBookingSubmissionRecovery } from "./booking-submission-recovery";
import { bookingSubmissionStore } from "@/src/infrastructure/storage/booking-submission-store";
import { mobileEnv } from "@/src/infrastructure/config/env";
import { uuid } from "expo-modules-core";
import { apiClient } from "@/src/infrastructure/api/client";
import {
  bookingQuoteRequestFromDraft,
  requireReviewedQuote,
} from "@/src/infrastructure/laravel/booking-pricing";
import type {
  BookingDraftSummary,
  BookingService,
} from "@/src/domain/booking";
import type { BookingRepository } from "@/src/infrastructure/repositories/types";
import type {
  Address,
  BookingCargoAttachment,
  PersonContact,
} from "@/src/domain/cargo";
import { laravelUploadRepository } from "./laravel-upload-adapter";


type LaravelDraftResponse = {
  id: string | number;
  status?: string;
  customerId?: string | number;
  payload?: {
    service?: BookingDraftSummary["service"];
    title?: string;
    progressLabel?: string;
    form?: Record<string, unknown>;
    draft?: unknown;
    cargoRows?: unknown[];
  };
  updatedAt?: string;
  createdAt?: string;
  revision?: number;
};

function mapDraft(raw: LaravelDraftResponse): BookingDraftSummary {
  const service = raw.payload?.service ?? "custom";
  const form = raw.payload?.form ?? {};
  const route = [form.pickup, form.destination].filter(Boolean).join(" → ");
  return {
    id: String(raw.id),
    service,
    title:
      raw.payload?.title ??
      (route ||
        `${service[0].toUpperCase()}${service.slice(1)} shipment draft`),
    progressLabel:
      raw.payload?.progressLabel ??
      (raw.status === "quoted" ? "Quote ready" : "Draft in progress"),
    updatedAt: raw.updatedAt ?? raw.createdAt ?? "Recently",
    payload: raw.payload,
    ownerClientId: raw.customerId == null ? undefined : String(raw.customerId),
    ...(Number.isSafeInteger(raw.revision) && Number(raw.revision) > 0 ? {revision: raw.revision} : {}),
  };
}

function isAttachment(value: unknown): value is BookingCargoAttachment {
  return Boolean(
    value && typeof value === "object" && "kind" in value && "name" in value,
  );
}

async function uploadAttachment(
  attachment: BookingCargoAttachment,
): Promise<
  BookingCargoAttachment & {
    fileId?: string;
    url?: string;
    contentType?: string;
  }
> {
  if (!attachment.uri || attachment.id.startsWith("uploaded-"))
    return attachment;
  const uploaded = await laravelUploadRepository.uploadFile(
    {
      uri: attachment.uri,
      name: attachment.name,
      type:
        attachment.type ??
        (attachment.kind === "photo"
          ? "image/jpeg"
          : "application/octet-stream"),
      size: attachment.size,
    },
    "shipment-evidence",
  );
  return {
    ...attachment,
    id: `uploaded-${uploaded.id}`,
    fileId: uploaded.id,
    url: uploaded.url,
    name: uploaded.filename,
    contentType: uploaded.contentType,
  };
}

async function uploadDraftAttachments(draft: unknown): Promise<unknown> {
  if (!draft || typeof draft !== "object") return draft;
  const next = { ...(draft as Record<string, unknown>) };
  if (Array.isArray(next.cargoPhotos)) {
    next.cargoPhotos = await Promise.all(
      next.cargoPhotos.map((item) =>
        isAttachment(item) ? uploadAttachment(item) : item,
      ),
    );
  }
  if (isAttachment(next.supportingDocument)) {
    next.supportingDocument = await uploadAttachment(next.supportingDocument);
  }
  return next;
}

function addressText(address?: Address, fallback = "") {
  if (!address) return fallback;
  return [address.detail, address.area, address.city]
    .filter(value => typeof value === "string" && value.trim())
    .map(value => value.trim())
    .join(", ");
}

function cargoRowsFrom(items: unknown) {
  // Partial saves may contain incomplete rows. Preserve them; submission rejects them.
  return Array.isArray(items) ? items.map(item => {
    const row = objectValue(item);
    return {
      name: typeof row.name === "string" ? row.name.trim() : "",
      quantity: row.quantity,
      ...(row.weight !== undefined ? {weight: row.weight} : {}),
      ...(row.amount !== undefined ? {amount: row.amount} : {}),
    };
  }) : [];
}

function bookingContact(contact: PersonContact | undefined) {
  const name = typeof contact?.name === "string" ? contact.name.trim() : "";
  const rawPhone = typeof contact?.phone === "string" ? contact.phone.trim() : "";
  return {name, phone: bookingPhone(rawPhone) ?? rawPhone};
}

export function portalSubmissionPayload(service: string, draft: unknown) {
  const raw = (draft && typeof draft === "object" ? draft : {}) as Record<
    string,
    any
  >;
  const receiver = bookingContact(service === "import" ? raw.consignee : service === "custom" ? raw.contact : raw.receiver);
  const sender = bookingContact(service === "import" ? raw.supplier : service === "custom" ? raw.contact : raw.sender);
  const pickup =
    service === "local"
      ? addressText(raw.pickup)
      : service === "import"
        ? [raw.originCity, raw.originCountry].filter(Boolean).join(", ")
        : service === "intercity"
          ? addressText(raw.originAddress, raw.originCity ?? "")
          : addressText(raw.pickup);
  const destination =
    service === "local"
      ? addressText(raw.destination)
      : service === "import"
        ? addressText(raw.destinationAddress, raw.destinationCity ?? "")
        : service === "intercity"
          ? addressText(raw.destinationAddress, raw.destinationCity ?? "")
          : addressText(raw.destination);
  const quoteRequest = bookingQuoteRequestFromDraft(
    service as BookingService,
    raw,
  );
  return {
    version: 1,
    service,
    draft,
    pricing: {
      request: quoteRequest,
      quote: raw.quote,
      quotePayload: raw.quote?.quotePayload,
      quoteSignature: raw.quote?.quoteSignature,
      quoteSource: raw.quote?.source,
    },
    form: {
      pickup,
      destination,
      pickupBranchId: quoteRequest.pickup?.branchId,
      destinationBranchId: quoteRequest.destination?.branchId,
      pickupLatitude: quoteRequest.pickup?.latitude,
      pickupLongitude: quoteRequest.pickup?.longitude,
      destinationLatitude: quoteRequest.destination?.latitude,
      destinationLongitude: quoteRequest.destination?.longitude,
      distanceKm: quoteRequest.distanceKm,
      recipient: receiver.name,
      phone: receiver.phone,
      sender: sender.name,
      senderPhone: sender.phone,
      ...(service === "import" && raw.supplier
        ? {
            supplierCompany: raw.supplier.company,
            supplierEmail: raw.supplier.email,
            supplierNotes: raw.supplier.notes,
          }
        : {}),
      service,
      originCountry: raw.originCountry,
      requestType: raw.requestType,
      vehicleType: raw.vehicle,
      handling: raw.handling,
      ...(service === "intercity" ? { packageType: raw.packageType } : {}),
      schedule: raw.schedule,
      ...(raw.schedule === "scheduled" && raw.scheduledAt
        ? { scheduledAt: raw.scheduledAt }
        : {}),
      transportMode: raw.method,
      fulfilment: raw.fulfilment,
      instructions: service === "custom" ? customInstructions({service:"custom", stops:raw.stops,requestDetail:raw.requestDetail}) : raw.deliveryInstructions ?? raw.requestDetail,
    },
    cargoRows: cargoRowsFrom(raw.cargoItems),
  };
}

const bookingRecovery=createBookingSubmissionRecovery(apiClient,bookingSubmissionStore,mobileEnv.apiBaseUrl,()=>uuid.v4(),legacyLocalSubmission);

export const laravelBookingRepository: BookingRepository = {
  async listDrafts() {
    const response = await apiClient.get<{ data: LaravelDraftResponse[] }>(
      "/api/v1/shipment-drafts",
    );
    // Laravel scopes this list to the authenticated cargo client, not the login user ID.
    const owner = response.data?.[0]?.customerId;
    if (!Array.isArray(response.data) || response.data.some(row => !row ||
      !String(row.customerId ?? "").trim() || String(row.customerId) !== String(owner) ||
      !["draft", "quoted"].includes(row.status ?? ""))) {
      throw new Error("Could not verify the saved draft account.");
    }
    return response.data.map(mapDraft);
  },
  async saveDraft(input) {
    const payload = portalSubmissionPayload(input.service, input.draft);
    const source=input.sourceDraft;
    const headers=input.customerId ? {"X-NWC-Booking-Account":input.customerId}:undefined;
    if(input.isActive?.()===false) throw Error("Sign in again before saving.");
    if(input.customerId && (await bookingRecovery.pending(input.customerId,input.isActive)).includes(input.service)) {
      if(!source) throw new MobileApiError("BOOKING_UNCONFIRMED","Check the previous request in Saved drafts before saving another.");
      const state=await bookingRecovery.check({customerId:input.customerId,service:input.service,isActive:input.isActive});
      if(state.state!=="draft" || state.draft.id!==source.id || state.draft.ownerClientId!==source.ownerClientId ||
          state.draft.revision!==source.revision) throw new MobileApiError("BOOKING_UNCONFIRMED","Review the original saved draft before saving again.");
    }
    if(input.isActive?.()===false) throw Error("Sign in again before saving.");
    const response = source
      ? await apiClient.put<{data:LaravelDraftResponse}>("/api/v1/shipment-drafts/"+encodeURIComponent(source.id),{payload},
          {headers:{...headers,"If-Match":String(source.revision)}})
      : await apiClient.post<{data:LaravelDraftResponse}>("/api/v1/shipment-drafts",{payload},headers?{headers}:undefined);
    if(input.isActive?.()===false) throw Error("Your account changed.");
    if(source && (String(response.data?.id)!==source.id || String(response.data?.customerId)!==source.ownerClientId ||
        response.data?.revision!==source.revision+1 || !["draft","quoted"].includes(response.data?.status??""))) throw Error("This draft changed. Refresh it.");
    return mapDraft(response.data);
  },
  async getDraft(id, ownerClientId) {
    const response = await apiClient.get<{ data: LaravelDraftResponse }>(
      `/api/v1/shipment-drafts/${encodeURIComponent(id)}`,
    );
    if (String(response.data?.id) !== id || String(response.data?.customerId ?? "") !== ownerClientId ||
        !["draft","quoted"].includes(response.data?.status ?? "")) {
      throw new Error("This draft is no longer available. Refresh your bookings.");
    }
    return mapDraft(response.data);
  },
  async deleteDraft(id, revision) {
    if (!Number.isSafeInteger(revision) || Number(revision) < 1) throw new Error("Refresh the draft before deleting it.");
    await apiClient.delete(`/api/v1/shipment-drafts/${encodeURIComponent(id)}`,
      {headers: {"If-Match": String(revision)}});
  },
  pendingSubmissions:bookingRecovery.pending,
  checkSubmission:bookingRecovery.check,
  acknowledgeSubmission:bookingRecovery.acknowledge,
  async submitBooking(input) {
    // Recovery is checked before quote or upload: a committed booking can be
    // recovered even when the old price expired or the app restarted.
    const validate=()=>{
      const issues=bookingIssues(input.service,input.draft);
      if(issues.length) throw new MobileApiError("VALIDATION_FAILED",issues[0].message,{
        fieldErrors:Object.fromEntries(issues.map(issue=>[issue.field,[issue.message]])),
      });
      if(input.service!=="custom") requireReviewedQuote(input.service,input.draft);
    };
    try {
      return await bookingRecovery.submit({
        customerId:input.customerId??"",service:input.service,sourceDraft:input.sourceDraft,isActive:input.isActive,
        validate,
        prepare:async()=>{
          // Custom requests are priced after review, even when all stops have pins.
          const quote=input.service==="custom"
            ? undefined
            : requireReviewedQuote(input.service,input.draft);
          if(input.isActive?.()===false) throw Error("Your account changed.");
          const uploadedDraft=await uploadDraftAttachments(input.draft);
          if(input.isActive?.()===false) throw Error("Your account changed.");
          const quotedDraft=uploadedDraft && typeof uploadedDraft==="object"
            ? {...uploadedDraft,quote}:uploadedDraft;
          if(input.service!=="custom") requireReviewedQuote(input.service,quotedDraft);
          return portalSubmissionPayload(input.service,quotedDraft);
        },
      });
    } catch(error) {
      if(error instanceof MobileApiError && !["TIMEOUT","NETWORK_UNAVAILABLE","SERVER_ERROR","UNKNOWN","DEPENDENCY_UNAVAILABLE"].includes(error.code)) throw error;
      throw new MobileApiError("BOOKING_UNCONFIRMED","The request could not be confirmed. Check Saved drafts before retrying.");
    }
  },
};
