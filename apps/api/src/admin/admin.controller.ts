import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { SuperAdminGuard } from "./super-admin.guard";
import { AdminService } from "./admin.service";

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, SuperAdminGuard)
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("stats")
  stats() {
    return this.admin.stats();
  }

  @Get("users")
  listUsers(@Query("page") page = "0", @Query("pageSize") pageSize = "25") {
    return this.admin.listUsers(Number(page), Number(pageSize));
  }

  @Get("reports")
  listReports(@Query("status") status?: string) {
    return this.admin.listReports(status);
  }

  @Post("reports/:id/resolve")
  resolveReport(@Param("id") id: string, @Body("status") status: "resolved" | "dismissed") {
    return this.admin.resolveReport(id, status);
  }

  @Post("users/:id/suspend")
  suspendUser(@Param("id") id: string) {
    return this.admin.suspendUser(id);
  }
}
