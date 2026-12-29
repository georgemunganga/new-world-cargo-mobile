import { apiClient } from "@/src/infrastructure/api/client";
import { mobileEnv } from "@/src/infrastructure/config/env";
import type { UploadFile } from "@/src/domain/upload";
import type { UploadRepository } from "@/src/infrastructure/repositories/types";

type UploadIntentResponse = {
  fileId: string;
  uploadUrl: string;
  headers?: Record<string, string>;
  requiresPortalAuth?: boolean;
};

type PortalFileResponse = {
  fileId: string;
  url?: string | null;
  contentType?: string;
  sizeBytes?: number;
};

function absoluteUploadUrl(uploadUrl: string) {
  if (/^https?:\/\//i.test(uploadUrl)) return uploadUrl;
  const base = mobileEnv.apiBaseUrl.replace(/\/$/, "");
  return `${base}${uploadUrl.startsWith("/") ? uploadUrl : `/${uploadUrl}`}`;
}

async function fileBlob(file: UploadFile) {
  const response = await fetch(file.uri);
  return response.blob();
}

async function uploadFile(file: UploadFile, purpose = "shipment-evidence") {
    const blob = await fileBlob(file);
    const intent = await apiClient.post<{ data: UploadIntentResponse }>("/api/v1/files/upload-intents", {
      fileName: file.name,
      contentType: file.type,
      sizeBytes: file.size ?? blob.size,
      purpose,
    });
    const uploadHeaders = { "Content-Type": file.type, ...(intent.data.headers ?? {}) };
    if (intent.data.requiresPortalAuth !== false) {
      await apiClient.put<unknown>(absoluteUploadUrl(intent.data.uploadUrl), blob, { headers: uploadHeaders });
    } else {
      const upload = await fetch(absoluteUploadUrl(intent.data.uploadUrl), {
        method: "PUT",
        headers: uploadHeaders,
        body: blob,
      });
      if (!upload.ok) throw new Error("File upload failed. Please try again.");
    }

    const completed = await apiClient.post<{ data: PortalFileResponse }>(`/api/v1/files/${encodeURIComponent(intent.data.fileId)}/complete`);
    return {
      id: completed.data.fileId,
      url: completed.data.url ?? "",
      filename: file.name,
      contentType: completed.data.contentType ?? file.type,
    };
}

export const laravelUploadRepository: UploadRepository = {
  uploadFile,
  async uploadProfilePhoto(file: UploadFile) {
    return uploadFile(file, "profile-photo");
  },
};
