/**
 * FinNexus OS — Live WebSocket Client (Mock + Real)
 * Tracks lastSeq, reconnects with after_seq, drops duplicates via eventReducer,
 * and emits connection lifecycle states: disconnected -> catching_up -> connected / healed.
 */

import type { FinNexusEvent, WsConnectionStatus } from '../types/finnexus';
import { USE_MOCKS } from './apiClient';
import { mockBackendSingleton } from './mockBackend';

const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const WS_BASE_URL = envObj.VITE_WS_BASE_URL ?? 'ws://localhost:8000';

export interface WsCallbacks {
  onEvents: (events: FinNexusEvent[]) => void;
  onStatusChange: (status: WsConnectionStatus) => void;
  getLastSeq: () => number;
}

export interface FinNexusWsClient {
  connect(token: string, callbacks: WsCallbacks): void;
  disconnect(): void;
  simulateOutageAndReconnect(onAfterHeal?: () => void): void;
}

class MockWsClient implements FinNexusWsClient {
  private unsubscribe: (() => void) | null = null;
  private callbacks: WsCallbacks | null = null;
  private paused = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private healTimer: ReturnType<typeof setTimeout> | null = null;

  connect(_token: string, callbacks: WsCallbacks): void {
    this.disconnect();
    this.callbacks = callbacks;
    this.paused = false;

    const afterSeq = callbacks.getLastSeq();
    callbacks.onStatusChange('catching_up');

    // Catch up missed events since after_seq
    const backlog = mockBackendSingleton.getEvents(afterSeq);
    if (backlog.events.length > 0) {
      callbacks.onEvents(backlog.events);
    }

    this.unsubscribe = mockBackendSingleton.subscribe((evt) => {
      if (this.paused || !this.callbacks) return;
      this.callbacks.onEvents([evt]);
    });

    callbacks.onStatusChange('connected');
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.healTimer) {
      clearTimeout(this.healTimer);
      this.healTimer = null;
    }
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.paused = false;
    this.callbacks?.onStatusChange('disconnected');
  }

  /**
   * Simulates a backend restart / socket drop in Resilience Theater:
   * 1. Disconnects live stream while backend emits 2 transactions into the WAL
   * 2. Reconnects with after_seq = lastSeq -> enters catching_up
   * 3. Streams missed events without duplicates -> transitions to healed
   */
  simulateOutageAndReconnect(onAfterHeal?: () => void): void {
    if (!this.callbacks) return;
    const cb = this.callbacks;

    this.paused = true;
    cb.onStatusChange('disconnected');

    // Backend processes events while client is disconnected
    setTimeout(() => {
      mockBackendSingleton.stepSimulator();
    }, 350);

    setTimeout(() => {
      mockBackendSingleton.stepSimulator();
    }, 750);

    this.reconnectTimer = setTimeout(() => {
      cb.onStatusChange('catching_up');
      const afterSeq = cb.getLastSeq();
      const missed = mockBackendSingleton.getEvents(afterSeq);
      // Intentionally include one already-seen event to prove duplicate event_id dropping works
      const dupProbe = mockBackendSingleton.getEvents(Math.max(0, afterSeq - 1)).events.slice(0, 1);

      this.healTimer = setTimeout(() => {
        this.paused = false;
        cb.onEvents([...dupProbe, ...missed.events]);
        cb.onStatusChange('healed');
        onAfterHeal?.();
      }, 650);
    }, 1350);
  }
}

class RealWsClient implements FinNexusWsClient {
  private socket: WebSocket | null = null;
  private callbacks: WsCallbacks | null = null;
  private token = '';
  private shouldReconnect = false;
  private reconnectDelay = 1000;
  private timer: ReturnType<typeof setTimeout> | null = null;

  connect(token: string, callbacks: WsCallbacks): void {
    this.token = token;
    this.callbacks = callbacks;
    this.shouldReconnect = true;
    this.reconnectDelay = 1000;
    this.openSocket();
  }

  private openSocket(): void {
    if (!this.callbacks) return;
    const afterSeq = this.callbacks.getLastSeq();
    this.callbacks.onStatusChange('catching_up');

    const url = `${WS_BASE_URL}/ws?token=${encodeURIComponent(this.token)}&after_seq=${afterSeq}`;
    const ws = new WebSocket(url);
    this.socket = ws;

    ws.onopen = () => {
      this.reconnectDelay = 1000;
      this.callbacks?.onStatusChange('connected');
    };

    ws.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(String(msg.data)) as FinNexusEvent | FinNexusEvent[];
        const list = Array.isArray(parsed) ? parsed : [parsed];
        this.callbacks?.onEvents(list);
      } catch {
        // Ignore malformed frames
      }
    };

    ws.onclose = () => {
      this.socket = null;
      this.callbacks?.onStatusChange('disconnected');
      if (this.shouldReconnect) {
        this.timer = setTimeout(() => {
          this.reconnectDelay = Math.min(10000, this.reconnectDelay * 1.6);
          this.openSocket();
        }, this.reconnectDelay);
      }
    };
  }

  disconnect(): void {
    this.shouldReconnect = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.callbacks?.onStatusChange('disconnected');
  }

  simulateOutageAndReconnect(onAfterHeal?: () => void): void {
    if (!this.socket) return;
    this.socket.close();
    if (onAfterHeal) {
      setTimeout(onAfterHeal, 2000);
    }
  }
}

export const wsClient: FinNexusWsClient = USE_MOCKS
  ? new MockWsClient()
  : new RealWsClient();
