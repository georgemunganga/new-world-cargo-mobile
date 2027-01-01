import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import type { BookingStep, CustomRequestDraft, ImportBookingDraft, IntercityBookingDraft, LocalDeliveryDraft } from "@/src/domain/cargo";
import type { BookingDraftSummary, BookingService, BookingDraftIdentity } from "@/src/domain/booking";
import { isBookingService, restoreBookingDraft } from "@/src/domain/booking/draft-resume";
import type { MockBookingDraftRecord } from "@/src/infrastructure/demo/fixtures/mock-booking-drafts";
import { repositories } from "@/src/infrastructure/repositories";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { mobileEnv } from "@/src/infrastructure/config/env";

const freshDraft = (): LocalDeliveryDraft => ({service:"local",step:"route",quantity:1,handling:"standard",schedule:"as_soon_as_possible",vehicle:"scooter"});
const freshImportDraft = (): ImportBookingDraft => ({service:"import",quantity:1});
const freshIntercityDraft = (): IntercityBookingDraft => ({service:"intercity",quantity:1,fulfilment:"collection",schedule:"next_available"});
const freshCustomDraft = (): CustomRequestDraft => ({service:"custom"});
type DraftStatus = "idle" | "loading" | "success" | "empty" | "error";

function summaryRecord(draft: BookingDraftSummary): MockBookingDraftRecord {
  const [stepLabel, progress] = draft.progressLabel.split(" · ");
  // Only the server-provided summary is shown here. Payload is re-read on resume.
  const restored = restoreBookingDraft(draft);
  const payload = draft.payload as {form?: {pickup?: unknown;destination?: unknown}} | undefined;
  const route = [payload?.form?.pickup,payload?.form?.destination].filter((v): v is string => typeof v === "string" && Boolean(v.trim())).join(" → ");
  return {
    id:draft.id, service:draft.service, title:draft.title, route:route || "Route to confirm",
    stepLabel:stepLabel || "Draft in progress", progress:progress || "Saved",
    updatedAt:draft.updatedAt, resumeHref:restored?.href ?? "",
    revision:draft.revision, ownerClientId:draft.ownerClientId,
  };
}

type BookingDraftContextValue = {
  localDraft: LocalDeliveryDraft;
  updateLocalDraft: (patch: Partial<LocalDeliveryDraft>) => void;
  setBookingStep: (step: BookingStep) => void;
  resetLocalDraft: () => void;
  importDraft: ImportBookingDraft;
  updateImportDraft: (patch: Partial<ImportBookingDraft>) => void;
  resetImportDraft: () => void;
  intercityDraft: IntercityBookingDraft;
  updateIntercityDraft: (patch: Partial<IntercityBookingDraft>) => void;
  resetIntercityDraft: () => void;
  customDraft: CustomRequestDraft;
  updateCustomDraft: (patch: Partial<CustomRequestDraft>) => void;
  resetCustomDraft: () => void;
  sourceFor:(service:BookingService)=>BookingDraftIdentity|undefined;
  rememberSource:(service:BookingService,summary:BookingDraftSummary)=>void;
  savedDrafts: MockBookingDraftRecord[];
  draftStatus: DraftStatus;
  draftError: string;
  refreshSavedDrafts: () => Promise<void>;
  resumeSavedDraft: (id: string, known?: BookingDraftIdentity & {service:BookingService}) => Promise<{href: string; reattach: boolean} | undefined>;
  deleteSavedDraft: (id: string) => Promise<boolean>;
};
const BookingDraftContext = createContext<BookingDraftContextValue | null>(null);

