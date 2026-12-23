import { Module } from "@nestjs/common";
import { SupabaseModule } from "../supabase/supabase.module";
import { RealtimeGateway } from "./realtime.gateway";

@Module({
  imports: [SupabaseModule],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
