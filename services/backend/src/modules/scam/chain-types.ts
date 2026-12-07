export type ScamEventType =
  | 'stranger_visit'
  | 'stranger_frequency'
  | 'unknown_call'
  | 'open_bank_app'
  | 'verification_hit'
  | 'download_unknown_app'
  | 'screen_share_detected'
  | 'open_transfer_page'
  | 'call_forwarding_set'
  | 'identity_info_leaked';

export interface ScamEvent {
  id: string;
  elderId: string;
  type: ScamEventType;
  source: string;
  weight: number;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface ChainConfig {
  weights: {
    unknown_call: number;
    open_bank_app: number;
    verification_hit_l2: number;
    verification_hit_l3: number;
    verification_hit_l4: number;
    download_unknown_app: number;
    screen_share_detected: number;
    open_transfer_page: number;
    call_forwarding_set: number;
    identity_info_leaked: number;
  };
  threshold: number;
  windowHours: number;
}

export interface ChainResult {
  hasChain: boolean;
  totalScore: number;
  events: ScamEvent[];
  level: 'none' | 'L3' | 'L4';
}

export const DEFAULT_CHAIN_CONFIG: ChainConfig = {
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

export interface CreateScamEventInput {
  elderId: string;
  type: ScamEventType;
  source?: string;
  metadata?: Record<string, unknown>;
}
