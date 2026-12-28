import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { ContactsModule } from "./contacts/contacts.module";
import { ConversationsModule } from "./conversations/conversations.module";
import { RealtimeModule } from "./realtime/realtime.module";
import { FilesModule } from "./files/files.module";
import { CalendarModule } from "./calendar/calendar.module";
import { RemindersModule } from "./reminders/reminders.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { AdminModule } from "./admin/admin.module";
import { CallsModule } from "./calls/calls.module";
import { MeetingsModule } from "./meetings/meetings.module";
import { LabelsModule } from "./labels/labels.module";
import { DevicesModule } from "./devices/devices.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    HealthModule,
    AuthModule,
    UsersModule,
    ContactsModule,
    ConversationsModule,
    RealtimeModule,
    FilesModule,
    CalendarModule,
    RemindersModule,
    NotificationsModule,
    AdminModule,
    CallsModule,
    MeetingsModule,
    LabelsModule,
    DevicesModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
