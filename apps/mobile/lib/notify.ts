import { Platform, Vibration } from "react-native";
import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Call once at app startup. Creates a high-priority, sound+vibration
 * channel so a message or call can never silently arrive on Android —
 * the default channel can otherwise be configured to be silent. */
export async function configureNotifications() {
  await Notifications.requestPermissionsAsync();
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("messages", {
      name: "Messages",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 250, 250, 250],
    });
    await Notifications.setNotificationChannelAsync("calls", {
      name: "Calls",
      importance: Notifications.AndroidImportance.MAX,
      sound: "default",
      vibrationPattern: [0, 400, 200, 400, 200, 400],
      bypassDnd: true,
    });
  }
}

export async function notifyNewMessage(body: string) {
  await Notifications.scheduleNotificationAsync({
    content: { title: "New message", body, sound: "default" },
    trigger: Platform.OS === "android" ? { channelId: "messages", seconds: 1, repeats: false } : null,
  });
}

const RING_VIBRATE_PATTERN = [0, 400, 200, 400, 200, 400, 600];

/** Loops a local notification (for sound) plus continuous vibration until
 * stop() is called — an incoming call must never be silent. */
export function startRingtone(label: string): () => void {
  let stopped = false;
  Vibration.vibrate(RING_VIBRATE_PATTERN, true);

  async function ringOnce() {
    if (stopped) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: label, body: "Tap to open Altus Chat", sound: "default" },
      trigger: Platform.OS === "android" ? { channelId: "calls", seconds: 1, repeats: false } : null,
    });
  }
  ringOnce();
  const interval = setInterval(ringOnce, 2500);

  return () => {
    stopped = true;
    clearInterval(interval);
    Vibration.cancel();
  };
}
