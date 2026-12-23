import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { RemindersService } from "./reminders.service";
import { CreateReminderDto, UpdateReminderDto } from "./dto/create-reminder.dto";

@ApiTags("reminders")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller("reminders")
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query("status") status?: string) {
    return this.reminders.list(user.id, status);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReminderDto) {
    return this.reminders.create(user.id, dto);
  }

  @Put(":id")
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateReminderDto) {
    return this.reminders.update(user.id, id, dto);
  }

  @Post(":id/complete")
  complete(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.reminders.complete(user.id, id);
  }

  @Post(":id/snooze")
  snooze(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body("until") until: string) {
    return this.reminders.snooze(user.id, id, until);
  }

  @Delete(":id")
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.reminders.remove(user.id, id);
  }
}
