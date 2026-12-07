import { memoryStore } from "../../common/memory-store";
import { HttpError } from "../../common/http";
import type { DeviceRecord, DeviceStatus } from "../../common/types";

type DeviceCreateInput = Pick<DeviceRecord, "name" | "type" | "serial" | "location" | "status"> &
  Partial<Pick<DeviceRecord, "elderId" | "note" | "capabilities">>;

export class DevicesService {
  list(filters: { elderId?: string; status?: string }) {
    const state = memoryStore.snapshot();
    return state.devices.filter((device) => {
      if (filters.elderId && device.elderId !== filters.elderId) {
        return false;
      }
      if (filters.status && device.status !== filters.status) {
        return false;
      }
      return true;
    });
  }

  getById(id: string) {
    const state = memoryStore.snapshot();
    const device = state.devices.find((item) => item.id === id);
    if (!device) {
      throw new HttpError(404, `Device not found: ${id}`);
    }
    return device;
  }

  create(input: Partial<DeviceCreateInput>) {
    const state = memoryStore.snapshot();
    const serial = this.requireText(input.serial, "serial");
    if (state.devices.some((device) => device.serial.toLowerCase() === serial.toLowerCase())) {
      throw new HttpError(409, `Device serial already exists: ${serial}`);
    }

    const elderId = input.elderId === undefined || input.elderId === null || input.elderId === "" ? null : input.elderId;
    if (elderId && !state.elders.some((elder) => elder.id === elderId)) {
      throw new HttpError(404, `Elder not found: ${elderId}`);
    }

    const device: DeviceRecord = {
      id: memoryStore.createId("device"),
      name: this.requireText(input.name, "name"),
      type: this.requireText(input.type, "type"),
      serial,
      location: this.requireText(input.location, "location"),
      status: this.requireStatus(input.status),
      elderId,
      note: this.optionalText(input.note) ?? "新接入设备，等待管理员完成校准和运行观察。",
      lastSeenAt: new Date().toISOString(),
      capabilities: this.normalizeCapabilities(input.capabilities)
    };

    state.devices.unshift(device);
    memoryStore.pushAudit("devices.create", `Created device ${device.name} (${device.serial}).`);
    return device;
  }

  remove(id: string) {
    const state = memoryStore.snapshot();
    const index = state.devices.findIndex((item) => item.id === id);
    if (index < 0) {
      throw new HttpError(404, `Device not found: ${id}`);
    }

    const [removed] = state.devices.splice(index, 1);
    memoryStore.pushAudit("devices.delete", `Removed device ${removed.name} (${removed.serial}).`);
    return removed;
  }

  bind(input: { deviceId?: string; elderId?: string; location?: string }) {
    if (!input.deviceId || !input.elderId) {
      throw new HttpError(400, "deviceId and elderId are required");
    }

    const state = memoryStore.snapshot();
    const device = state.devices.find((item) => item.id === input.deviceId);
    if (!device) {
      throw new HttpError(404, `Device not found: ${input.deviceId}`);
    }

    const elder = state.elders.find((item) => item.id === input.elderId);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${input.elderId}`);
    }

    device.elderId = elder.id;
    if (input.location) {
      device.location = input.location;
    }

    memoryStore.pushAudit("devices.bind", `Bound ${device.name} to ${elder.name}.`);
    return device;
  }

  update(id: string, input: Record<string, unknown>) {
    const state = memoryStore.snapshot();
    const device = state.devices.find((item) => item.id === id);
    if (!device) {
      throw new HttpError(404, `Device not found: ${id}`);
    }

    if (input.name !== undefined) device.name = this.requireText(input.name, "name");
    if (input.location !== undefined) device.location = this.requireText(input.location, "location");
    if (input.note !== undefined) device.note = this.optionalText(input.note) ?? "";
    if (input.type !== undefined || input.serial !== undefined || input.status !== undefined || input.elderId !== undefined) {
      throw new HttpError(400, "Only name, location, and note can be edited");
    }

    memoryStore.pushAudit("devices.update", `Updated device ${device.name} (${device.id}).`);
    return device;
  }

  updateForElder(id: string, elderId: string, input: Record<string, unknown>) {
    const device = this.getById(id);
    if (device.elderId !== elderId) {
      throw new HttpError(404, `Device not found for elder: ${id}`);
    }
    return this.update(id, input);
  }

  private requireText(value: unknown, field: string) {
    if (typeof value !== "string" || !value.trim()) {
      throw new HttpError(400, `${field} is required`);
    }
    return value.trim();
  }

  private optionalText(value: unknown) {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== "string") {
      throw new HttpError(400, "note must be a string");
    }
    return value.trim() || undefined;
  }

  private requireStatus(value: unknown): DeviceStatus {
    if (value !== "online" && value !== "warning" && value !== "offline") {
      throw new HttpError(400, "status must be online, warning, or offline");
    }
    return value;
  }

  private normalizeCapabilities(value: unknown) {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
      throw new HttpError(400, "capabilities must be an array of strings");
    }
    return [...new Set(value.map((item) => item.trim()).filter(Boolean))];
  }
}
