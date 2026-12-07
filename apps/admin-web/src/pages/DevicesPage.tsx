import { useEffect, useMemo, useState } from "react";
import { Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { EzvizPreviewCard } from "../components/EzvizPreviewCard";
import {
  bindDevice,
  createDevice,
  deleteDevice,
  loadDevicesOverview,
  type DeviceMutationInput
} from "../services/backendApi";
import type {
  CameraPreviewConfig,
  DeviceSummary,
  ElderProfile,
  EzvizCapabilitySummary
} from "../types/admin";
import { Button, Tag, cn } from "../components/ui";
import { VizStatusDonut } from "../components/VizCard";

type DeviceStatusFilter = "all" | DeviceSummary["status"];

type DeviceFormState = {
  name: string;
  type: string;
  serial: string;
  status: DeviceSummary["status"];
  elderId: string;
  location: string;
  note: string;
};

const emptyDeviceForm: DeviceFormState = {
  name: "",
  type: "Radar",
  serial: "",
  status: "offline",
  elderId: "",
  location: "",
  note: ""
};

function statusLabel(status: DeviceSummary["status"]) {
  switch (status) {
    case "online":
      return "在线";
    case "warning":
      return "异常";
    default:
      return "离线";
  }
}

function statusChipClass(status: DeviceSummary["status"]) {
  switch (status) {
    case "online":
      return "bg-primary/10 text-primary";
    case "warning":
      return "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]";
    default:
      return "bg-[var(--sev-l4-bg)] text-[var(--sev-l4-text)]";
  }
}

function capabilityLabel(capability: string) {
  const labels: Record<string, string> = {
    "live-stream": "实时预览",
    snapshot: "抓拍",
    "stranger-detection": "陌生人识别",
    "fall-detection": "跌倒检测",
    "voice-prompt": "语音提醒",
    "water-detection": "水浸检测",
    "sleep-report": "睡眠报告",
    "leave-bed-event": "离床事件",
    "sub-device-management": "子设备管理",
    "manual-bp-upload": "血压上传",
    "presence-detection": "人体存在",
    "manual-sos": "一键求助"
  };
  return labels[capability] ?? capability;
}

function ezvizStatusLabel(status: string) {
  switch (status) {
    case "real-token-enabled":
      return "真实接入已启用";
    case "waiting-env-config":
      return "等待环境配置";
    case "fallback":
      return "本地兜底";
    default:
      return status || "未知";
  }
}

function deviceKindLabel(type: string) {
  if (/camera|c6|ez/i.test(type)) return "摄像头";
  if (/radar|fall/i.test(type)) return "跌倒雷达";
  if (/sleep/i.test(type)) return "睡眠设备";
  if (/gateway/i.test(type)) return "网关";
  if (/button|t3c|sos/i.test(type)) return "紧急按钮";
  if (/water|t10|sensor/i.test(type)) return "传感器";
  return "智能设备";
}

function defaultCapabilities(type: string) {
  if (/camera|c6|ez/i.test(type)) return ["live-stream", "snapshot"];
  if (/radar|fall/i.test(type)) return ["fall-detection", "voice-prompt"];
  if (/sleep/i.test(type)) return ["sleep-report", "leave-bed-event"];
  if (/gateway/i.test(type)) return ["sub-device-management"];
  if (/button|t3c|sos/i.test(type)) return ["manual-sos"];
  if (/water|t10|sensor/i.test(type)) return ["water-detection"];
  return [];
}

function Field({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[12px] font-semibold text-foreground">{label}</span>
      {children}
    </label>
  );
}

function DetailBlock({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-secondary/40 px-4 py-3">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function SectionCard({
  title,
  action,
  className,
  children
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]",
        className
      )}
    >
      <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-[15px] font-extrabold text-foreground">
          <span className="h-4 w-1 rounded-full bg-gradient-to-b from-primary to-primary-bright" />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

const selectClass =
  "w-full rounded-lg border border-border bg-card px-3 py-2 text-[13px] text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

const inputClass = selectClass;

