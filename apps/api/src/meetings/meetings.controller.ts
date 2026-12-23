import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { MeetingsService } from "./meetings.service";
import { CreateMeetingDto } from "./dto/create-meeting.dto";

@ApiTags("meetings")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller("meetings")
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.meetings.listForUser(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateMeetingDto) {
    return this.meetings.create(user.id, dto);
  }

  @Post(":code/join")
  join(@CurrentUser() user: AuthenticatedUser, @Param("code") code: string, @Body("displayName") displayName?: string) {
    return this.meetings.join(user.id, code, displayName ?? "Guest");
  }

  @Post(":id/end")
  end(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.meetings.end(user.id, id);
  }
}
