import { useEffect, useMemo, useState } from "react";
import { EZUIKitPlayer } from "ezuikit-js";

interface EzvizPreviewCardProps {
  title: string;
  deviceName: string;
  accessToken: string;
  url: string;
  template?: "simple" | "pcLive" | "pcRec" | "security" | "voice";
}

export function EzvizPreviewCard({
  title,
  deviceName,
  accessToken,
  url,
  template = "pcLive"
}: EzvizPreviewCardProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const containerId = useMemo(
    () => `ezviz-preview-${deviceName.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase()}`,
    [deviceName]
  );

  useEffect(() => {
    if (!accessToken || !url) {
      return;
    }

    let player: EZUIKitPlayer | null = null;

    try {
      setErrorMessage(null);
      player = new EZUIKitPlayer({
        id: containerId,
        accessToken,
        url,
        template,
        width: "100%",
        height: 320,
        handleError: (error: { type?: string; data?: { nErrorCode?: number } }) => {
          const code = error?.data?.nErrorCode;
          const suffix = typeof code === "number" ? `（错误码 ${code}）` : "";
          setErrorMessage(`萤石视频加载失败${suffix}`);
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "未知错误";
      setErrorMessage(`萤石视频播放器初始化失败：${message}`);
    }

    return () => {
      player?.stop?.();
      player?.destroy?.();

      const container = document.getElementById(containerId);
      if (container) {
        container.innerHTML = "";
      }
    };
  }, [accessToken, containerId, template, url]);

  const missingConfig = !accessToken || !url;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2.5 text-[15px] font-extrabold text-foreground">
            <span className="h-4 w-1 rounded-full bg-gradient-to-b from-primary to-primary-bright" />
            {title}
          </h3>
          <p className="mt-1 pl-[14px] text-[12px] text-muted-foreground">{deviceName} · EZUIKit Web SDK 实时预览</p>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            missingConfig
              ? "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]"
              : "bg-primary/10 text-primary"
          }`}
        >
          {missingConfig ? "待配置" : "已接入"}
        </span>
      </div>

      {missingConfig ? (
        <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
          <p className="text-sm font-extrabold text-foreground">尚未配置播放参数</p>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            请先在后端配置萤石 AppKey、AppSecret 和设备序列号，页面就会自动拉取视频预览。
          </p>
          <code className="mt-1 rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-primary">
            GET /ezviz/live-config
          </code>
        </div>
      ) : (
        <>
          <div
            id={containerId}
            className="min-h-[320px] overflow-hidden rounded-2xl border border-border bg-[#102a43]"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
              模板：{template}
            </span>
            <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
              来源：EZUIKit Web SDK
            </span>
          </div>
        </>
      )}

      {errorMessage ? (
        <p className="mt-3 text-[13px] text-[var(--sev-l4-text)]">{errorMessage}</p>
      ) : null}
    </section>
  );
}
