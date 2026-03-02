// Client-side WebSocket helper
export class WebSocketClient {
  private socket: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private listeners: Map<string, ((data: any) => void)[]> = new Map();
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private manualClose = false;

  constructor(url: string) {
    this.url = url;
  }

  connect() {
    if (this.socket?.readyState === WebSocket.OPEN) return;
    this.manualClose = false;

    this.socket = new WebSocket(this.url);

    this.socket.onopen = () => {
      console.log("WebSocket connected");
      this.reconnectAttempts = 0;
      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
        this.reconnectTimeout = null;
      }
      // Notify listeners
      if (this.listeners.has("connect")) {
        this.listeners.get("connect")?.forEach((callback) => callback(null));
      }
    };

    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        // Supports both { type, payload } and direct messages if needed
        const type = message.type;
        const payload = message.payload || message;

        if (this.listeners.has(type)) {
          this.listeners.get(type)?.forEach((callback) => callback(payload));
        }
      } catch (error) {
        console.error("Failed to parse WebSocket message", error);
      }
    };

    this.socket.onclose = () => {
      console.log("WebSocket disconnected");
      this.socket = null;
      if (this.listeners.has("disconnect")) {
        this.listeners.get("disconnect")?.forEach((callback) => callback(null));
      }
      if (!this.manualClose) {
        this.handleReconnect();
      }
    };

    this.socket.onerror = (error) => {
      console.error("WebSocket error", error);
      if (this.listeners.has("error")) {
        this.listeners.get("error")?.forEach((callback) => callback(error));
      }
      this.socket?.close();
    };
  }

  // Alias for better readability or compatibility if needed
  public open() {
    this.connect();
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const timeout = Math.min(
        1000 * Math.pow(2, this.reconnectAttempts),
        10000,
      );
      console.log(`Reconnecting in ${timeout}ms...`);
      this.reconnectTimeout = setTimeout(() => this.connect(), timeout);
    }
  }

  send(type: string, payload: any) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, payload }));
    } else {
      console.warn(
        "WebSocket is not connected, queuing message not implemented yet",
      );
    }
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

// Singleton instance
// Note: In production, URL should come from env
const getWsUrl = () => {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;

  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;

    // Production: talkbuddys.com or www.talkbuddys.com
    if (hostname.endsWith("talkbuddys.com")) {
      return "wss://api.talkbuddys.com/ws";
    }

    // Render preview/direct URLs (e.g., talkbuddys-api.onrender.com)
    if (hostname.endsWith(".onrender.com")) {
      return `wss://${hostname}/ws`;
    }

    // Vercel preview URLs — use the API_URL if set
    if (hostname.endsWith(".vercel.app")) {
      const apiUrl = import.meta.env.VITE_API_URL;
      if (apiUrl) {
        return apiUrl.replace(/^http/, "ws") + "/ws";
      }
    }
  }

  return "ws://localhost:3001/ws";
};

export const wsClient = new WebSocketClient(getWsUrl());
