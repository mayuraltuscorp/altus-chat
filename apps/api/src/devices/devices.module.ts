import { Module } from "@nestjs/common";
import { SupabaseModule } from "../supabase/supabase.module";
import { AuthModule } from "../auth/auth.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { DevicesController } from "./devices.controller";
import { DevicesService } from "./devices.service";
import { PushNotificationsService } from "./push-notifications.service";

@Module({
  imports: [SupabaseModule, AuthModule, RealtimeModule],
  controllers: [DevicesController],
  providers: [DevicesService, PushNotificationsService],
  exports: [PushNotificationsService],
})
export class DevicesModule {}
