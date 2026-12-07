import { ScamEvent, ChainConfig, ChainResult } from './chain-types';

/**
 * Pure function that detects scam chains from events
 * No side effects, no database calls - purely computational
 */
export function detectScamChain(
  events: ScamEvent[],
  config: ChainConfig
): ChainResult {
  // Calculate cutoff time based on window hours
  const cutoff = Date.now() - config.windowHours * 60 * 60 * 1000;

  // Filter events to only those within the time window
  const windowEvents = events.filter(e =>
    new Date(e.timestamp).getTime() > cutoff
  );

  // Event weights are finalized at ingestion after profile and contact adjustments.
  const totalScore = windowEvents.reduce((sum, event) => sum + event.weight, 0);

  // Determine if chain exists based on threshold
  const hasChain = totalScore >= config.threshold;

  // Determine alert level based on score ranges
  const level = totalScore >= 80 ? 'L4' :
                totalScore >= 60 ? 'L3' : 'none';

  return {
    hasChain,
    totalScore,
    events: windowEvents,
    level
  };
}
