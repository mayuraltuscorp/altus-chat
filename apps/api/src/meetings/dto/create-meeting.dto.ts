import { IsBoolean, IsISO8601, IsOptional, IsString, MaxLength } from "class-validator";

export class CreateMeetingDto {
  @IsString()
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsISO8601()
  scheduledStart?: string;

  @IsOptional()
  @IsISO8601()
  scheduledEnd?: string;

  @IsOptional()
  @IsBoolean()
  waitingRoomEnabled?: boolean;
}
