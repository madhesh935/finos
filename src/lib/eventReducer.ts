import type { FinNexusEvent } from '../types/finnexus';

export interface EventStreamState {
  events: FinNexusEvent[];
  seenEventIds: Set<string>;
  lastSeq: number;
  droppedDuplicates: number;
}

export function createInitialEventStreamState(): EventStreamState {
  return {
    events: [],
    seenEventIds: new Set<string>(),
    lastSeq: 0,
    droppedDuplicates: 0,
  };
}

/**
 * Pure append-only ingestion for WebSocket & catch-up events:
 * - Drops duplicate event_id values without applying twice
 * - Tracks monotonically increasing lastSeq
 * - Maintains ascending seq order
 */
export function ingestEvents(
  state: EventStreamState,
  incoming: FinNexusEvent[],
): { nextState: EventStreamState; accepted: FinNexusEvent[] } {
  if (incoming.length === 0) {
    return { nextState: state, accepted: [] };
  }

  const seen = new Set(state.seenEventIds);
  const accepted: FinNexusEvent[] = [];
  let droppedDuplicates = state.droppedDuplicates;
  let lastSeq = state.lastSeq;

  const sortedIncoming = [...incoming].sort((a, b) => a.seq - b.seq);

  for (const evt of sortedIncoming) {
    if (seen.has(evt.event_id)) {
      droppedDuplicates += 1;
      continue;
    }
    seen.add(evt.event_id);
    accepted.push(evt);
    if (evt.seq > lastSeq) {
      lastSeq = evt.seq;
    }
  }

  if (accepted.length === 0) {
    return {
      nextState: {
        ...state,
        droppedDuplicates,
      },
      accepted: [],
    };
  }

  const merged = [...state.events, ...accepted].sort((a, b) => a.seq - b.seq);
  // Keep latest 400 events in client memory for smooth rendering while preserving lastSeq
  const trimmed = merged.length > 400 ? merged.slice(merged.length - 400) : merged;

  return {
    nextState: {
      events: trimmed,
      seenEventIds: seen,
      lastSeq,
      droppedDuplicates,
    },
    accepted,
  };
}

/** Generate a deterministic-friendly RFC4122-style idempotency key for POST /transactions. */
export function generateIdempotencyKey(prefix = 'txn'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
