import { useQueueStore } from "@/store/play/queueStore";
import api from "./axios";

let messageHandler: ((message: any) => void) | null = null;
let socket: WebSocket | null = null;

const WS_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/^http/, "ws") + "/ws";

let shouldReconnect = true;
let activeUsers = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

// tracks whether this is the very first connection or a reconnect after a drop —
// only reconnects need to trigger recovery, the first connect is already covered
// by AuthInitializer's mount-time hydrateFromRecovery call
let hasConnectedBefore = false;

// 1. This is the real "someone wants this connection" entry point —
// the only place that touches the counter
export async function connectWebSocket() {
  shouldReconnect = true;
  activeUsers++;
  await establishConnection();
  return socket;
}

// 2. The actual connecting logic, separated out — this is what auto-reconnect
// calls instead, so reconnect attempts never touch the counter
async function establishConnection() {
  try {
    await api.get("/api/auth/me");
  } catch {
    // refresh failed too — let the connection attempt proceed and fail normally
  }

  setMessageHandler(useQueueStore.getState().handleWebSocketMessage);

  if (
    socket &&
    (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
  ) {
    return socket;
  }

  socket = new WebSocket(WS_URL);

  socket.onopen = () => {
    console.log("WebSocket connected");

     // this is a reconnect (not the first connection) — re-sync state in case
    // MATCH_FOUND/MATCH_EXPIRED/etc. fired while we were disconnected and got missed
    if (hasConnectedBefore) {
      useQueueStore.getState().hydrateFromRecovery();
    }
    hasConnectedBefore = true;
  };

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    console.log("message", message);
    messageHandler?.(message);
  };

  socket.onclose = () => {
    console.log("WebSocket disconnected");
    socket = null;

    if (!shouldReconnect) return;
    if (reconnectTimer) return;

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      establishConnection(); // 3. NOT connectWebSocket() — this is the actual fix
    }, 3000);
  };

  socket.onerror = (error) => {
    console.error("WebSocket error:", error);
  };

  return socket;
}

export function setMessageHandler(handler: (message: any) => void) {
  messageHandler = handler;
}

export function disconnectWebSocket() {
  activeUsers--;

  if (activeUsers > 0) {
    return;
  }

  shouldReconnect = false;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  socket?.close();
  socket = null;
}

export function getWebSocket() {
  return socket;
}

export function getActiveUserCount() {
  return activeUsers;
}