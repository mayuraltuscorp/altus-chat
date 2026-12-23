import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;
let socketToken: string | null = null;

export function getRealtimeSocket(baseUrl: string, accessToken: string): Socket {
  if (socket && socketToken === accessToken) return socket;
  socket?.disconnect();
  socket = io(baseUrl, { auth: { token: accessToken }, transports: ["websocket"] });
  socketToken = accessToken;
  return socket;
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
  socketToken = null;
}
