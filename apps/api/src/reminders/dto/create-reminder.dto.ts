import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";

export class CreateReminderDto {
  @IsString()
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsISO8601()
  dueAt!: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsIn(["low", "normal", "high"])
  priority?: string;

  @IsOptional()
  @IsUUID()
  relatedMessageId?: string;
}

export class UpdateReminderDto extends CreateReminderDto {}
