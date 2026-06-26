import { useQueueStore } from "@/store/play/queueStore";

let messageHandler: ((message:any) => void) | null = null

let socket: WebSocket | null = null;

// Automatically converts:
// http://  -> ws://
// https:// -> wss://
const WS_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/^http/, "ws") + "/ws";

// Controls whether the client should automatically reconnect
let shouldReconnect = true;

//Prevents multiple reconnect timers from being scheduled
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

//Create's the websocket connection
export function connectWebSocket() {
  shouldReconnect = true;


  //Register the queue store to receive websocket events
  setMessageHandler(
    useQueueStore.getState().handleWebSocketMessage
  )

  //1. Prevent duplicate connections
  if (
    socket &&
    (socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CONNECTING)
  ) {
    return socket;
  }

  

  //2. Create websocket connection
  socket = new WebSocket(WS_URL);

  //3. Connected
  socket.onopen = () => {
    console.log("WebSocket connected");
  };

  //4: Incoming event
  socket.onmessage = (event) => {
    const message =JSON.parse(event.data);
    console.log("message", message)
    messageHandler?.(message);

  };

  //5. Connection closed
  socket.onclose = () => {
    console.log("WebSocket disconnected");

    //Drop reference to the closed socket
    socket = null;

    //Don't reconnect if we intentionally disconnected
    if (!shouldReconnect) return;

    //prevent multiple reconnect timers
    if (reconnectTimer) return;

    //reconnect after 3 seconds
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connectWebSocket();
    }, 3000);
  };

  //6. Connection error
  socket.onerror = (error) => {
    console.error("WebSocket error:", error);
  };

  return socket;
}

export function setMessageHandler(handler: (message: any) => void) {
    messageHandler = handler
}

//Closes the websocket connection
export function disconnectWebSocket() {
  shouldReconnect = false;

  //Cancel any pending reconnect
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
