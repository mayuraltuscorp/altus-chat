import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { apiFetch } from "@/lib/api-client";

/**
 * Registers this device for real push notifications (delivered even when
 * the app is fully closed) and tells the API where to send them.
 *
 * Requires an EAS project id in app.json's expo.extra.eas.projectId — run
 * `npx eas init` once (free, no paid plan needed) to generate one. Until
 * that's set, this silently no-ops: the app still works, it just won't
 * receive push while closed (foreground sound/vibration already works
 * without this, via lib/notify.ts).
 */
export async function registerForPushNotifications(accessToken: string) {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) {
    console.warn("[push] No EAS project id configured — run `npx eas init` to enable push notifications.");
    return;
  }

  const { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    const { status: requested } = await Notifications.requestPermissionsAsync();
    if (requested !== "granted") return;
  }

  let pushToken: string;
  try {
    pushToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (err) {
    console.warn("[push] Could not get a push token (likely running in Expo Go, which no longer supports remote push):", err);
    return;
  }

  await apiFetch("/devices/push-token", accessToken, {
    method: "POST",
    body: JSON.stringify({ platform: Platform.OS === "ios" ? "ios" : "android", pushToken }),
  }).catch((err) => console.warn("[push] Failed to register token with API:", err));
}
