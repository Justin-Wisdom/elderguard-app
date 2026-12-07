import { appConfig } from "../../app.config";
import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import type { EzvizCallbackPayload } from "../../common/types";
import { RiskService } from "../../modules/risk/risk.service";

interface EzvizTokenResponse {
  code?: string | number;
  msg?: string;
  data?: {
    accessToken?: string;
    expireTime?: number;
  };
}

export class EzvizService {
  private tokenCache:
    | {
        accessToken: string;
        expiresAt: number;
      }
    | null = null;

  constructor(private readonly riskService: RiskService) {}

  getCapabilities() {
    return {
      sdk: ["android-sdk", "ezuikit-web-sdk"],
      api: ["access-token", "device-cloud-component", "live-stream", "message-push"],
      status: this.hasRealCredentials() ? "real-token-enabled" : "waiting-env-config",
      note: this.hasRealCredentials()
        ? "Using real Ezviz Open Platform token issuance."
        : "Set EZVIZ_APP_KEY / EZVIZ_APP_SECRET / EZVIZ_DEVICE_SERIAL to enable real preview."
    };
  }

  async issueAccessToken() {
    if (!this.hasRealCredentials()) {
      return {
        accessToken: "",
        expiresIn: 0,
        note: "Missing EZVIZ_APP_KEY or EZVIZ_APP_SECRET."
      };
    }

    if (this.tokenCache && this.tokenCache.expiresAt > Date.now()) {
      return {
        accessToken: this.tokenCache.accessToken,
        expiresIn: Math.max(0, Math.floor((this.tokenCache.expiresAt - Date.now()) / 1000)),
        note: "Using cached Ezviz access token."
      };
    }

    const response = await fetch(`${appConfig.ezvizBaseUrl}/api/lapp/token/get`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        appKey: appConfig.ezvizAppKey,
        appSecret: appConfig.ezvizAppSecret
      })
    });

    if (!response.ok) {
      throw new HttpError(502, `Ezviz token request failed: ${response.status}`);
    }

    const result = (await response.json()) as EzvizTokenResponse;
    const responseCode = String(result.code ?? "");
    const accessToken = result.data?.accessToken ?? "";
    const expiresIn = Number(result.data?.expireTime ?? 7200);

    if (responseCode !== "200" || !accessToken) {
      throw new HttpError(
        502,
        `Ezviz token request rejected: ${(result.msg ?? responseCode) || "unknown"}`
      );
    }

    this.tokenCache = {
      accessToken,
      expiresAt: Date.now() + Math.max(expiresIn - 60, 60) * 1000
    };

    return {
      accessToken,
      expiresIn,
      note: "Issued real Ezviz access token."
    };
  }

  async getLiveStream(deviceId: string) {
    const device = memoryStore
      .snapshot()
      .devices.find((item) => item.id === deviceId || item.serial === deviceId);

    if (!device) {
      throw new HttpError(404, `Device not found: ${deviceId}`);
    }

    return this.getLiveStreamConfig({
      serial: device.serial,
      deviceName: device.name
    });
  }

  async getLiveStreamConfig(input?: {
    serial?: string;
    deviceName?: string;
    channelNo?: string;
    verifyCode?: string;
  }) {
    const serial = input?.serial?.trim() || appConfig.ezvizDeviceSerial.trim();
    const deviceName =
      input?.deviceName?.trim() || appConfig.ezvizDeviceName.trim() || serial || "Ezviz Camera";
    const channelNo = Math.max(1, Number(input?.channelNo ?? appConfig.ezvizChannelNo ?? 1));
    const verifyCode = input?.verifyCode?.trim() || appConfig.ezvizDeviceVerifyCode.trim();

    if (!appConfig.allowManagementRawVideo) {
      return {
        deviceId: serial || "privacy-restricted",
        deviceName,
        serial,
        template: "pcLive",
        previewUrl: "",
        accessToken: "",
        note: "原始摄像头预览已按隐私策略关闭；管理端仅可查看骨架化算法流和风险结果。"
      };
    }

    if (!serial) {
      return {
        deviceId: "unconfigured",
        deviceName,
        serial: "",
        template: "pcLive",
        previewUrl: "",
        accessToken: "",
        note: "Missing EZVIZ_DEVICE_SERIAL. Configure it in backend .env before previewing."
      };
    }

    const token = await this.issueAccessToken();

    return {
      deviceId: serial,
      deviceName,
      serial,
      template: "pcLive",
      previewUrl: this.buildEzopenLiveUrl(serial, channelNo, verifyCode),
      accessToken: token.accessToken,
      note: token.accessToken
        ? "Real Ezviz preview config issued for EZUIKit Web SDK."
        : token.note
    };
  }

  handleMessageCallback(payload: EzvizCallbackPayload) {
    if (payload.elderId && payload.summary && payload.eventType) {
      const mappedType =
        payload.eventType.includes("fall")
          ? "fall"
          : payload.eventType.includes("sleep")
            ? "psychology"
            : "scam";

      const created = this.riskService.ingestEvent({
        elderId: payload.elderId,
        type: mappedType,
        level: payload.level,
        title: `萤石回调：${payload.eventType}`,
        summary: payload.summary
      });

      return {
        accepted: true,
        created
      };
    }

    return {
      accepted: true,
      note:
        "Callback accepted in mock mode, but no alert created because elderId/event summary mapping was incomplete."
    };
  }

  private hasRealCredentials() {
    return Boolean(appConfig.ezvizAppKey && appConfig.ezvizAppSecret);
  }

  private buildEzopenLiveUrl(serial: string, channelNo: number, verifyCode?: string) {
    const path = `open.ys7.com/${serial}/${channelNo}.live`;
    return verifyCode ? `ezopen://${verifyCode}@${path}` : `ezopen://${path}`;
  }
}
