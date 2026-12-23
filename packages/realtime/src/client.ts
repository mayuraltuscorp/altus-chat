import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

/**
 * One Socket.IO connection per tab/app, authenticated with the Supabase
 * access token (verified server-side against the same JWKS the REST API
 * uses). Call `disconnectRealtime` on sign-out so a stale, unauthenticated
 * socket doesn't linger.
 */
export function getRealtimeSocket(url: string, accessToken: string): Socket {
  if (socket?.connected && socket.auth && (socket.auth as { token: string }).token === accessToken) {
    return socket;
  }
  socket?.disconnect();
  socket = io(url, {
    auth: { token: accessToken },
    transports: ["websocket"],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });
  return socket;
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
}
