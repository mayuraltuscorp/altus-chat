import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";

/** Platform admin = member of any organization with the 'super_admin' role.
 * Org/role tables already exist from Phase 1; this just enforces them. */
@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const userId = request.user?.id;
    if (!userId) throw new ForbiddenException("Not authenticated");

    const { data, error } = await this.supabase
      .from("organization_members")
      .select("roles(name)")
      .eq("user_id", userId);
    if (error) throw error;

    const isSuperAdmin = (data ?? []).some((row) => {
      const role = row.roles as unknown as { name: string } | { name: string }[] | null;
      if (!role) return false;
      return Array.isArray(role) ? role.some((r) => r.name === "super_admin") : role.name === "super_admin";
    });
    if (!isSuperAdmin) throw new ForbiddenException("Super admin access required");
    return true;
  }
}
