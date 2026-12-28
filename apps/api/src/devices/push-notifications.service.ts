import { Injectable, Logger } from "@nestjs/common";
import { DevicesService } from "./devices.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

/**
 * Sends real push notifications (delivered even when the app is fully
 * closed) via Expo's push service, to every registered device of a user
 * who doesn't currently have a live socket connection — someone with the
 * app open already gets an in-app sound/toast and doesn't need a second,
 * redundant system notification.
 *
 * Requires each mobile device to have called POST /devices/push-token
 * first (apps/mobile/lib/push.ts), which itself requires an EAS project id
 * — until that's set up this simply has no devices to send to and is a
 * silent no-op, so it's safe to call unconditionally.
 */
@Injectable()
export class PushNotificationsService {
  private readonly logger = new Logger(PushNotificationsService.name);

  constructor(
    private readonly devices: DevicesService,
    private readonly realtime: RealtimeGateway
  ) {}

  async notifyUsers(userIds: string[], notification: { title: string; body: string; data?: Record<string, unknown> }) {
    const offlineUserIds: string[] = [];
    for (const userId of userIds) {
      if (!(await this.realtime.isUserConnected(userId))) offlineUserIds.push(userId);
    }
    if (offlineUserIds.length === 0) return;

    const devices = await this.devices.pushTokensForUsers(offlineUserIds);
    if (devices.length === 0) return;

    const messages = devices.map((d) => ({
      to: d.push_token,
      title: notification.title,
      body: notification.body,
      sound: "default",
      priority: "high",
      data: notification.data ?? {},
    }));

    try {
      await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(messages),
      });
    } catch (err) {
      this.logger.warn(`Failed to send push notifications: ${err}`);
    }
  }
}