export function BookingDraftProvider({children}: PropsWithChildren) {
  const {customer,isRestoring} = useCustomerAuth();
  // Key on the effective host and authenticated account, independently of other providers.
  const owner = !isRestoring && customer ? JSON.stringify([mobileEnv.apiBaseUrl,String(customer.id)]) : "guest";
  return <BookingDraftSession key={owner} customerId={owner === "guest" ? undefined : String(customer!.id)}>{children}</BookingDraftSession>;
}
function BookingDraftSession({children,customerId}: PropsWithChildren<{customerId?: string}>) {
  const {customer} = useCustomerAuth();
  const authorized = customerId !== undefined;
  const [localDraft,setLocalDraft] = useState(freshDraft);
  const newImport = useCallback((): ImportBookingDraft => ({
    ...freshImportDraft(),
    ...(authorized && customer ? {consignee:{name:customer.name ?? "",phone:customer.phone ?? ""}} : {}),
  }),[authorized,customer]);
  const newIntercity = useCallback((): IntercityBookingDraft => ({
    ...freshIntercityDraft(),
    ...(authorized && customer ? {sender:{name:customer.name ?? "",phone:customer.phone ?? ""}} : {}),
  }),[authorized,customer]);
  const [importDraft,setImportDraft] = useState(newImport);
  const [intercityDraft,setIntercityDraft] = useState(newIntercity);
  const [customDraft,setCustomDraft] = useState(freshCustomDraft);
  const [savedDrafts,setSavedDrafts] = useState<MockBookingDraftRecord[]>([]);
  const [draftStatus,setDraftStatus] = useState<DraftStatus>("idle");
  const [draftError,setDraftError] = useState("");
  const active = useRef(false);
  const sources=useRef<Partial<Record<BookingService,BookingDraftIdentity>>>({});
  const sourceFor=useCallback((service:BookingService)=>sources.current[service],[]);
  const rememberSource=useCallback((service:BookingService,summary:BookingDraftSummary)=>{
    if(active.current && summary.ownerClientId && Number.isSafeInteger(summary.revision) && Number(summary.revision)>0)
      sources.current[service]={id:summary.id,ownerClientId:summary.ownerClientId,revision:summary.revision!};
  },[]);
  const listRequest = useRef(0);
  const operation = useRef(false);
  useLayoutEffect(() => {
    active.current = true;
    return () => {active.current = false; listRequest.current++;};
  }, []);
  const refreshSavedDrafts = useCallback(async () => {
    if (!authorized || !active.current || operation.current) return;
    const request = ++listRequest.current;
    setDraftStatus("loading");
    setDraftError("");
    try {
      const records = await repositories.bookings.listDrafts();
      if (!active.current || request !== listRequest.current) return;
      const rows = records.filter(d => isBookingService(d.service)).map(summaryRecord);
      setSavedDrafts(rows);
      setDraftStatus(rows.length ? "success" : "empty");
    } catch {
      if (!active.current || request !== listRequest.current) return;
      setDraftStatus("error");
      setDraftError("Saved drafts are unavailable. Reconnect and retry.");
      // Never read a cached summary from an unscoped legacy key or imply an empty list.
    }
  }, [authorized,customerId]);
  const resumeSavedDraft = useCallback(async (id: string, known?: BookingDraftIdentity & {service:BookingService}) => {
    if (!customerId || !active.current || operation.current) return undefined;
    const listed = known?.id === id ? known : savedDrafts.find(row => row.id === id);
    if (!listed || !repositories.bookings.getDraft) return undefined;
    if (!listed.ownerClientId) throw new Error("Refresh the draft before resuming it.");
    operation.current = true;
    try {
      const latest = await repositories.bookings.getDraft(id,listed.ownerClientId);
      if (!active.current) return undefined;
      if (latest.id !== id || latest.service !== listed.service) throw new Error("The draft changed. Refresh your bookings.");
      const restored = restoreBookingDraft(latest);
      if (!restored) throw new Error("This saved draft cannot be safely restored. Start a new booking or contact support.");
      rememberSource(restored.draft.service,latest);
      switch (restored.draft.service) {
        case "local": setLocalDraft(restored.draft); break;
        case "import": setImportDraft(restored.draft); break;
        case "intercity": setIntercityDraft(restored.draft); break;
        case "custom": setCustomDraft(restored.draft); break;
      }
      return {href: restored.href, reattach: restored.reattach};
    } catch (error) {
      if (!active.current) return undefined;
      throw error;
    } finally {operation.current = false;}
  }, [customerId,savedDrafts,rememberSource]);
  const deleteSavedDraft = useCallback(async (id: string) => {
    if (!authorized || !active.current || operation.current) return false;
    const listed = savedDrafts.find(row => row.id === id);
    if (!listed || !repositories.bookings.deleteDraft) return false;
    if (!listed.revision) throw new Error("Refresh the draft before deleting it.");
    operation.current = true;
    ++listRequest.current; // An older list response cannot resurrect a deleted draft.
    try {
      await repositories.bookings.deleteDraft(id,listed.revision);
      if (!active.current) return false;
      const remaining = savedDrafts.filter(row => row.id !== id);
      setSavedDrafts(remaining);
      setDraftStatus(remaining.length ? "success" : "empty");
      setDraftError("");
      return true;
    } catch {
      if (!active.current) return false;
      setDraftStatus("error");
      setDraftError("Deletion could not be confirmed. Refresh and check the draft before trying again.");
      throw new Error("Deletion could not be confirmed. Refresh and check the draft before trying again.");
    } finally {operation.current = false;}
  },[authorized,savedDrafts]);
  const value = useMemo<BookingDraftContextValue>(() => ({
    localDraft, updateLocalDraft: patch => setLocalDraft(draft => ({...draft,...patch})),
    setBookingStep: step => setLocalDraft(draft => ({...draft,step})),
    resetLocalDraft: () => {delete sources.current.local;setLocalDraft(freshDraft());},
    importDraft, updateImportDraft: patch => setImportDraft(draft => ({...draft,...patch})),
    resetImportDraft: () => {delete sources.current.import;setImportDraft(newImport());},
    intercityDraft, updateIntercityDraft: patch => setIntercityDraft(draft => ({...draft,...patch})),
    resetIntercityDraft: () => {delete sources.current.intercity;setIntercityDraft(newIntercity());},
    customDraft, updateCustomDraft: patch => setCustomDraft(draft => ({...draft,...patch})),
    resetCustomDraft: () => {delete sources.current.custom;setCustomDraft(freshCustomDraft());},
    sourceFor,rememberSource,savedDrafts,draftStatus,draftError,refreshSavedDrafts,resumeSavedDraft,deleteSavedDraft,
  }),[newImport,newIntercity,localDraft,importDraft,intercityDraft,customDraft,savedDrafts,draftStatus,draftError,refreshSavedDrafts,resumeSavedDraft,deleteSavedDraft,sourceFor,rememberSource]);
  return <BookingDraftContext.Provider value={value}>{children}</BookingDraftContext.Provider>;
}
export function useBookingDraft() {
  const context = useContext(BookingDraftContext);
  if (!context) throw new Error("useBookingDraft must be used within BookingDraftProvider");
  return context;
}
