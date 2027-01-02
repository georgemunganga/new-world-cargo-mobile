import { AccountDirectoryScreen } from "@/src/features/account/components/account-directory-screen";

export default function RecipientsScreen() {
  return (
    <AccountDirectoryScreen
      kind="recipients"
      title="Recipients"
      detail="Save a recipient to make future cargo bookings faster."
      itemLabel="Recipient name"
      itemDetail="City and phone number"
      icon="account-multiple-outline"
    />
  );
}
