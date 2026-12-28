import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { ContactsService } from "./contacts.service";
import { AddContactDto } from "./dto/add-contact.dto";

@ApiTags("contacts")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller("contacts")
export class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.contacts.list(user.id);
  }

  @Get("directory")
  directory(@CurrentUser() user: AuthenticatedUser) {
    return this.contacts.directory(user.id);
  }

  @Post()
  add(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddContactDto) {
    return this.contacts.addByUsername(user.id, dto.username, dto.nickname);
  }

  @Delete(":contactId")
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthenticatedUser, @Param("contactId") contactId: string) {
    await this.contacts.remove(user.id, contactId);
  }

  @Post(":userId/block")
  @HttpCode(204)
  async block(@CurrentUser() user: AuthenticatedUser, @Param("userId") userId: string) {
    await this.contacts.block(user.id, userId);
  }

  @Delete(":userId/block")
  @HttpCode(204)
  async unblock(@CurrentUser() user: AuthenticatedUser, @Param("userId") userId: string) {
    await this.contacts.unblock(user.id, userId);
  }
}
