import { describe, it, expect } from 'vitest';
import { detectScamChain } from '../chain-detector';
import { ScamEvent, ChainConfig } from '../chain-types';

describe('detectScamChain', () => {
  const testConfig: ChainConfig = {
    weights: {
      unknown_call: 15,
      open_bank_app: 25,
      verification_hit_l2: 30,
      verification_hit_l3: 40,
      verification_hit_l4: 50,
      download_unknown_app: 20,
      screen_share_detected: 35,
      open_transfer_page: 30,
      call_forwarding_set: 20,
      identity_info_leaked: 45
    },
    threshold: 60,
    windowHours: 24
  };

  const createEvent = (
    id: string,
    type: ScamEvent['type'],
    hoursAgo: number,
    metadata?: Record<string, unknown>
  ): ScamEvent => {
    let weight = testConfig.weights[type as keyof ChainConfig["weights"]] ?? 0;
    if (type === "verification_hit") {
      const level = metadata?.level;
      weight =
        level === "L2"
          ? testConfig.weights.verification_hit_l2
          : level === "L3"
            ? testConfig.weights.verification_hit_l3
            : level === "L4"
              ? testConfig.weights.verification_hit_l4
              : 0;
    }
    return {
      id,
      elderId: 'elder-1',
      type,
      source: 'test',
      weight,
      timestamp: new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString(),
      metadata
    };
  };

  it('returns no chain for empty events array', () => {
    const result = detectScamChain([], testConfig);

    expect(result.hasChain).toBe(false);
    expect(result.totalScore).toBe(0);
    expect(result.events).toEqual([]);
    expect(result.level).toBe('none');
  });

  it('ignores events outside time window', () => {
    const events: ScamEvent[] = [
      createEvent('e1', 'unknown_call', 30),  // Outside 24h window
      createEvent('e2', 'open_bank_app', 48)  // Outside 24h window
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(false);
    expect(result.totalScore).toBe(0);
    expect(result.events).toEqual([]);
    expect(result.level).toBe('none');
  });

  it('does not trigger for single low-weight event', () => {
    const events: ScamEvent[] = [
      createEvent('e1', 'unknown_call', 2) // 15 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(false);
    expect(result.totalScore).toBe(15);
    expect(result.events.length).toBe(1);
    expect(result.level).toBe('none');
  });

  it('triggers L3 for multiple events summing to 60-79', () => {
    // 15 + 25 + 30 = 70
    const events: ScamEvent[] = [
      createEvent('e1', 'unknown_call', 2),               // 15 points
      createEvent('e2', 'open_bank_app', 4),              // 25 points
      createEvent('e3', 'verification_hit', 6, { level: 'L2' }) // 30 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(true);
    expect(result.totalScore).toBe(70);
    expect(result.events.length).toBe(3);
    expect(result.level).toBe('L3');
  });

  it('triggers L4 for high-weight combination (score >= 80)', () => {
    // 15 + 25 + 50 = 90
    const events: ScamEvent[] = [
      createEvent('e1', 'unknown_call', 2),               // 15 points
      createEvent('e2', 'open_bank_app', 4),              // 25 points
      createEvent('e3', 'verification_hit', 6, { level: 'L4' }) // 50 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(true);
    expect(result.totalScore).toBe(90);
    expect(result.events.length).toBe(3);
    expect(result.level).toBe('L4');
  });

  it('triggers L4 for score exactly 80', () => {
    // 30 + 50 = 80
    const events: ScamEvent[] = [
      createEvent('e1', 'verification_hit', 2, { level: 'L2' }), // 30 points
      createEvent('e2', 'verification_hit', 4, { level: 'L4' })  // 50 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(true);
    expect(result.totalScore).toBe(80);
    expect(result.events.length).toBe(2);
    expect(result.level).toBe('L4');
  });

  it('boundary test: 55 points does not trigger (below threshold 60)', () => {
    // 15 + 40 = 55
    const events: ScamEvent[] = [
      createEvent('e1', 'unknown_call', 2),                // 15 points
      createEvent('e2', 'verification_hit', 4, { level: 'L3' }) // 40 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(false);
    expect(result.totalScore).toBe(55);
    expect(result.events.length).toBe(2);
    expect(result.level).toBe('none');
  });

  it('boundary test: 60 points triggers chain (at threshold)', () => {
    // 30 + 30 = 60
    const events: ScamEvent[] = [
      createEvent('e1', 'verification_hit', 2, { level: 'L2' }), // 30 points
      createEvent('e2', 'verification_hit', 4, { level: 'L2' })  // 30 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(true);
    expect(result.totalScore).toBe(60);
    expect(result.events.length).toBe(2);
    expect(result.level).toBe('L3');
  });

  it('correctly handles verification_hit with different levels', () => {
    // 30 + 40 + 50 = 120
    const events: ScamEvent[] = [
      createEvent('e1', 'verification_hit', 2, { level: 'L2' }), // 30 points
      createEvent('e2', 'verification_hit', 4, { level: 'L3' }), // 40 points
      createEvent('e3', 'verification_hit', 6, { level: 'L4' })  // 50 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(true);
    expect(result.totalScore).toBe(120);
    expect(result.events.length).toBe(3);
    expect(result.level).toBe('L4');
  });

  it('verification_hit without level metadata contributes zero weight', () => {
    const events: ScamEvent[] = [
      createEvent('e1', 'verification_hit', 2) // no metadata.level -> 0 points
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(false);
    expect(result.totalScore).toBe(0);
    expect(result.events.length).toBe(1);
    expect(result.level).toBe('none');
  });

  it('mixes events inside and outside window correctly', () => {
    const events: ScamEvent[] = [
      createEvent('e1', 'verification_hit', 2, { level: 'L4' }),  // 50 points - inside window
      createEvent('e2', 'open_bank_app', 30)                       // 25 points - outside window
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.hasChain).toBe(false);
    expect(result.totalScore).toBe(50);
    expect(result.events.length).toBe(1);
    expect(result.events[0].id).toBe('e1');
    expect(result.level).toBe('none');
  });

  it('uses the final stored weight after contact-list adjustments', () => {
    const events: ScamEvent[] = [
      {
        ...createEvent('trusted', 'unknown_call', 1),
        weight: 0
      },
      {
        ...createEvent('risky', 'unknown_call', 1),
        weight: 23
      }
    ];

    const result = detectScamChain(events, testConfig);

    expect(result.totalScore).toBe(23);
    expect(result.hasChain).toBe(false);
  });
});
