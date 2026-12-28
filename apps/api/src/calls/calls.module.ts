import { Module } from "@nestjs/common";
import { RealtimeModule } from "../realtime/realtime.module";
import { DevicesModule } from "../devices/devices.module";
import { CallsController } from "./calls.controller";
import { CallsService } from "./calls.service";

@Module({
  imports: [RealtimeModule, DevicesModule],
  controllers: [CallsController],
  providers: [CallsService],
})
export class CallsModule {}
