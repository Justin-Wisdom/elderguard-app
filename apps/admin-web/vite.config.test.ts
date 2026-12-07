import { describe, expect, it } from "vitest";
import { serverProxy } from "./vite.config";

describe("Vite development proxy", () => {
  it("upgrades /ws and forwards it to the backend WebSocket server", () => {
    expect(serverProxy["/ws"]).toEqual({
      target: "ws://127.0.0.1:8080",
      ws: true
    });
  });
});
