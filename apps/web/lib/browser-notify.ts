"use client";

export function ensureNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}

export function showBrowserNotification(title: string, options?: NotificationOptions) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    const n = new Notification(title, { icon: "/favicon.ico", ...options });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Some browsers (notably iOS Safari) throw on `new Notification`
    // outside a service worker; a missed popup isn't worth crashing over.
  }
}
