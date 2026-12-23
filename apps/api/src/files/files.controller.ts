import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { FilesService } from "./files.service";
import { CreateAvatarUploadDto, CreateUploadDto } from "./dto/create-upload.dto";

@ApiTags("files")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller("files")
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post("upload-url")
  createUpload(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateUploadDto) {
    return this.files.createAttachmentUpload(user.id, dto);
  }

  @Post("avatar-upload-url")
  createAvatarUpload(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAvatarUploadDto) {
    return this.files.createAvatarUpload(user.id, dto);
  }

  @Post(":id/confirm")
  confirm(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.files.confirmUpload(user.id, id);
  }

  @Get(":id/download-url")
  download(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.files.getSignedDownloadUrl(user.id, id);
  }
}
