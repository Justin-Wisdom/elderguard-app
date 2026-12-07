import { describe, expect, it } from "vitest";
import {
  buildScamEventTransition
} from "../event-logger";
import {
  DEFAULT_CHAIN_CONFIG,
  type ChainConfig,
  type ScamEvent,
  type ScamEventType
} from "../chain-types";

function event(
  id: string,
  type: ScamEventType,
  metadata: Record<string, unknown> = {}
): ScamEvent {
  const weight =
    type === "unknown_call"
      ? DEFAULT_CHAIN_CONFIG.weights.unknown_call
      : type === "open_bank_app"
        ? DEFAULT_CHAIN_CONFIG.weights.open_bank_app
        : type === "call_forwarding_set"
          ? DEFAULT_CHAIN_CONFIG.weights.call_forwarding_set
          : type === "verification_hit" && metadata.level === "L2"
            ? DEFAULT_CHAIN_CONFIG.weights.verification_hit_l2
            : 0;
  return {
    id,
    elderId: "elder-001",
    type,
    source: "test",
    weight,
    timestamp: new Date().toISOString(),
    metadata
  };
}

describe("buildScamEventTransition", () => {
  const unknownCall = event("event-1", "unknown_call");
  const openBankApp = event("event-2", "open_bank_app");
  const verificationL2 = event(
    "event-3",
    "verification_hit",
    { level: "L2" }
  );
  const callForwarding = event("event-4", "call_forwarding_set");

  it("reports only the first transition across the default threshold", () => {
    const first = buildScamEventTransition(
      [],
      unknownCall,
      DEFAULT_CHAIN_CONFIG
    );
    expect(first.after.totalScore).toBe(15);
    expect(first.triggeredNow).toBe(false);

    const second = buildScamEventTransition(
      [unknownCall],
      openBankApp,
      DEFAULT_CHAIN_CONFIG
    );
    expect(second.after.totalScore).toBe(40);
    expect(second.triggeredNow).toBe(false);

    const third = buildScamEventTransition(
      [unknownCall, openBankApp],
      verificationL2,
      DEFAULT_CHAIN_CONFIG
    );
    expect(third.after.totalScore).toBe(70);
    expect(third.triggeredNow).toBe(true);

    const fourth = buildScamEventTransition(
      [unknownCall, openBankApp, verificationL2],
      callForwarding,
      DEFAULT_CHAIN_CONFIG
    );
    expect(fourth.before.hasChain).toBe(true);
    expect(fourth.after.totalScore).toBe(90);
    expect(fourth.triggeredNow).toBe(false);
  });

  it("honors a personalized threshold supplied by the caller", () => {
    const personalizedConfig: ChainConfig = {
      ...DEFAULT_CHAIN_CONFIG,
      weights: { ...DEFAULT_CHAIN_CONFIG.weights },
      threshold: 40
    };

    const transition = buildScamEventTransition(
      [unknownCall],
      openBankApp,
      personalizedConfig
    );

    expect(transition.before.hasChain).toBe(false);
    expect(transition.after.hasChain).toBe(true);
    expect(transition.after.totalScore).toBe(40);
    expect(transition.triggeredNow).toBe(true);
  });
});
