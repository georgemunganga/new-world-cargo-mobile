import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

/** Consume the authenticated, server-owned draft list. Never restore a legacy unscoped cache. */
export function useBookingDraftSummaries() {
  const {savedDrafts, draftStatus, draftError, refreshSavedDrafts} = useBookingDraft();
  const drafts = savedDrafts.map(draft => ({
    id: draft.id, service: draft.service, title: draft.title,
    progressLabel: `${draft.stepLabel} · ${draft.progress}`,
    updatedAt: draft.updatedAt, payload: draft.payload, revision: draft.revision, ownerClientId: draft.ownerClientId,
  }));
  return {drafts, status: draftStatus, errorMessage: draftError, refresh: refreshSavedDrafts};
}
