import { memoryStore } from '../../common/memory-store';
import { detectScamChain } from './chain-detector';
import { type ChainConfig, type ChainResult, type CreateScamEventInput, type ScamEvent } from './chain-types';

export interface ScamEventTransition {
  event: ScamEvent;
  before: ChainResult;
  after: ChainResult;
  config: ChainConfig;
  triggeredNow: boolean;
}

export function buildScamEventTransition(
  eventsBefore: ScamEvent[],
  event: ScamEvent,
  config: ChainConfig
): ScamEventTransition {
  const before = detectScamChain(eventsBefore, config);
  const after = detectScamChain([...eventsBefore, event], config);
  return {
    event,
    before,
    after,
    config,
    triggeredNow: !before.hasChain && after.hasChain
  };
}

export class ScamEventLogger {
  logEvent(input: CreateScamEventInput): ScamEvent {
    if (!input.elderId) {
      throw new Error('elderId is required');
    }
    if (!input.type) {
      throw new Error('type is required');
    }

    const elder = memoryStore.snapshot().elders.find(e => e.id === input.elderId);
    if (!elder) {
      throw new Error(`Elder not found: ${input.elderId}`);
    }

    // Calculate weight based on event type and metadata
    const config = this.getConfigForElder(input.elderId);
    let weight = 0;

    if (input.type === 'unknown_call') {
      weight = config.weights.unknown_call;
    } else if (input.type === 'open_bank_app') {
      weight = config.weights.open_bank_app;
    } else if (input.type === 'verification_hit') {
      const level = input.metadata?.level as string;
      if (level === 'L2') weight = config.weights.verification_hit_l2;
      else if (level === 'L3') weight = config.weights.verification_hit_l3;
      else if (level === 'L4') weight = config.weights.verification_hit_l4;
    } else if (input.type === 'download_unknown_app') {
      weight = config.weights.download_unknown_app;
    } else if (input.type === 'screen_share_detected') {
      weight = config.weights.screen_share_detected;
    } else if (input.type === 'open_transfer_page') {
      weight = config.weights.open_transfer_page;
    } else if (input.type === 'call_forwarding_set') {
      weight = config.weights.call_forwarding_set;
    } else if (input.type === 'identity_info_leaked') {
      weight = config.weights.identity_info_leaked;
    }

    // Apply contact list weight adjustments
    const phone = input.metadata?.phoneNumber as string | undefined;
    if (phone) {
      if (memoryStore.isContactTrusted(input.elderId, phone)) {
        weight = 0;
      } else if (memoryStore.isContactRisky(input.elderId, phone)) {
        weight = Math.round(weight * 1.5);
      }
    }

    const event = memoryStore.addScamEvent({
      elderId: input.elderId,
      type: input.type,
      source: input.source ?? input.type,
      metadata: input.metadata ?? {},
      weight
    });

    memoryStore.pushAudit(
      'scam.event.logged',
      `Logged ${input.type} event for ${elder.name} (source: ${event.source}, weight: ${event.weight})`
    );

    return event;
  }

  getEventsByElder(elderId: string): ScamEvent[] {
    return memoryStore.getScamEventsByElder(elderId);
  }

  getAllEvents(): ScamEvent[] {
    return memoryStore.snapshot().scamEvents;
  }

  logAndDetect(input: CreateScamEventInput): ScamEventTransition {
    const config = this.getConfigForElder(input.elderId);
    const eventsBefore = this.getEventsByElder(input.elderId);
    const event = this.logEvent(input);
    return buildScamEventTransition(eventsBefore, event, config);
  }

  getConfig(): ChainConfig {
    return memoryStore.getChainConfig();
  }

  updateConfig(config: ChainConfig): ChainConfig {
    const updated = memoryStore.updateChainConfig(config);
    memoryStore.pushAudit(
      'scam.config.updated',
      `Updated chain config: threshold=${config.threshold}, windowHours=${config.windowHours}`
    );
    return updated;
  }

  getConfigForElder(elderId: string): ChainConfig {
    const globalConfig = memoryStore.getChainConfig();
    const profile = memoryStore.getElderRiskProfile(elderId);
    if (!profile) {
      return globalConfig;
    }
    const mergedWeights = { ...globalConfig.weights, ...profile.adjustedWeights } as ChainConfig['weights'];
    const mergedThreshold = profile.recommendedThreshold ?? globalConfig.threshold;
    return {
      ...globalConfig,
      weights: mergedWeights,
      threshold: mergedThreshold
    };
  }
}
