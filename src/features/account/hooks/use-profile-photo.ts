import { useState } from "react";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
import type { UploadedDocument, UploadFile } from "@/src/domain/upload";
import { repositories } from "@/src/infrastructure/repositories";
import { useCustomerProfile } from "./use-customer-profile";

export function useProfilePhoto() {
  const { profile, updateProfile } = useCustomerProfile();
  const [document, setDocument] = useState<UploadedDocument | null>(null);
  const [status, setStatus] = useState<
    "idle" | "uploading" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const upload = async (file: UploadFile) => {
    setStatus("uploading");
    setErrorMessage("");
    try {
      const uploaded = await repositories.uploads.uploadProfilePhoto(file);
      const updated = await updateProfile({ avatarUrl: uploaded.id });
      if (!updated?.avatarUrl) {
        setErrorMessage("Could not save your photo. Please try again.");
        setStatus("error");
        return null;
      }
      setDocument(uploaded);
      setStatus("success");
      return uploaded;
    } catch (error) {
      setErrorMessage(customerSafeMessageFor(error));
      setStatus("error");
      return null;
    }
  };

  const clear = async () => {
    if (!(await updateProfile({ avatarUrl: undefined }))) return;
    setDocument(null);
  };

  return {
    profile,
    document,
    status,
    errorMessage,
    upload,
    clear,
    resetError: () => setErrorMessage(""),
  };
}
