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

  /**
   * Update the token used for authentication. If the socket is currently
   * disconnected and no reconnect attempt is already scheduled, this will
   * immediately attempt to (re)connect using the new token. This allows a
   * token that becomes available after the initial connection attempt
   * (e.g. once the auth session finishes loading) to be picked up without
   * waiting for the exponential backoff retry loop.
   */
  setToken(token?: string) {
    this.token = token;
    if (!token) return;
    const isDisconnected =
      !this.socket ||
      (this.socket.readyState !== WebSocket.OPEN &&
        this.socket.readyState !== WebSocket.CONNECTING);
    if (isDisconnected && !this.reconnectTimeout) {
      this.connect();
    }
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

    this.socket.onclose = (event: CloseEvent) => {
      // Log removed for production
      this.socket = null;
      this.emit("disconnect", null);
      if (!this.manualClose && event.code !== 4001 && event.code !== 4003) {
        this.handleReconnect();
      }
    };

    this.socket.onerror = () => {
      // Error hidden for production
      this.socket?.close();
    };
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      // Exponential backoff: 2s, 4s, 8s, 16s, 30s (capped)
      const timeout = Math.min(
        1000 * Math.pow(2, this.reconnectAttempts),
        30000,
      );
      this.reconnectTimeout = setTimeout(() => {
        // Only reconnect if the page is visible (don't spam in background tabs)
        if (typeof document !== "undefined" && document.visibilityState === "hidden") {
          // Retry when the page becomes visible again
          const onVisible = () => {
            document.removeEventListener("visibilitychange", onVisible);
            this.connect();
          };
          document.addEventListener("visibilitychange", onVisible);
          return;
        }
        this.connect();
      }, timeout);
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
export const getWsUrl = () => {
  // 1. Explicit WS URL override
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;

  // 2. Derive from API URL (most reliable when client & server are on different domains)
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl) {
    const normalizedApiUrl = apiUrl.replace(/\/$/, "");
    try {
      const parsedApiUrl = new URL(normalizedApiUrl);
      if (
        parsedApiUrl.hostname === "talkbuddys-production.up.railway.app" ||
        parsedApiUrl.hostname.endsWith(".up.railway.app")
      ) {
        return "wss://api.talkbuddys.com/ws";
      }
    } catch {
      // Fall through to the simple protocol conversion below.
    }
    return normalizedApiUrl.replace(/^http/, "ws") + "/ws";
  }

  if (typeof window === "undefined") return "ws://localhost:3001/ws";

  const { hostname } = window.location;

  // Local development — Vite dev server proxies /ws to localhost:3001
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".localhost")
  ) {
    return `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`;
  }

  // All production environments (talkbuddys.com, www.talkbuddys.com, admin.talkbuddys.com, *.vercel.app, *.railway.app)
  // The WebSocket server is hosted on Railway at wss://api.talkbuddys.com/ws
  return "wss://api.talkbuddys.com/ws";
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
