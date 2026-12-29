import { useCallback, useState } from "react";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
import { repositories } from "@/src/infrastructure/repositories";
import type { UploadFile, UploadedDocument } from "@/src/domain/upload";

export function useSupportEvidence() {
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [document, setDocument] = useState<UploadedDocument | null>(null);

  const uploadEvidence = async (caseId: string, file: UploadFile) => {
    setStatus("uploading");
    setErrorMessage("");
    try {
      const uploaded = await repositories.uploads.uploadFile(file, "support-attachment");
      await repositories.support.attachEvidence(caseId, uploaded.id);
      setDocument(uploaded);
      setStatus("success");
      return uploaded;
    } catch (error) {
      setErrorMessage(customerSafeMessageFor(error));
      setStatus("error");
      return null;
    }
  };

  const reset = useCallback(() => {
    setStatus("idle");
    setErrorMessage("");
    setDocument(null);
  }, []);

  return { status, errorMessage, document, uploadEvidence, reset };
}
