import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class RegisterPushTokenDto {
  @IsIn(["android", "ios", "web"])
  platform!: "android" | "ios" | "web";

  @IsString()
  @MinLength(1)
  pushToken!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  label?: string;
}
