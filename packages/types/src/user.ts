export type UserPresenceStatus = "online" | "offline" | "busy" | "away";

export interface User {
  id: string;
  email: string | null;
  phone: string | null;
  username: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Profile {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  statusMessage: string | null;
  presence: UserPresenceStatus;
  lastSeenAt: string | null;
  lastSeenVisibility: "everyone" | "contacts" | "nobody";
}

export interface Device {
  id: string;
  userId: string;
  platform: "web" | "android" | "ios";
  pushToken: string | null;
  label: string | null;
  lastActiveAt: string;
  createdAt: string;
}

export interface Session {
  id: string;
  userId: string;
  deviceId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface UserSettings {
  userId: string;
  theme: "light" | "dark" | "system";
  notificationsEnabled: boolean;
  readReceiptsEnabled: boolean;
  typingIndicatorsEnabled: boolean;
  twoFactorEnabled: boolean;
  timezone: string;
}
