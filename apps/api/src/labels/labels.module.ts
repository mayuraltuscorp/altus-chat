import { Module } from "@nestjs/common";
import { SupabaseModule } from "../supabase/supabase.module";
import { AuthModule } from "../auth/auth.module";
import { LabelsController } from "./labels.controller";
import { LabelsService } from "./labels.service";

@Module({
  imports: [SupabaseModule, AuthModule],
  controllers: [LabelsController],
  providers: [LabelsService],
})
export class LabelsModule {}
