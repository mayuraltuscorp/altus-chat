import { Global, Module } from "@nestjs/common";
import { createServiceRoleClient } from "@platform/database";

export const SUPABASE_CLIENT = "SUPABASE_CLIENT";

@Global()
@Module({
  providers: [
    {
      provide: SUPABASE_CLIENT,
      useFactory: () =>
        createServiceRoleClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
          process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""
        ),
    },
  ],
  exports: [SUPABASE_CLIENT],
})
export class SupabaseModule {}
