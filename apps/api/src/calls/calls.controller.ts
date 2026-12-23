import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { CallsService } from "./calls.service";
import { InitiateCallDto } from "./dto/initiate-call.dto";

@ApiTags("calls")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller("calls")
export class CallsController {
  constructor(private readonly calls: CallsService) {}

  @Post()
  initiate(@CurrentUser() user: AuthenticatedUser, @Body() dto: InitiateCallDto) {
    return this.calls.initiate(user.id, dto.conversationId, dto.type);
  }

  @Post(":id/accept")
  accept(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.calls.accept(user.id, id);
  }

  @Post(":id/decline")
  decline(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.calls.decline(user.id, id);
  }

  @Post(":id/end")
  end(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.calls.end(user.id, id);
  }

  @Get(":id/token")
  token(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.calls.getToken(user.id, id);
  }
}
