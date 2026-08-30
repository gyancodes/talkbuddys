/**
 * Lightweight WebSocket client — used for server-initiated events:
 * billing events, real-time presence updates, and call notifications.
 * Call signaling uses Agora RTM.
 */
export class BillingWebSocket {
  private socket: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private listeners: Map<string, ((data: any) => void)[]> = new Map();
  private token?: string;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private manualClose = false;

  constructor(url: string) {
    this.url = url;
  }

  connect(token?: string) {
    if (token) this.token = token;
    if (
      this.socket?.readyState === WebSocket.OPEN ||
      this.socket?.readyState === WebSocket.CONNECTING
    )
      return;
    this.manualClose = false;

    const connectUrl = this.token ? `${this.url}?token=${encodeURIComponent(this.token)}` : this.url;
    this.socket = new WebSocket(connectUrl);

    this.socket.onopen = () => {
      // Log removed for production
      this.reconnectAttempts = 0;
      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
        this.reconnectTimeout = null;
      }
      this.emit("connect", null);
    };

    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        const type = message.type;
        const payload = message.payload || message;
        this.emit(type, payload);
      } catch (error) {
        // Error hidden for production
      }
    };

    this.socket.onclose = () => {
      // Log removed for production
      this.socket = null;
      this.emit("disconnect", null);
      if (!this.manualClose) {
        this.handleReconnect();
      }
    };

    this.socket.onerror = (error) => {
      // Error hidden for production
      this.socket?.close();
    };
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const timeout = Math.min(
        1000 * Math.pow(2, this.reconnectAttempts),
        10000,
      );
      this.reconnectTimeout = setTimeout(() => this.connect(), timeout);
    }
  }

  private emit(type: string, payload: any) {
    this.listeners.get(type)?.forEach((cb) => cb(payload));
  }

  on(type: string, callback: (data: any) => void) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type)?.push(callback);
  }

  off(type: string, callback: (data: any) => void) {
    const callbacks = this.listeners.get(type);
    if (callbacks) {
      this.listeners.set(
        type,
        callbacks.filter((cb) => cb !== callback),
      );
    }
  }

  send(data: any) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(data));
    }
  }

  disconnect() {
    this.manualClose = true;
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }
}

// Singleton for billing events
const getWsUrl = () => {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;

  if (typeof window === "undefined") return "ws://localhost:3001/ws";

  const { hostname } = window.location;

  if (hostname === "talkbuddys.com" || hostname === "api.talkbuddys.com") {
    return "wss://api.talkbuddys.com/ws";
  }

  if (hostname.endsWith(".railway.app")) {
    return `wss://${hostname}/ws`;
  }

  return "ws://localhost:3001/ws";
};

export const billingWs = new BillingWebSocket(getWsUrl());

/**
 * Subscribe to real-time admin monitoring updates via WebSocket.
 * Returns an unsubscribe function.
 */
export function subscribeAdminMonitoring(
  onUpdate: (data: any) => void,
): () => void {
  billingWs.connect();
  billingWs.on("adminMonitoringUpdate", onUpdate);
  // Tell the server we want monitoring updates
  const trySubscribe = () => billingWs.send({ type: "subscribeMonitoring" });
  billingWs.on("connect", trySubscribe);
  trySubscribe();
  return () => {
    billingWs.send({ type: "unsubscribeMonitoring" });
    billingWs.off("connect", trySubscribe);
    billingWs.off("adminMonitoringUpdate", onUpdate);
  };
}
