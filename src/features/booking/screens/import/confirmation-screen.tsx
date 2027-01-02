import { BookingConfirmation } from "@/src/features/booking/components/booking-confirmation";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function ImportConfirmationScreen() {
  const { resetImportDraft } = useBookingDraft();
  return (
    <BookingConfirmation
      service="import"
      icon="airplane-check"
      title="Import request received"
      detail="Keep this reference for your supplier. Wait for warehouse instructions before sending cargo."
      onReset={resetImportDraft}
    />
  );
}
