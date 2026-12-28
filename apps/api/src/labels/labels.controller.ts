import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { LabelsService } from "./labels.service";
import { CreateLabelDto } from "./dto/create-label.dto";

@ApiTags("labels")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller()
export class LabelsController {
  constructor(private readonly labels: LabelsService) {}

  @Get("labels")
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.labels.list(user.id);
  }

  @Post("labels")
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLabelDto) {
    return this.labels.create(user.id, dto.name, dto.color);
  }

  @Delete("labels/:labelId")
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthenticatedUser, @Param("labelId") labelId: string) {
    await this.labels.remove(user.id, labelId);
  }

  @Post("conversations/:conversationId/labels/:labelId")
  @HttpCode(204)
  async assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param("conversationId") conversationId: string,
    @Param("labelId") labelId: string
  ) {
    await this.labels.assignToConversation(user.id, conversationId, labelId);
  }

  @Delete("conversations/:conversationId/labels/:labelId")
  @HttpCode(204)
  async unassign(
    @CurrentUser() user: AuthenticatedUser,
    @Param("conversationId") conversationId: string,
    @Param("labelId") labelId: string
  ) {
    await this.labels.unassignFromConversation(user.id, conversationId, labelId);
  }
}
