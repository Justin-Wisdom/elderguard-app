import { appConfig } from "../../app.config";
import { HttpError } from "../../common/http";

interface FaceSecurityRequest {
  imageBase64?: unknown;
}

interface FaceSecurityResponse {
  model?: string;
  fakeScore?: number;
  verdict?: string;
  warning?: string;
}

export class FaceSecurityService {
  async analyze(input: FaceSecurityRequest) {
    const imageBase64 = typeof input.imageBase64 === "string" ? input.imageBase64.trim() : "";
    if (!imageBase64) {
      throw new HttpError(400, "imageBase64 is required");
    }

    if (imageBase64.length > 8_000_000) {
      throw new HttpError(413, "imageBase64 exceeds the 8 MB request limit");
    }

    const endpoint = `${appConfig.faceSecurityBaseUrl.replace(/\/$/, "")}/analyze`;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64 })
      });
      const payload = (await response.json().catch(() => null)) as FaceSecurityResponse | null;

      if (!response.ok) {
        throw new HttpError(502, `Face-security service request failed: ${response.status}`, payload);
      }

      return {
        model: payload?.model ?? "UCF",
        fakeScore: Number(payload?.fakeScore ?? 0),
        verdict: payload?.verdict ?? "unknown",
        warning: payload?.warning ?? ""
      };
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }
      throw new HttpError(
        503,
        "Face-security service is unavailable. Deploy the UCF service on the server before enabling screen analysis."
      );
    }
  }
}
