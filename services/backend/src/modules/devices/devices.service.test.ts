import { afterEach, describe, expect, it } from "vitest";
import { memoryStore } from "../../common/memory-store";
import type { MemoryStoreState } from "../../common/types";
import { DevicesService } from "./devices.service";

const originalState = structuredClone(memoryStore.snapshot()) as MemoryStoreState;

afterEach(() => {
  memoryStore.hydrate(originalState);
});

describe("DevicesService mutations", () => {
  it("creates and removes a device while retaining historical data", () => {
    const service = new DevicesService();
    const created = service.create({
      name: "测试 WT901",
      type: "IMU",
      serial: "WT901-TEST-001",
      location: "腰部",
      status: "offline",
      elderId: "elder-001",
      capabilities: ["imu-stream", "imu-stream"]
    });

    expect(created.id).toMatch(/^device-/);
    expect(created.capabilities).toEqual(["imu-stream"]);
    expect(service.getById(created.id)).toMatchObject({ serial: "WT901-TEST-001" });

    expect(service.remove(created.id)).toMatchObject({ id: created.id });
    expect(() => service.getById(created.id)).toThrow("Device not found");
  });

  it("rejects a duplicated device serial", () => {
    const service = new DevicesService();
    expect(() =>
      service.create({
        name: "重复设备",
        type: "Camera",
        serial: "BK8918851",
        location: "客厅",
        status: "offline"
      })
    ).toThrow("Device serial already exists");
  });
});