export function DevicesPage() {
  const [deviceList, setDeviceList] = useState<DeviceSummary[]>([]);
  const [elderList, setElderList] = useState<ElderProfile[]>([]);
  const [previewConfig, setPreviewConfig] = useState<CameraPreviewConfig>({
    deviceName: "",
    accessToken: "",
    url: "",
    template: "pcLive"
  });
  const [ezvizCapabilities, setEzvizCapabilities] = useState<EzvizCapabilitySummary>({
    sdk: [],
    api: [],
    status: "unknown",
    note: "正在读取萤石接入状态。"
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<DeviceStatusFilter>("all");
  const [elderFilter, setElderFilter] = useState("all");
  const [bindingElderId, setBindingElderId] = useState("");
  const [bindingLocation, setBindingLocation] = useState("");
  const [binding, setBinding] = useState(false);
  const [bindingMessage, setBindingMessage] = useState<string | null>(null);
  const [bindingError, setBindingError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState("--");

  const [addOpen, setAddOpen] = useState(false);
  const [deviceForm, setDeviceForm] = useState<DeviceFormState>(emptyDeviceForm);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createMessage, setCreateMessage] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const refresh = async () => {
    const result = await loadDevicesOverview();
    setDeviceList(result.devices);
    setElderList(result.elders);
    setPreviewConfig(result.previewConfig);
    setEzvizCapabilities(result.ezvizCapabilities);
    setSelectedId((current) => {
      if (current && result.devices.some((device) => device.id === current)) {
        return current;
      }
      return result.devices[0]?.id ?? null;
    });
    setUpdatedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
  };

  useEffect(() => {
    let active = true;

    const safeRefresh = async () => {
      try {
        const result = await loadDevicesOverview();
        if (!active) return;
        setDeviceList(result.devices);
        setElderList(result.elders);
        setPreviewConfig(result.previewConfig);
        setEzvizCapabilities(result.ezvizCapabilities);
        setSelectedId((current) => {
          if (current && result.devices.some((device) => device.id === current)) {
            return current;
          }
          return result.devices[0]?.id ?? null;
        });
        setUpdatedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
      } catch (error) {
        console.error("Failed to load devices page", error);
      }
    };

    safeRefresh();
    const timer = window.setInterval(safeRefresh, 10000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const selectedDevice = useMemo(
    () => deviceList.find((device) => device.id === selectedId) ?? deviceList[0] ?? null,
    [deviceList, selectedId]
  );

  useEffect(() => {
    if (!selectedDevice) return;
    setBindingElderId(selectedDevice.elderId ?? elderList[0]?.id ?? "");
    setBindingLocation(selectedDevice.location);
    setBindingMessage(null);
    setBindingError(null);
    setDeleteError(null);
    setDeleteConfirmOpen(false);
  }, [elderList, selectedDevice]);

  useEffect(() => {
    if (!addOpen) return;
    setDeviceForm((current) => ({
      ...current,
      elderId: current.elderId || elderList[0]?.id || ""
    }));
  }, [addOpen, elderList]);

  const filteredDevices = useMemo(() => {
    return deviceList.filter((device) => {
      if (statusFilter !== "all" && device.status !== statusFilter) return false;
      if (elderFilter !== "all" && device.elderId !== elderFilter) return false;
      return true;
    });
  }, [deviceList, elderFilter, statusFilter]);

  const stats = useMemo(
    () => ({
      total: deviceList.length,
      online: deviceList.filter((device) => device.status === "online").length,
      warning: deviceList.filter((device) => device.status === "warning").length,
      offline: deviceList.filter((device) => device.status === "offline").length,
      bound: deviceList.filter((device) => Boolean(device.elderId)).length
    }),
    [deviceList]
  );

  const openAddDrawer = () => {
    setDeviceForm({
      ...emptyDeviceForm,
      elderId: elderList[0]?.id ?? "",
      location: selectedDevice?.location ?? ""
    });
    setCreateError(null);
    setCreateMessage(null);
    setAddOpen(true);
  };

  const handleBind = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedDevice || !bindingElderId) {
      setBindingError("请选择设备和老人。");
      return;
    }

    setBinding(true);
    setBindingError(null);
    setBindingMessage(null);

    try {
      const updated = await bindDevice({
        deviceId: selectedDevice.id,
        elderId: bindingElderId,
        location: bindingLocation.trim() || undefined
      });
      setDeviceList((current) => current.map((device) => (device.id === updated.id ? updated : device)));
      setSelectedId(updated.id);
      setBindingMessage(`已将 ${updated.name} 绑定到 ${updated.elderName}。`);
      await refresh();
    } catch (error) {
      console.error("Failed to bind device", error);
      setBindingError("设备绑定失败，请确认后端服务正常。");
    } finally {
      setBinding(false);
    }
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload: DeviceMutationInput = {
      name: deviceForm.name.trim(),
      type: deviceForm.type.trim(),
      serial: deviceForm.serial.trim(),
      location: deviceForm.location.trim(),
      status: deviceForm.status,
      elderId: deviceForm.elderId || null,
      note: deviceForm.note.trim() || "新接入设备，等待管理员完成校准和运行观察。",
      capabilities: defaultCapabilities(deviceForm.type)
    };

    if (!payload.name || !payload.type || !payload.serial || !payload.location) {
      setCreateError("请填写设备名称、类型、序列号和部署位置。");
      return;
    }

    setCreating(true);
    setCreateError(null);
    setCreateMessage(null);

    try {
      const created = await createDevice(payload);
      setDeviceList((current) => [created, ...current]);
      setSelectedId(created.id);
      setCreateMessage(`已新增 ${created.name}。`);
      setDeviceForm(emptyDeviceForm);
      setAddOpen(false);
      await refresh();
    } catch (error) {
      console.error("Failed to create device", error);
      setCreateError("新增设备失败，请检查序列号是否重复或后端服务是否正常。");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDevice) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      const removed = await deleteDevice(selectedDevice.id);
      setDeviceList((current) => {
        const next = current.filter((device) => device.id !== removed.id);
        setSelectedId(next[0]?.id ?? null);
        return next;
      });
      setDeleteConfirmOpen(false);
      await refresh();
    } catch (error) {
      console.error("Failed to delete device", error);
      setDeleteError("删除设备失败，请确认后端服务正常。");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <SectionCard
        title="设备状态总览"
        action={<span className="text-[12px] text-muted-foreground">已绑定 {stats.bound}/{stats.total} 台</span>}
      >
        <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
          <div className="relative shrink-0">
            <VizStatusDonut
              size={96}
              segments={[
                { value: stats.online, color: "var(--primary)" },
                { value: stats.warning, color: "var(--sev-l3)" },
                { value: stats.offline, color: "var(--sev-l4)" }
              ]}
            />
            <div className="absolute inset-0 grid place-items-center">
              <div className="text-center">
                <p className="tnum text-[21px] font-extrabold leading-none text-foreground">{stats.total}</p>
                <p className="mt-0.5 text-[9px] font-bold text-muted-foreground">设备总数</p>
              </div>
            </div>
          </div>

          <div className="grid min-w-[300px] flex-1 grid-cols-3 gap-3">
            <div className="rounded-xl bg-primary/5 px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span className="text-[11px] font-bold text-muted-foreground">在线</span>
              </div>
              <p className="tnum mt-1.5 text-[24px] font-extrabold leading-none text-primary">{stats.online}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                在线率 {stats.total ? Math.round((stats.online / stats.total) * 100) : 0}%
              </p>
            </div>
            <div className="rounded-xl bg-[var(--sev-l3-bg)] px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--sev-l3)]" />
                <span className="text-[11px] font-bold text-muted-foreground">异常</span>
              </div>
              <p className="tnum mt-1.5 text-[24px] font-extrabold leading-none text-[var(--sev-l3-text)]">
                {stats.warning}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">需关注</p>
            </div>
            <div className="rounded-xl bg-[var(--sev-l4-bg)] px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--sev-l4)]" />
                <span className="text-[11px] font-bold text-muted-foreground">离线</span>
              </div>
              <p className="tnum mt-1.5 text-[24px] font-extrabold leading-none text-[var(--sev-l4-text)]">
                {stats.offline}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">排查电量或网络</p>
            </div>
          </div>

          <div className="ml-auto w-full min-w-[240px] max-w-[300px] shrink-0 space-y-2.5 border-l border-secondary pl-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-muted-foreground">筛选</span>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setElderFilter("all");
                }}
                className="flex items-center gap-1 text-[10.5px] font-bold text-primary transition-opacity hover:opacity-70"
              >
                <RotateCcw className="h-3 w-3" />
                重置
              </button>
            </div>
            <select
              className={selectClass}
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as DeviceStatusFilter)}
            >
              <option value="all">全部状态</option>
              <option value="online">在线</option>
              <option value="warning">异常</option>
              <option value="offline">离线</option>
            </select>
            <select
              className={selectClass}
              value={elderFilter}
              onChange={(event) => setElderFilter(event.target.value)}
            >
              <option value="all">全部老人</option>
              {elderList.map((elder) => (
                <option key={elder.id} value={elder.id}>
                  {elder.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-2">
        <SectionCard
          title="设备台账"
          className="relative"
          action={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="text-[12px] text-muted-foreground">
                已绑定 {stats.bound}/{stats.total} · 最近刷新 {updatedAt}
              </span>
              <Button variant="outline" className="h-8 text-[12px]" onClick={() => void refresh()}>
                <RotateCcw className="h-3.5 w-3.5" />
                刷新
              </Button>
              <Button className="h-8 text-[12px]" onClick={openAddDrawer}>
                <Plus className="h-3.5 w-3.5" />
                新增设备
              </Button>
            </div>
          }
        >
          <div className="absolute inset-x-5 bottom-5 top-[60px]">
            {filteredDevices.length === 0 ? (
              <div className="grid h-full place-items-center gap-1 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
                <p className="text-sm font-bold text-foreground">没有符合条件的设备</p>
              </div>
            ) : (
              <div className="h-full space-y-2.5 overflow-y-auto pr-1 [scrollbar-color:rgba(15,23,42,0.28)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-2">
                {filteredDevices.map((device) => (
                  <button
                    key={device.id}
                    type="button"
                    onClick={() => setSelectedId(device.id)}
                    className={cn(
                      "w-full rounded-2xl border bg-secondary/40 px-4 py-3 text-left transition-all duration-300 hover:-translate-y-0.5",
                      selectedDevice?.id === device.id
                        ? "border-primary/40 bg-primary/5 shadow-[var(--shadow-card)]"
                        : "border-border hover:border-primary/25 hover:bg-secondary/70"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold leading-snug text-foreground">{device.name}</p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">
                          {deviceKindLabel(device.type)} · {device.location}
                        </p>
                      </div>
                      <Tag className={statusChipClass(device.status)}>{statusLabel(device.status)}</Tag>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{device.note}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
                      <span>{device.elderName}</span>
                      <span>{device.lastSeenAt}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="设备详情与绑定"
          action={
            selectedDevice ? (
              <Button
                variant="danger"
                className="h-8 text-[12px]"
                onClick={() => setDeleteConfirmOpen((current) => !current)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                删除设备
              </Button>
            ) : null
          }
        >
          {!selectedDevice ? (
            <div className="grid flex-1 place-items-center gap-1 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
              <p className="text-sm font-bold text-foreground">暂无设备</p>
            </div>
          ) : (
            <div className="flex-1 space-y-4">
              <div className="rounded-2xl border border-border bg-secondary/40 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-extrabold leading-snug text-foreground">
                      {selectedDevice.name}
                    </h3>
                    <p className="mt-1 text-[12px] text-muted-foreground">
                      {deviceKindLabel(selectedDevice.type)} · {selectedDevice.type} · {selectedDevice.location}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Tag className={statusChipClass(selectedDevice.status)}>{statusLabel(selectedDevice.status)}</Tag>
                      <Tag className="bg-secondary text-secondary-foreground">{selectedDevice.elderName}</Tag>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-semibold text-muted-foreground">最后在线</p>
                    <p className="mt-1 text-[13px] font-bold text-foreground">{selectedDevice.lastSeenAt}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailBlock label="设备 ID">
                  <p className="mt-1.5 text-[13px] font-bold text-foreground">{selectedDevice.id}</p>
                </DetailBlock>
                <DetailBlock label="设备序列号">
                  <p className="mt-1.5 text-[13px] font-bold text-foreground">
                    {selectedDevice.serial || "未提供"}
                  </p>
                </DetailBlock>
                <DetailBlock label="部署位置">
                  <p className="mt-1.5 text-[13px] font-bold text-foreground">{selectedDevice.location}</p>
                </DetailBlock>
                <DetailBlock label="绑定老人 ID">
                  <p className="mt-1.5 text-[13px] font-bold text-foreground">
                    {selectedDevice.elderId ?? "未绑定"}
                  </p>
                </DetailBlock>
              </div>

              <DetailBlock label="最近说明">
                <p className="mt-1.5 text-[13px] leading-relaxed text-foreground">{selectedDevice.note}</p>
              </DetailBlock>

              <DetailBlock label="设备能力">
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedDevice.capabilities.length === 0 ? (
                    <Tag className="bg-secondary text-secondary-foreground">暂无能力标签</Tag>
                  ) : (
                    selectedDevice.capabilities.map((capability) => (
                      <Tag key={capability} className="bg-primary/10 text-primary">
                        {capabilityLabel(capability)}
                      </Tag>
                    ))
                  )}
                </div>
              </DetailBlock>

              <form className="space-y-4 rounded-2xl border border-border bg-secondary/40 p-4" onSubmit={handleBind}>
                <div>
                  <h4 className="text-[14px] font-extrabold text-foreground">绑定老人</h4>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="老人">
                    <select
                      className={selectClass}
                      value={bindingElderId}
                      onChange={(event) => setBindingElderId(event.target.value)}
                    >
                      {elderList.map((elder) => (
                        <option key={elder.id} value={elder.id}>
                          {elder.name} · {elder.livingType}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="部署位置">
                    <input
                      className={inputClass}
                      value={bindingLocation}
                      onChange={(event) => setBindingLocation(event.target.value)}
                      placeholder="例如 卧室 / 卫生间 / 客厅"
                    />
                  </Field>
                </div>
                {bindingError ? (
                  <p className="text-[12px] font-medium text-[var(--sev-l4-text)]">{bindingError}</p>
                ) : null}
                {bindingMessage ? <p className="text-[12px] font-medium text-primary">{bindingMessage}</p> : null}
                <div className="flex justify-end">
                  <Button type="submit" disabled={binding}>
                    <Save className="h-3.5 w-3.5" />
                    {binding ? "保存中..." : "保存绑定"}
                  </Button>
                </div>
              </form>

              {deleteConfirmOpen ? (
                <div className="rounded-2xl border border-[var(--sev-l4-bg)] bg-[var(--sev-l4-bg)]/55 p-4">
                  <p className="text-[12px] leading-relaxed text-[var(--sev-l4-text)]">
                    删除后该设备将从台账移除，并解除与老人档案的绑定。已产生的预警、处置记录和审计记录不会被一并删除。
                  </p>
                  {deleteError ? (
                    <p className="mt-2 text-[12px] font-medium text-[var(--sev-l4-text)]">{deleteError}</p>
                  ) : null}
                  <div className="mt-3 flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>
                      取消
                    </Button>
                    <Button variant="danger" onClick={handleDelete} disabled={deleting}>
                      <Trash2 className="h-3.5 w-3.5" />
                      {deleting ? "删除中..." : "确认删除"}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <SectionCard
          title="萤石接入状态"
          action={
            <Tag
              className={
                ezvizCapabilities.status === "real-token-enabled"
                  ? "bg-primary/10 text-primary"
                  : "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]"
              }
            >
              {ezvizStatusLabel(ezvizCapabilities.status)}
            </Tag>
          }
        >
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-secondary/40 p-4">
              <p className="text-[11px] font-semibold text-muted-foreground">SDK 能力</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ezvizCapabilities.sdk.length === 0 ? (
                  <Tag className="bg-secondary text-secondary-foreground">暂无</Tag>
                ) : (
                  ezvizCapabilities.sdk.map((item) => (
                    <Tag key={item} className="bg-secondary text-secondary-foreground">
                      {item}
                    </Tag>
                  ))
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/40 p-4">
              <p className="text-[11px] font-semibold text-muted-foreground">开放接口</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ezvizCapabilities.api.length === 0 ? (
                  <Tag className="bg-secondary text-secondary-foreground">暂无</Tag>
                ) : (
                  ezvizCapabilities.api.map((item) => (
                    <Tag key={item} className="bg-primary/10 text-primary">
                      {item}
                    </Tag>
                  ))
                )}
              </div>
            </div>
            <p className="text-[12px] leading-relaxed text-muted-foreground">{ezvizCapabilities.note}</p>
          </div>
        </SectionCard>

        <EzvizPreviewCard
          title="摄像头预览配置"
          deviceName={previewConfig.deviceName}
          accessToken={previewConfig.accessToken}
          url={previewConfig.url}
          template={previewConfig.template}
        />
      </div>

      {addOpen ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="关闭新增设备"
            className="absolute inset-0 cursor-default bg-foreground/15 backdrop-blur-[3px]"
            onClick={() => setAddOpen(false)}
          />
          <aside className="absolute bottom-5 right-5 top-5 w-[min(520px,calc(100vw-2.5rem))] overflow-y-auto rounded-[1.75rem] border border-border bg-card/95 p-6 shadow-[0_30px_96px_rgba(16,38,27,0.22)] backdrop-blur-xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-[22px] font-extrabold leading-tight text-foreground">新增设备</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  录入基础信息后先进入设备台账，再按需要绑定老人和部署位置。
                </p>
              </div>
              <Button variant="ghost" className="h-8 w-8 shrink-0 px-0" onClick={() => setAddOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form className="space-y-4" onSubmit={handleCreate}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="设备名称">
                  <input
                    className={inputClass}
                    value={deviceForm.name}
                    onChange={(event) => setDeviceForm((current) => ({ ...current, name: event.target.value }))}
                    placeholder="例如 客厅 C6c 摄像机"
                  />
                </Field>
                <Field label="设备类型">
                  <select
                    className={selectClass}
                    value={deviceForm.type}
                    onChange={(event) => setDeviceForm((current) => ({ ...current, type: event.target.value }))}
                  >
                    <option value="Radar">跌倒雷达</option>
                    <option value="Camera">摄像头</option>
                    <option value="Sleep">睡眠设备</option>
                    <option value="Gateway">网关</option>
                    <option value="Button">紧急按钮</option>
                    <option value="Sensor">传感器</option>
                  </select>
                </Field>
                <Field label="设备序列号">
                  <input
                    className={inputClass}
                    value={deviceForm.serial}
                    onChange={(event) => setDeviceForm((current) => ({ ...current, serial: event.target.value }))}
                    placeholder="请输入设备序列号"
                  />
                </Field>
                <Field label="初始状态">
                  <select
                    className={selectClass}
                    value={deviceForm.status}
                    onChange={(event) =>
                      setDeviceForm((current) => ({
                        ...current,
                        status: event.target.value as DeviceSummary["status"]
                      }))
                    }
                  >
                    <option value="offline">待接入 / 离线</option>
                    <option value="online">在线</option>
                    <option value="warning">异常</option>
                  </select>
                </Field>
                <Field label="绑定老人">
                  <select
                    className={selectClass}
                    value={deviceForm.elderId}
                    onChange={(event) => setDeviceForm((current) => ({ ...current, elderId: event.target.value }))}
                  >
                    <option value="">暂不绑定</option>
                    {elderList.map((elder) => (
                      <option key={elder.id} value={elder.id}>
                        {elder.name} · {elder.livingType}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="部署位置">
                  <input
                    className={inputClass}
                    value={deviceForm.location}
                    onChange={(event) => setDeviceForm((current) => ({ ...current, location: event.target.value }))}
                    placeholder="例如 卧室 / 卫生间 / 客厅"
                  />
                </Field>
              </div>

              <Field label="备注">
                <textarea
                  className={cn(inputClass, "min-h-[96px] resize-none leading-relaxed")}
                  value={deviceForm.note}
                  onChange={(event) => setDeviceForm((current) => ({ ...current, note: event.target.value }))}
                  placeholder="记录安装位置、用途或接入注意事项"
                />
              </Field>

              <div className="rounded-2xl border border-primary/10 bg-primary/5 p-4">
                <p className="text-[12px] font-extrabold text-foreground">建议规则</p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  新增设备会立即进入台账；删除设备只停止后续管理和采集，不会批量删除已产生的预警与处置记录。
                </p>
              </div>

              {createError ? (
                <p className="text-[12px] font-medium text-[var(--sev-l4-text)]">{createError}</p>
              ) : null}
              {createMessage ? <p className="text-[12px] font-medium text-primary">{createMessage}</p> : null}

              <div className="flex justify-end gap-2">
                <Button variant="ghost" type="button" onClick={() => setAddOpen(false)} disabled={creating}>
                  取消
                </Button>
                <Button type="submit" disabled={creating}>
                  <Plus className="h-3.5 w-3.5" />
                  {creating ? "保存中..." : "保存设备"}
                </Button>
              </div>
            </form>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
