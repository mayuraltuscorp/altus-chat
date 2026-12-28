import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SupabaseJwtGuard } from "../auth/supabase-jwt.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/supabase-jwt.guard";
import { DevicesService } from "./devices.service";
import { RegisterPushTokenDto } from "./dto/register-push-token.dto";

@ApiTags("devices")
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller("devices")
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Post("push-token")
  register(@CurrentUser() user: AuthenticatedUser, @Body() dto: RegisterPushTokenDto) {
    return this.devices.registerPushToken(user.id, dto.platform, dto.pushToken, dto.label);
  }
}
