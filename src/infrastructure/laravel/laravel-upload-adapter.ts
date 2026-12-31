import { apiClient } from "@/src/infrastructure/api/client";
import { MobileApiError } from "@/src/infrastructure/api/errors";
import { strictFetch } from "@/src/infrastructure/api/strict-fetch";
import { mobileEnv } from "@/src/infrastructure/config/env";
import type { UploadFile } from "@/src/domain/upload";
import type { UploadRepository } from "@/src/infrastructure/repositories/types";
import { uploadTransfer, type UploadIntent } from "./upload-policy";

type PortalFileResponse = {
  fileId: string;
  url?: string | null;
  contentType?: string;
  sizeBytes?: number;
};

async function fileBlob(file: UploadFile) {
  // Only read the local picker result; never fetch an arbitrary remote file URI.
  if (!/^(?:file|content|blob|data):/i.test(file.uri))
    throw new Error("Choose the file again on this device.");
  const response = await fetch(file.uri, { credentials: "omit", redirect: "error" });
  if (!response.ok && response.status !== 0) throw new Error("The selected file could not be read.");
  return response.blob();
}

async function uploadFile(file: UploadFile, purpose = "shipment-evidence") {
  try {
    const blob = await fileBlob(file);
    const intent = await apiClient.post<{ data: UploadIntent }>("/api/v1/files/upload-intents", {
      fileName: file.name,
      contentType: file.type,
      sizeBytes: file.size ?? blob.size,
      purpose,
    });
    const transfer = uploadTransfer(intent.data, file.type, mobileEnv.apiBaseUrl, mobileEnv.uploadStorageOrigins);
    if (transfer.usePortalAuth) {
      await apiClient.put<unknown>(transfer.url, blob, { headers: transfer.headers });
    } else {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
      try {
        const upload = await strictFetch(transfer.url, {
          method: "PUT",
          headers: transfer.headers,
          body: blob,
          credentials: "omit",
          signal: controller.signal,
        });
        if (!upload.ok) throw new Error("File upload failed.");
      } finally {
        clearTimeout(timeout);
      }
    }
    const completed = await apiClient.post<{ data: PortalFileResponse }>(`/api/v1/files/${encodeURIComponent(transfer.fileId)}/complete`);
    if (completed.data?.fileId !== transfer.fileId)
      throw new Error("The completed upload could not be verified.");
    return {
      id: completed.data.fileId,
      url: completed.data.url ?? "",
      filename: file.name,
      contentType: completed.data.contentType ?? file.type,
    };
  } catch (error) {
    // Provider/network errors can contain full signed URLs or secret headers.
    // Keep those out of customer messages, telemetry and logs.
    if (error instanceof MobileApiError) {
      const status = error.options.status;
      if (status === 413) throw new Error("The selected file is too large.");
      if (status === 415) throw new Error("This file type is not supported.");
      if (status === 401 || status === 403) throw new Error("Sign in again or contact support before uploading.");
      if (status === 429) throw new Error("Too many upload attempts. Please wait and try again.");
    }
    throw new Error("File upload could not be completed securely. Please try again.");
  }
}

export const laravelUploadRepository: UploadRepository = {
  uploadFile,
  async uploadProfilePhoto(file: UploadFile) {
    return uploadFile(file, "profile-photo");
  },
};
