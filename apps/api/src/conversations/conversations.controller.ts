import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { ConversationsService } from "./conversations.service";
import { CreateDirectConversationDto } from "./dto/create-direct.dto";
import { CreateGroupConversationDto } from "./dto/create-group.dto";
import { CreateChannelConversationDto } from "./dto/create-channel.dto";
import { SendMessageDto } from "./dto/send-message.dto";
import { MarkReadDto } from "./dto/mark-read.dto";

@ApiTags("conversations")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller("conversations")
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.conversations.listForUser(user.id);
  }

  @Post("direct")
  createDirect(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDirectConversationDto) {
    return this.conversations.createDirect(user.id, dto.userId);
  }

  @Post("group")
  createGroup(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateGroupConversationDto) {
    return this.conversations.createGroup(user.id, dto.title, dto.memberIds);
  }

  @Post("channel")
  createChannel(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateChannelConversationDto) {
    return this.conversations.createChannel(user.id, dto.title, dto.memberIds ?? []);
  }

  @Get(":id")
  getOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.conversations.getConversationOrThrow(id, user.id);
  }

  @Get(":id/messages")
  listMessages(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Query("cursor") cursor?: string) {
    return this.conversations.listMessages(id, user.id, cursor);
  }

  @Post(":id/messages")
  sendMessage(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: SendMessageDto) {
    return this.conversations.sendMessage(id, user.id, dto);
  }

  @Post(":id/read")
  async markRead(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: MarkReadDto) {
    await this.conversations.markRead(id, user.id, dto.upToMessageId);
    return { ok: true };
  }
}
